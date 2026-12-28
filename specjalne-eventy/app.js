// BUILD number shown under the logo (cache-bust + version label)
const BUILD = 1021;
const SEASON_ROUNDS = 20;
const KEY_SEEN_EVENT_PREFIX = "typer_seen_event_v1";
const EVENT_EMBEDDED_MODE = new URLSearchParams(window.location.search).get('embedded') === '1';
const EVENT_EMBEDDED_ROOM = String(new URLSearchParams(window.location.search).get('room') || '').trim().toUpperCase();
let EVENT_EMBEDDED_ADMIN_GRANTED = false;
let embeddedEventsContextResolved = !EVENT_EMBEDDED_MODE;
let resolveEmbeddedEventsContext = null;
const embeddedEventsContextPromise = new Promise(resolve=>{ resolveEmbeddedEventsContext = resolve; });

window.addEventListener('message', event=>{
  if(!EVENT_EMBEDDED_MODE || window.parent === window) return;
  if(event.origin !== window.location.origin || event.source !== window.parent) return;
  if(event.data?.type !== 'TYPER_SPECIAL_EVENTS_CONTEXT') return;
  const contextRoom = String(event.data?.roomCode || '').trim().toUpperCase();
  if(EVENT_EMBEDDED_ROOM && contextRoom && contextRoom !== EVENT_EMBEDDED_ROOM) return;
  EVENT_EMBEDDED_ADMIN_GRANTED = event.data?.isAdmin === true;
  if(!embeddedEventsContextResolved){
    embeddedEventsContextResolved = true;
    resolveEmbeddedEventsContext?.();
  }
});

function requestEmbeddedEventsContext(){
  if(EVENT_EMBEDDED_MODE && window.parent !== window){
    window.parent.postMessage({type:'TYPER_SPECIAL_EVENTS_CONTEXT_REQUEST'}, window.location.origin);
  }
}

async function waitForEmbeddedEventsContext(){
  if(!EVENT_EMBEDDED_MODE || embeddedEventsContextResolved) return;
  requestEmbeddedEventsContext();
  await Promise.race([
    embeddedEventsContextPromise,
    new Promise(resolve=>setTimeout(resolve, 5000))
  ]);
}

function closeEmbeddedEventsHost(){
  if(EVENT_EMBEDDED_MODE && window.parent !== window){
    window.parent.postMessage({type:'TYPER_SPECIAL_EVENTS_CLOSE'}, window.location.origin);
    return true;
  }
  return false;
}

function reportEmbeddedEventsError(message){
  if(EVENT_EMBEDDED_MODE && window.parent !== window){
    window.parent.postMessage({type:'TYPER_SPECIAL_EVENTS_ERROR', message:String(message || '')}, window.location.origin);
    return true;
  }
  return false;
}

function reportEmbeddedEventsStatus(anyActive){
  if(EVENT_EMBEDDED_MODE && window.parent !== window){
    window.parent.postMessage({type:'TYPER_SPECIAL_EVENTS_STATUS', anyActive:anyActive === true}, window.location.origin);
    return true;
  }
  return false;
}

const BG_HOME = { desktop: "img_menu_pc.png", mobile: "img_menu.png" };
const BG_ROOM = { desktop: "img_tlo.png", mobile: "img_typowanie.png" };
let activeBg = BG_HOME;
const WORLD_CUP_TEAMS = [
  "Meksyk","Republika Południowej Afryki","Korea Południowa","Czechy",
  "Szwajcaria","Katar","Kanada","Bośnia i Hercegowina",
  "Brazylia","Maroko","Szkocja","Haiti",
  "USA","Australia","Paragwaj","Turcja",
  "Niemcy","Ekwador","Wybrzeże Kości Słoniowej","Curacao",
  "Holandia","Japonia","Tunezja","Szwecja",
  "Belgia","Iran","Egipt","Nowa Zelandia",
  "Hiszpania","Urugwaj","Arabia Saudyjska","Republika Zielonego Przylądka",
  "Francja","Senegal","Norwegia","Irak",
  "Argentyna","Austria","Algieria","Jordania",
  "Portugalia","Kolumbia","Uzbekistan","DR Konga",
  "Anglia","Chorwacja","Ghana","Panama"
];


const KEY_NICK = "typer_nick_v3";
const KEY_ACTIVE_ROOM = "typer_active_room_v3";
const KEY_ROOMS_HISTORY = "typer_rooms_history_v3";

// Profil (avatar / kraj / ulubiony klub)
const KEY_PROFILE = "typer_profile_v1"; // JSON

// Id gracza (bezpieczne logowanie na innym urządzeniu)
// Format: 1 litera kraju + 6 cyfr, np. P123456
const KEY_PLAYER_NO = "typer_player_no_v1";

// NOWE: język
const KEY_LANG = "typer_lang_v1"; // "pl" | "en"

const firebaseConfig = {
  apiKey: "AIzaSyCE-uY6HnDWdfKW03hioAlLM8BLj851fco",
  authDomain: "typer-b3087.firebaseapp.com",
  projectId: "typer-b3087",
  storageBucket: "typer-b3087.firebasestorage.app",
  messagingSenderId: "1032303131493",
  appId: "1:1032303131493:web:8cc41341f3e42415d6ff8c",
  measurementId: "G-5FBDH5G15N"
};

const el = (id) => document.getElementById(id);

// Set text for normal <button>, but for image-buttons (having data-btn or <img>) only set title/aria-label.
const setBtnLabelSafe = (id, label) => {
  const b = el(id);
  if (!b) return;
  const isImgBtn = b.classList?.contains("imgBtn") || b.dataset?.btn || b.querySelector?.("img");
  if (isImgBtn) {
    b.title = label;
    b.setAttribute("aria-label", label);
  } else {
    b.textContent = label;
  }
};
const resolveResponsiveBg = (src) => {
  if (typeof src === "string") return src;
  return window.matchMedia("(orientation: portrait)").matches ? src.mobile : src.desktop;
};
const setBg = (src) => {
  activeBg = src;
  const bg = el("bg");
  if (bg) bg.style.backgroundImage = `url("${resolveResponsiveBg(src)}")`;
};
const refreshResponsiveBg = () => setBg(activeBg);
window.addEventListener("resize", refreshResponsiveBg, { passive:true });
window.addEventListener("orientationchange", refreshResponsiveBg, { passive:true });
const setFooter = (txt) => { const f = el("footerRight"); if (f) f.textContent = txt; };

// ===== PRESENCE (online dot) =====
// Uwaga: porównujemy do Date.now() urządzenia. Żeby uniknąć fałszywego "nieaktywny"
// przy drobnym rozjechaniu czasu między urządzeniami / throttlingu w tle,
// dajemy bezpieczniejsze okno aktywności.
const PRESENCE_ACTIVE_MS = 5 * 60 * 1000; // green if lastActiveAt within last 5 min
let presenceTick = null;
let presenceBumpTick = null;
let presenceLastBump = 0;

function tsToMs(ts){
  if(!ts) return 0;
  if(typeof ts === "number") return ts;
  if(typeof ts === "string"){
    const d = Date.parse(ts);
    return Number.isFinite(d) ? d : 0;
  }
  if(typeof ts.toMillis === "function") return ts.toMillis();
  if(typeof ts.seconds === "number") return ts.seconds * 1000 + Math.floor((ts.nanoseconds||0)/1e6);
  return 0;
}

function isPlayerActive(p){
  const ms = tsToMs(p?.lastActiveAt);
  if(!ms) return false;
  return (Date.now() - ms) < PRESENCE_ACTIVE_MS;
}

async function bumpPresence(force=false){
  if(!currentRoomCode) return;
  const now = Date.now();
  if(!force && (now - presenceLastBump) < 5000) return; // throttle
  presenceLastBump = now;
  try{
    await boot.setDoc(
      boot.doc(db, "rooms", currentRoomCode, "players", userUid),
      { lastActiveAt: boot.serverTimestamp() },
      { merge:true }
    );
  }catch{}
}

function startPresenceHeartbeat(){
  stopPresenceHeartbeat();
  bumpPresence(true);
  presenceBumpTick = setInterval(()=> bumpPresence(false), 20000);
  // Re-render dots even if snapshots stop updating
  presenceTick = setInterval(()=> renderPlayers(lastPlayers), 5000);

  // Activity bump
  const onAct = ()=> bumpPresence(false);
  window.addEventListener("pointerdown", onAct, { passive:true });
  window.addEventListener("keydown", onAct, { passive:true });
  document.addEventListener("visibilitychange", ()=>{ if(!document.hidden) bumpPresence(true); });
  startPresenceHeartbeat._onAct = onAct;
}

function stopPresenceHeartbeat(){
  if(presenceBumpTick){ clearInterval(presenceBumpTick); presenceBumpTick=null; }
  if(presenceTick){ clearInterval(presenceTick); presenceTick=null; }
  const onAct = startPresenceHeartbeat._onAct;
  if(onAct){
    window.removeEventListener("pointerdown", onAct);
    window.removeEventListener("keydown", onAct);
    startPresenceHeartbeat._onAct = null;
  }
}


function showToast(msg){
  const t = el("toast");
  if (!t) return;
  t.textContent = msg;
  t.style.display = "block";
  clearTimeout(showToast._tm);
  showToast._tm = setTimeout(()=> t.style.display="none", 2600);
}


function ensureLoadingVisualStyles(){
  if(document.getElementById("footballLoaderStyles")) return;
  const st = document.createElement("style");
  st.id = "footballLoaderStyles";
  st.textContent = `
    .footballLoaderWrap{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px}
    .footballLoader{display:flex;align-items:center;justify-content:center;gap:16px;min-height:64px}
    .footballLoader span{
      width:48px;height:48px;display:inline-flex;align-items:center;justify-content:center;
      background-image:url("./ui/loader_ball.webp?v=${BUILD}");background-repeat:no-repeat;background-position:center;background-size:contain;
      color:transparent;font-size:0;line-height:0;opacity:0;transform:translateY(12px) scale(.68);
      animation:footballAppear 5s ease-in-out infinite;filter:drop-shadow(0 3px 6px rgba(0,0,0,.28));
    }
    .footballLoader span:nth-child(2){animation-delay:.5s}
    .footballLoader span:nth-child(3){animation-delay:1s}
    .footballLoader span:nth-child(4){animation-delay:1.5s}
    .footballLoader span:nth-child(5){animation-delay:2s}
    .footballLoaderLabel{display:none}
    .footballLoader.splashLoader span{width:60px;height:60px}
    @keyframes footballAppear{0%,100%{opacity:0;transform:translateY(16px) scale(.6)} 18%,74%{opacity:1;transform:translateY(0) scale(1)} 86%{opacity:.35;transform:translateY(-4px) scale(.92)}}
    @media (max-width:720px){
      .footballLoader{gap:12px;min-height:54px}
      .footballLoader span{width:42px;height:42px}
      .footballLoader.splashLoader span{width:52px;height:52px}
    }
  `;
  document.head.appendChild(st);
}

function getFootballLoaderMarkup(text){
  const label = text || (getLang()==="en" ? "Loading application" : "Ładowanie aplikacji");
  return `
    <div class="footballLoaderWrap">
      <div class="footballLoader" aria-hidden="true">
        <span></span><span></span><span></span><span></span><span></span>
      </div>
      <div class="footballLoaderLabel" aria-label="${label}">${label}</div>
    </div>`;
}

function ensureCenterLoadingOverlay(){
  ensureLoadingVisualStyles();
  let ov = document.getElementById("centerLoadingOverlay");
  if(ov) return ov;
  ov = document.createElement("div");
  ov.id = "centerLoadingOverlay";
  ov.style.cssText = [
    "position:fixed","inset:0","display:none","align-items:center","justify-content:center",
    "background:rgba(0,0,0,.28)","backdrop-filter:blur(6px)","-webkit-backdrop-filter:blur(6px)",
    "z-index:100001","pointer-events:none"
  ].join(";");
  const card = document.createElement("div");
  card.id = "centerLoadingCard";
  card.style.cssText = [
    "padding:22px 34px","border-radius:22px","border:1px solid rgba(255,255,255,.14)",
    "background:rgba(7,18,41,.88)","box-shadow:0 18px 50px rgba(0,0,0,.42)",
    "color:#fff","text-align:center","min-width:220px"
  ].join(";");
  const mobile = window.matchMedia && window.matchMedia("(max-width: 720px)").matches;
  if(mobile){
    card.style.padding = "18px 24px";
    card.style.minWidth = "180px";
  }
  card.innerHTML = getFootballLoaderMarkup();
  ov.appendChild(card);
  document.body.appendChild(ov);
  return ov;
}

function showCenterLoading(text){
  ensureLoadingVisualStyles();
  const ov = ensureCenterLoadingOverlay();
  const card = document.getElementById("centerLoadingCard");
  if(card) card.innerHTML = getFootballLoaderMarkup(text);
  ov.style.display = "flex";
}

function hideCenterLoading(){
  const ov = document.getElementById("centerLoadingOverlay");
  if(ov) ov.style.display = "none";
}

function showScreen(id){
  const ids = ["splash","home","continue","rooms","room","worldcup","results","league"];
  ids.forEach(s=>{
    const node = el(s);
    if (node) node.classList.toggle("active", s===id);
  });
  // BUILD 3087: osobna klasa stabilizująca układ pokoju na telefonie.
  try{ document.body.classList.toggle("room-screen-active", id === "room"); }catch(e){}

  if(id === "room" || id === "results" || id === "worldcup" || id === "league") setBg(BG_ROOM);
  else setBg(BG_HOME);
  try{ setTimeout(()=>{ try{ updateLandscapeLock(); }catch(e){} }, 10); }catch(e){}
}

function setSplash(msg){
  const h = el("splashHint");
  if (h) h.textContent = msg;
  console.log(msg);
}

function clampInt(v, min, max){
  if (v === "" || v === null || v === undefined) return null;
  const n = parseInt(String(v),10);
  if (Number.isNaN(n)) return null;
  return Math.max(min, Math.min(max, n));
}

function genCode6(){
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let out = "";
  for(let i=0;i<6;i++) out += chars[Math.floor(Math.random()*chars.length)];
  return out;
}

function normalizeSlug(s){
  return (s||"")
    .toLowerCase()
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/ł/g,"l")
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
}

// ===== i18n (PL/EN) =====
const I18N = {
  pl: {
    settings: "Ustawienia",
    clearProfile: "Wyczyść profil",
    clearConfirm: "Na pewno wyczyścić profil? To usunie nick, historię, język i cache PWA.",
    cleared: "Profil wyczyszczony.",
    clearFailed: "Nie udało się wyczyścić profilu.",
    language: "Język",
    close: "Zamknij",
    roomsTitle: "Pokoje typerów",
    stats: "Statystyki",
    exit: "Wyjście",

    contTitle: "Kontynuować?",
    contSub: "Wykryto wcześniejszą rozgrywkę",
    contHello: "Witaj ponownie",
    contRoom: "Grasz w pokoju",
    contQ: "Czy chcesz kontynuować grę w tym pokoju?",
    yes: "Tak",
    no: "Nie",
    forget: "Zapomnij pokój",

    nick: "Nick",
    joinTitle: "Dołącz do pokoju",
    joinBtn: "Dołącz",
    joinHelp: "Wpisz kod od admina.",
    createTitle: "Utwórz nowy pokój",
    createBtn: "Utwórz",
    createHelp: "Kod pokoju ma 6 znaków. Adminem będzie osoba, która tworzy pokój.",
    changeNick: "Zmień nick",
    back: "Wróć",

    room: "Pokój",
    admin: "Admin",
    code: "Kod",
    copy: "Kopiuj",
    leave: "Opuść",
    refresh: "Odśwież",
    actions: "Akcje",
    actionsSub: "Zapisz typy dopiero, gdy uzupełnisz wszystkie mecze.",
    savePicks: "Zapisz typy",
    enterResults: "Wpisz wyniki",
    endRound: "Zakończ kolejkę",
    myQueue: "Własna kolejka",
    addQueue: "Dodaj kolejkę (test)",

    matches: "Spotkania",
    matchesSub: "Uzupełnij typy (0–20). Wyniki admin wpisze osobno.",
    round: "KOLEJKA",
    games: "Mecze",
    pointsRound: "PUNKTY (kolejka)",

    players: "Gracze",
    playersSub: "",
    leagueBtn: "Tabela ligi typerów",

    results: "Wyniki",
    hintResults: "Podpowiedź: wpisz wszystkie wyniki i kliknij „Zapisz wyniki”.",
    saveResults: "Zapisz wyniki",
    cancelMatches: "Mecze odwołane",

    league: "Tabela ligi typerów",
    afterRound: "Po kolejce",
    ranking: "Ranking",
    leagueHint: "Kliknij gracza, aby zobaczyć statystyki (kolejki + podgląd typów).",
    playerCol: "Gracz",
    roundsCol: "Kolejki",
    pointsCol: "Punkty",
    addProfileTitle: "DODAJ PROFIL GRACZA",
    addProfileSub: "Ustaw swój nick, aby rozpocząć grę.",
    nickLabel: "Nick (3–16 znaków):",
    nickPlaceholder: "np. Mariusz",
    nickInvalid: "Nick musi mieć 3–16 znaków.",
    nickRequired: "Nick jest wymagany.",
    ok: "OK",
    cancel: "Anuluj",
    langOnHome: "Język ustawiasz na stronie głównej."
},
  en: {
    settings: "Settings",
    clearProfile: "Clear profile",
    clearConfirm: "Clear profile? This will remove nick, history, language and PWA cache.",
    cleared: "Profile cleared.",
    clearFailed: "Failed to clear profile.",
    language: "Language",
    close: "Close",
    roomsTitle: "Typer rooms",
    stats: "Stats",
    exit: "Exit",

    contTitle: "Continue?",
    contSub: "Previous room detected",
    contHello: "Welcome back",
    contRoom: "You play in room",
    contQ: "Do you want to continue in this room?",
    yes: "Yes",
    no: "No",
    forget: "Forget room",

    nick: "Nick",
    joinTitle: "Join room",
    joinBtn: "Join",
    joinHelp: "Enter the code from admin.",
    createTitle: "Create new room",
    createBtn: "Create",
    createHelp: "Room code has 6 chars. The creator becomes admin.",
    changeNick: "Change nick",
    back: "Back",

    room: "Room",
    admin: "Admin",
    code: "Code",
    copy: "Copy",
    leave: "Leave",
    refresh: "Refresh",
    actions: "Actions",
    actionsSub: "Save picks only after you fill all matches.",
    savePicks: "Save picks",
    enterResults: "Enter results",
    endRound: "End round",
    myQueue: "My fixture",
    addQueue: "Add fixture (test)",

    matches: "Matches",
    matchesSub: "Fill picks (0–20). Admin enters results separately.",
    round: "ROUND",
    games: "Games",
    pointsRound: "POINTS (round)",

    players: "Players",
    playersSub: "",
    leagueBtn: "League table",

    results: "Results",
    hintResults: "Tip: fill all results and click “Save results”.",
    saveResults: "Save results",
    cancelMatches: "Cancelled matches",

    league: "League table",
    afterRound: "After round",
    ranking: "Ranking",
    leagueHint: "Click a player to view stats (rounds + picks preview).",
    playerCol: "Player",
    roundsCol: "Rounds",
    pointsCol: "Points",
    addProfileTitle: "ADD PLAYER PROFILE",
    addProfileSub: "Set your nick to start playing.",
    nickLabel: "Nick (3–16 chars):",
    nickPlaceholder: "e.g. Player",
    nickInvalid: "Nick must be 3–16 characters.",
    nickRequired: "Nick is required.",
    ok: "OK",
    cancel: "Cancel",
    langOnHome: "Language is set on the home screen."
}
};
function getLang(){
  const v = (localStorage.getItem(KEY_LANG) || "").toLowerCase();
  return (v === "en") ? "en" : "pl";
}
function setLang(lang){
  const v = (lang === "en") ? "en" : "pl";
  localStorage.setItem(KEY_LANG, v);
  applyLangToUI();
}


// ===== MODUŁY EVENTÓW — BUILD 3087 =====
const EVENT_CATALOG_URL = './events/events.json';
const EVENT_FALLBACK_DEFINITION = Object.freeze({
  id: 'world-cup-2026',
  enabled: true,
  module: './events/world-cup-2026/event.js',
  style: './events/world-cup-2026/event.css',
  config: './events/world-cup-2026/config.json',
  title: { pl: 'EVENT SPECJALNY', en: 'SPECIAL EVENT' },
  buttonTitle: { pl: 'Event Specjalny', en: 'Special Event' },
  fallback: true
});

let activeEventDefinition = EVENT_FALLBACK_DEFINITION;
let activeEventModulePromise = null;
let eventCatalogLoaded = false;

function normalizeEventDefinition(raw){
  if(!raw || typeof raw !== 'object' || !raw.id || !raw.module) return null;
  return {
    id: String(raw.id),
    enabled: raw.enabled !== false,
    module: String(raw.module),
    style: raw.style ? String(raw.style) : '',
    config: raw.config ? String(raw.config) : '',
    title: {
      pl: String(raw.title?.pl || raw.titlePL || 'EVENT'),
      en: String(raw.title?.en || raw.titleEN || 'EVENT')
    },
    buttonTitle: {
      pl: String(raw.buttonTitle?.pl || raw.title?.pl || raw.titlePL || 'Event'),
      en: String(raw.buttonTitle?.en || raw.title?.en || raw.titleEN || 'Event')
    }
  };
}

function updateActiveEventButton(){
  const btn = el('btnSubstitute');
  if(!btn) return;
  const def = activeEventDefinition;
  const visible = !!(def && def.enabled !== false);
  btn.hidden = !visible;
  btn.style.display = visible ? '' : 'none';
  if(!visible) return;

  const labelPl = btn.querySelector('.label-pl');
  const labelEn = btn.querySelector('.label-en');
  if(labelPl) labelPl.textContent = def.title?.pl || 'EVENT';
  if(labelEn) labelEn.textContent = def.title?.en || 'EVENT';

  const lang = getLang();
  const title = def.buttonTitle?.[lang] || def.title?.[lang] || 'Event';
  btn.title = title;
  btn.setAttribute('aria-label', title);
  if(currentRoomCode) updateRoomEventButtonState().catch(()=>{});
}

function ensureActiveEventStyle(def){
  if(!def?.style) return;
  const id = `typer-event-style-${String(def.id).replace(/[^a-z0-9_-]/gi,'-')}`;
  let link = document.getElementById(id);
  const href = new URL(def.style, document.baseURI);
  href.searchParams.set('v', String(BUILD));
  if(!link){
    link = document.createElement('link');
    link.id = id;
    link.rel = 'stylesheet';
    document.head.appendChild(link);
  }
  if(link.href !== href.href) link.href = href.href;
}

async function loadEventCatalog(){
  try{
    const url = new URL(EVENT_CATALOG_URL, document.baseURI);
    url.searchParams.set('v', String(BUILD));
    const response = await fetch(url.href, { cache:'no-store' });
    if(!response.ok) throw new Error(`Events catalog HTTP ${response.status}`);
    const catalog = await response.json();
    const activeId = catalog?.activeEvent;
    if(activeId === null || activeId === false || activeId === ''){
      activeEventDefinition = null;
    }else{
      const found = Array.isArray(catalog?.events)
        ? catalog.events.find(item => String(item?.id) === String(activeId) && item?.enabled !== false)
        : null;
      activeEventDefinition = normalizeEventDefinition(found);
    }
  }catch(error){
    console.warn('Nie udało się pobrać katalogu Eventów. Używam Eventu zgodności.', error);
    activeEventDefinition = EVENT_FALLBACK_DEFINITION;
  }
  eventCatalogLoaded = true;
  activeEventModulePromise = null;
  updateActiveEventButton();
  if(activeEventDefinition) ensureActiveEventStyle(activeEventDefinition);
  return activeEventDefinition;
}

async function initActiveEventModule(){
  return loadEventCatalog();
}

async function importActiveEventModule(def){
  if(!def) return null;
  if(!activeEventModulePromise){
    const url = new URL(def.module, document.baseURI);
    url.searchParams.set('v', String(BUILD));
    activeEventModulePromise = import(url.href).catch(error => {
      activeEventModulePromise = null;
      throw error;
    });
  }
  return activeEventModulePromise;
}

async function openActiveEventModule(){
  if(!eventCatalogLoaded) await loadEventCatalog();
  const def = activeEventDefinition;
  if(!def || def.enabled === false){
    showToast(getLang()==='en' ? 'No active Event.' : 'Brak aktywnego Eventu.');
    return;
  }
  ensureActiveEventStyle(def);
  const roomEventConfig = await wcGetEventConfig();
  if(roomEventConfig.enabled === false && !isAdmin()){
    showToast(getLang()==='en' ? 'The Event is inactive.' : 'Event jest nieaktywny.');
    await updateRoomEventButtonState();
    return;
  }
  window.__wcEventConfig = roomEventConfig;
  try{
    const module = await importActiveEventModule(def);
    const opener = module?.openEvent || module?.default?.openEvent || module?.default?.open;
    if(typeof opener !== 'function') throw new Error('Moduł Eventu nie udostępnia funkcji openEvent().');
    await opener({
      build: BUILD,
      event: def,
      getLang,
      getCurrentRoomCode: () => currentRoomCode,
      getCurrentRoom: () => currentRoom,
      getCurrentUser: () => ({ uid:userUid, nick:getNick(), playerNo:getPlayerNo?.() || '' }),
      showToast,
      openLegacyWorldCup: openWorldCupEvent
    });
  }catch(error){
    console.error('Błąd modułu Eventu:', error);
    if(def.id === 'world-cup-2026'){
      await openWorldCupEvent();
      return;
    }
    showToast(getLang()==='en' ? 'The Event could not be opened.' : 'Nie udało się otworzyć Eventu.');
  }
}

// ===== Buttons (grafiki) =====
function getBtnDir(){
  return (getLang() === "en") ? "ui/buttons/en/" : "ui/buttons/pl/";
}

const BTN_NAME_MAP = {
"btn_pokoj_typerow.png": "btn_tipster_room.png",
  "btn_statystyki.png": "btn_statistics.png",
  "btn_wyjscie.png": "btn_exit.png",
  "btn_wejdz_pokoj.png": "btn_enter_room.png",
  "btn_zaloz.png": "btn_create_room.png",
  "btn_opcje.png": "btn_options.png",
  "btn_nowa_kolejka.png": "btn_new_queue.png",
  "btn_zakoncz_kolejke.png": "btn_end_queue.png",
  "btn_cofnij.png": "btn_back.png",
  "btn_odswiez.png": "btn_refresh.png",
  "btn_tabela_typerow.png": "btn_tipster_table.png",
  "btn_dodaj_profil.png": "btn_add_profile.png",
  "btn_reset_profilu.png": "btn_reset_profile.png",
  "btn_tak.png": "btn_yes.png",
  "btn_nie.png": "btn_no.png",
  "btn_zamknij.png": "btn_close.png",
  "btn_leave_room.png": "btn_opusc.png",
  "btn_ustawienia.png": "btn_settings.png",
  "btn_zapisz_wyniki.png": "btn_save_wynik.png",
  "btn_dodaj_wyniki.png": "btn_enter_results.png",
  "btn_dodaj_kolejke.png": "btn_add_queue.png",
  "btn_zapisz_kolejke.png": "btn_save_queue.png",
  "btn_zapisz_typy.png": "btn_save_picks.png",
  "btn_dodaj_wyniki1.png": "btn_enter_results.png"
};

function mapBtnName(raw){
  if(!raw) return raw;
  const base = raw.replace(/(\d+)\.png$/i, '.png');
  return BTN_NAME_MAP[base] || base;
}

function refreshAllButtonImages(){
  const dir = getBtnDir();
  document.querySelectorAll('img[data-btn]').forEach(img=>{
    const raw = (img.dataset.btn || '').trim();
    if(!raw) return;

    // Ujednolicenie nazw: jeśli ktoś ma np. btn_statystyki1.png, to wymuszamy btn_statystyki.png
    // (w obu folderach: buttons/pl/ i buttons/en/ powinny być te same nazwy plików).
    const name = mapBtnName(raw);

    img.src = dir + name;
  });
}
function t(key){
  const lang = getLang();
  return (I18N[lang] && I18N[lang][key]) ? I18N[lang][key] : (I18N.pl[key] || key);
}


function updateHomeButtonsImages(){
  refreshAllButtonImages();
}

function updateLangButtonsVisual(){
  const pl = el("btnLangPL");
  const en = el("btnLangEN");
  if(!pl || !en) return;

  const lang = getLang();
  pl.classList.toggle("active", lang === "pl");
  en.classList.toggle("active", lang === "en");
  pl.classList.toggle("inactive", lang !== "pl");
  en.classList.toggle("inactive", lang !== "en");
}

function applyLangToUI(){
  document.documentElement.dataset.lang = getLang();
  // HOME titles (tooltipy)
  const hs = el("btnHomeSettings");
  if(hs) hs.title = t("settings");
  const hr = el("btnHomeRooms");
  if(hr) hr.title = t("roomsTitle");
  const ht = el("btnHomeStats");
  if(ht) ht.title = t("stats");
  const he = el("btnHomeExit");
  if(he) he.title = t("exit");

  // HOME images + flag visuals
  updateHomeButtonsImages();
  refreshAllButtonImages();
  updateLangButtonsVisual();

  // Continue
  if(el("t_continue_title")) el("t_continue_title").textContent = t("contTitle");
  if(el("t_continue_sub")) el("t_continue_sub").textContent = t("contSub");
  if(el("t_continue_hello")) el("t_continue_hello").textContent = t("contHello");
  if(el("t_continue_room")) el("t_continue_room").textContent = t("contRoom");
  if(el("t_continue_q")) el("t_continue_q").textContent = t("contQ");
  setBtnLabelSafe("btnContYes", t("yes"));
  setBtnLabelSafe("btnContNo", t("no"));
  setBtnLabelSafe("btnContForget", t("forget"));

  // Rooms
  if(el("t_rooms_title")) el("t_rooms_title").textContent = t("roomsTitle");
  if(el("t_nick")) el("t_nick").textContent = t("nick");
  setBtnLabelSafe("btnChangeNickRooms", t("changeNick"));
  setBtnLabelSafe("btnBackHomeFromRooms", t("back"));
  if(el("t_join_title")) el("t_join_title").textContent = t("joinTitle");
  setBtnLabelSafe("btnJoinRoom", t("joinBtn"));
  if(el("t_join_help")) el("t_join_help").textContent = t("joinHelp");
  if(el("t_create_title")) el("t_create_title").textContent = t("createTitle");
  setBtnLabelSafe("btnCreateRoom", t("createBtn"));
  if(el("t_create_help")) el("t_create_help").textContent = t("createHelp");

  // Room
  if(el("t_room_room")) el("t_room_room").textContent = t("room");
  if(el("t_nick2")) el("t_nick2").textContent = t("nick");
  if(el("t_admin")) el("t_admin").textContent = t("admin");
  if(el("t_code")) el("t_code").textContent = t("code");
  setBtnLabelSafe("btnCopyCode", t("copy"));
  setBtnLabelSafe("btnLeave", t("leave"));
  setBtnLabelSafe("btnRefresh", t("refresh"));
  if(el("t_actions")) el("t_actions").textContent = t("actions");
  if(el("t_actions_sub")) el("t_actions_sub").textContent = t("actionsSub");
  setBtnLabelSafe("btnSaveAll", t("savePicks"));
  setBtnLabelSafe("btnEnterResults", t("enterResults"));
  setBtnLabelSafe("btnEndRound", t("endRound"));
  setBtnLabelSafe("btnMyQueue", t("myQueue"));
  setBtnLabelSafe("btnAddQueue", t("addQueue"));
  setBtnLabelSafe("btnBackFromRoom", t("back"));

  if(el("t_matches")) el("t_matches").textContent = t("matches");
  if(el("t_matches_sub")) el("t_matches_sub").textContent = t("matchesSub");
  if(el("t_round")) el("t_round").textContent = t("round");
  if(el("t_games")) el("t_games").textContent = t("games");
  if(el("t_points_round")) el("t_points_round").textContent = t("pointsRound");

  if(el("t_players")) el("t_players").textContent = t("players");
  if(el("t_players_sub")) el("t_players_sub").textContent = t("playersSub");
  setBtnLabelSafe("btnLeagueFromRoom", t("leagueBtn"));

  // Results
  if(el("t_results")) el("t_results").textContent = t("results");
  if(el("t_room")) el("t_room").textContent = t("room");
  if(el("t_round2")) el("t_round2").textContent = t("round");
  setBtnLabelSafe("btnResBack", t("back"));
  setBtnLabelSafe("btnResSave", t("saveResults"));
  setBtnLabelSafe("btnResCancelMatches", t("cancelMatches"));
  if(el("t_results_hint")) el("t_results_hint").textContent = t("hintResults");

  // League
  if(el("t_league")) el("t_league").textContent = t("league");
  if(el("t_room3")) el("t_room3").textContent = t("room");
  if(el("t_nick3")) el("t_nick3").textContent = t("nick");
  if(el("t_after_round")) el("t_after_round").textContent = t("afterRound");
  setBtnLabelSafe("btnLeagueBack", t("back"));
  if(el("t_ranking")) el("t_ranking").textContent = t("ranking");
  if(el("leagueHint")) el("leagueHint").textContent = t("leagueHint");
  if(el("t_player_col")) el("t_player_col").textContent = t("playerCol");
  if(el("t_rounds_col")) el("t_rounds_col").textContent = t("roundsCol");
  if(el("t_points_col")) el("t_points_col").textContent = t("pointsCol");
  updateActiveEventButton();
  renderLiveRoundTop3();
  renderLiveSeasonTop3();
}

// ===== Modal =====
function modalOpen(title, bodyNode){
  const m = el("modal");
  const tEl = el("modalTitle");
  const b = el("modalBody");
  if(!m || !tEl || !b) return;
  tEl.textContent = title || "—";
  b.innerHTML = "";
  if(bodyNode) b.appendChild(bodyNode);
  const closeBtn = el("modalClose");
  if(closeBtn){
    closeBtn.style.removeProperty('display');
    closeBtn.style.removeProperty('visibility');
    closeBtn.style.removeProperty('pointer-events');
  }
  m.classList.add("active");
}
function modalClose(){
  const m = el("modal");
  if(m){
    m.classList.remove("active");
    m.classList.remove("profileMode");
    m.classList.remove("worldcupMode");
  }
  const mb = el("modalBack");
  if(mb) mb.remove();
  const closeBtn = el("modalClose");
  if(closeBtn) closeBtn.onclick = modalClose;
}

/** ROOMS MENU MODALS **/

function getModernBtnSpec(btnName){
  const n = String(btnName||"").trim();
  const map = {
    "btn_join.png":             {pl:"Dołącz do pokoju", en:"Join room", icon:"ico-join2", variant:"blue", wide:true},
    "btn_wejdz_pokoj.png":      {pl:"Dołącz do pokoju", en:"Join room", icon:"ico-join2", variant:"blue", wide:true},
    "btn_enter_room.png":       {pl:"Dołącz do pokoju", en:"Join room", icon:"ico-join2", variant:"blue", wide:true},
    "btn_create.png":           {pl:"Załóż nowy pokój", en:"Create room", icon:"ico-create2", variant:"blue", wide:true},
    "btn_zaloz.png":            {pl:"Załóż nowy pokój", en:"Create room", icon:"ico-create2", variant:"blue", wide:true},
    "btn_create_room.png":      {pl:"Załóż nowy pokój", en:"Create room", icon:"ico-create2", variant:"blue", wide:true},
    "btn_new_login.png":        {pl:"Nowe logowanie", en:"New login", icon:"ico-profile2", variant:"blue", wide:true},
    "btn_menu.png":             {pl:"Menu", en:"Menu", icon:"ico-back2", variant:"blue"},
    "btn_back.png":             {pl:"Cofnij", en:"Back", icon:"ico-back2", variant:"blue"},
    "btn_exit.png":             {pl:"Wyjście", en:"Exit", icon:"ico-exit2", variant:"blue"},
    "btn_profile.png":          {pl:"Profil", en:"Profile", icon:"ico-profile2", variant:"blue"},
    "btn_profil.png":           {pl:"Profil", en:"Profile", icon:"ico-profile2", variant:"blue"},
    "btn_reset_profile.png":    {pl:"Skasuj profil", en:"Delete profile", icon:"ico-trash2", variant:"danger", wide:true},
    "btn_reset_profil.png":     {pl:"Skasuj profil", en:"Delete profile", icon:"ico-trash2", variant:"danger", wide:true},
    "btn_add_profile.png":      {pl:"Dodaj profil", en:"Add profile", icon:"ico-profile2", variant:"blue", wide:true},
    "btn_add_profil.png":       {pl:"Dodaj profil", en:"Add profile", icon:"ico-profile2", variant:"blue", wide:true},
    "btn_avatar.png":           {pl:"Avatar", en:"Avatar", icon:"ico-profile2", variant:"blue"},
    "btn_my_profil.png":        {pl:"Mam profil", en:"My profile", icon:"ico-check", variant:"blue", wide:true},
    "btn_yes.png":              {pl:"TAK", en:"YES", icon:"ico-check", variant:"success", wide:true},
    "btn_no.png":               {pl:"NIE", en:"NO", icon:"ico-no", variant:"danger", wide:true},
    "btn_close.png":            {pl:"Zamknij", en:"Close", icon:"ico-no", variant:"danger"},

    // EVENT MŚ 2026 — przyciski w nowym, systemowym stylu
    "btn_cofnij.png":           {pl:"Cofnij", en:"Back", icon:"ico-back2", variant:"blue"},
    "btn_wyjscie.png":          {pl:"Wyjście", en:"Exit", icon:"ico-exit2", variant:"blue"},
    "btn_dodaj_kolejke.png":    {pl:"Dodaj kolejkę", en:"Add round", icon:"ico-create2", variant:"blue", wide:true},
    "btn_zapisz_kolejke.png":   {pl:"Zapisz kolejkę", en:"Save round", icon:"ico-save2", variant:"blue", wide:true},
    "btn_zapisz_typy.png":      {pl:"Zapisz typy", en:"Save picks", icon:"ico-save2", variant:"success", wide:true},
    "btn_dodaj_wyniki.png":     {pl:"Wpisz wyniki", en:"Enter results", icon:"ico-manual2", variant:"blue", wide:true},
    "btn_zapisz_wyniki.png":    {pl:"Zapisz wyniki", en:"Save results", icon:"ico-save2", variant:"success", wide:true},
    "btn_zakoncz_kolejke.png":  {pl:"Zakończ kolejkę", en:"End round", icon:"ico-no", variant:"danger", wide:true},
    "btn_settings.png":          {pl:"Ustawienia Eventu", en:"Event settings", icon:"ico-manual2", variant:"blue", wide:true}
  };
  return map[n] || null;
}

function makeSysImgButton(btnName, {cls="sysBtn", alt="btn", title="", onClick=null} = {}){
  const spec = getModernBtnSpec(btnName);
  const b = document.createElement("button");
  b.type = "button";

  if(spec){
    const lang = getLang && typeof getLang === 'function' ? getLang() : 'pl';
    b.className = [`imgBtn`, cls, `modernAppBtn`, `sysModernBtn`, `sysModernBtn--${spec.variant||'blue'}`].join(' ').trim();
    if(String(cls||'').includes('sysBtnBig')) b.classList.add('sysModernBtn--big');
    if(String(cls||'').includes('small')) b.classList.add('sysModernBtn--small');
    if(spec.wide) b.classList.add('sysModernBtn--wide');
    const label = lang === 'en' ? spec.en : spec.pl;
    b.innerHTML = `<span class="appBtnIcon ${spec.icon}" aria-hidden="true"></span><span class="label-pl">${spec.pl}</span><span class="label-en">${spec.en}</span>`;
    b.setAttribute('aria-label', label);
    b.title = title || label;
  }else{
    b.className = `imgBtn ${cls}`.trim();
    if(title) b.title = title;
    const img = document.createElement("img");
    img.dataset.btn = btnName;
    img.alt = alt;
    img.src = getBtnDir() + mapBtnName(btnName);
    b.appendChild(img);
  }

  if(onClick) b.onclick = onClick;
  return b;
}

function openRoomsChoiceModal(){
  const wrap = document.createElement("div");
  wrap.className = "roomsChoice";

  const p = document.createElement("div");
  p.className = "muted";
  p.textContent = (getLang()==="en")
    ? "Choose what you want to do:"
    : "Wybierz co chcesz zrobić:";
  wrap.appendChild(p);

  const row = document.createElement("div");
  row.className = "roomsChoiceBtns";

  const btnJoin = makeSysImgButton("btn_join.png", {
    cls:"sysBtn sysBtnBig",
    alt:"join",
    title:(getLang()==="en") ? "Join a room" : "Dołącz do pokoju",
    onClick: ()=>{
      modalClose();
      showCenterLoading();
      setTimeout(async ()=>{
        try{
          await handleJoinFlow();
        }catch(err){
          console.warn("Join flow failed:", err);
          hideCenterLoading();
        }
      }, 2000);
    }
  });

  const btnCreate = makeSysImgButton("btn_create.png", {
    cls:"sysBtn sysBtnBig",
    alt:"create",
    title:(getLang()==="en") ? "Create room" : "Stwórz pokój",
    onClick: ()=>{ modalClose(); openCreateRoomModal(); }
  });

  // NEW LOGIN (placeholder for next step) — wstawiony na środek (między Join i Create)
  const btnNewLogin = makeSysImgButton("btn_new_login.png", {
    cls:"sysBtn sysBtnBig",
    alt:"new-login",
    title:(getLang()==="en") ? "New login" : "Nowe logowanie",
    onClick: ()=>{
      modalClose();
      openNewLoginModal();
    }
  });

  row.appendChild(btnJoin);
  row.appendChild(btnNewLogin);
  row.appendChild(btnCreate);
  wrap.appendChild(row);

  const actions = document.createElement("div");
  actions.className = "roomsChoiceActions";
  actions.style.gap = "14px";

  const btnMenu = makeSysImgButton("btn_menu.png", {
    cls:"sysBtn",
    alt:"menu",
    title:"Menu",
    onClick: ()=>{ modalClose(); showScreen("home"); }
  });

  actions.appendChild(btnMenu);
  wrap.appendChild(actions);

  modalOpen((getLang()==="en") ? "TYPERS ROOMS" : "POKOJE TYPERÓW", wrap);
  const closeBtn = el("modalClose");
  if(closeBtn) closeBtn.style.display = "none";
  // upewnij się, że obrazki przełączą się przy aktualnym języku
  refreshAllButtonImages();
}

async function handleJoinFlow(){
  // If user just entered player number via "Mój profil" and wants to re-join an existing room,
  // do NOT auto-enter saved room. Ask for code and use playerNo login.
  if(window.__pendingPlayerNoLogin === true){
    openJoinRoomModal();
    return;
  }
  const pn = String(getPlayerNo() || (getProfile()||{}).playerNo || "").trim().toUpperCase();
  if(/^[A-Z0-9]{7}$/.test(pn)){
    try{
      const rooms = await __listRoomsForPlayerNo(pn);
      if(rooms.length){
        openJoinRoomModal();
        return;
      }
    }catch(err){
      console.warn("Rooms-for-player lookup failed:", err);
    }
  }
  const saved = getSavedRoom();
  // If user has a saved active room (admin or member), enter immediately only when we do not have a player-number room choice.
  if(saved && saved.length===6){
    try{
      if(/^[A-Z0-9]{7}$/.test(pn)){
        await performNewLogin(pn, saved);
      }else{
        await openRoom(saved, {force:true});
      }
      return;
    }catch(err){
      // If room no longer exists, fall back to asking for code
      console.warn("Saved room open failed:", err);
    }
  }
  openJoinRoomModal();
}

function openJoinRoomModal(){
  const wrap = document.createElement("div");
  wrap.className = "joinRoom";

  const lab = document.createElement("div");
  lab.className = "muted";
  lab.textContent = (getLang()==="en")
    ? "Enter room code (6 characters):"
    : "Podaj kod pokoju (6 znaków):";
  wrap.appendChild(lab);

  const inp = document.createElement("input");
  inp.id = "joinCodeInput";
  inp.className = "input";
  inp.maxLength = 6;
  inp.autocomplete = "off";
  inp.placeholder = "ABC123";
  inp.style.textTransform = "uppercase";
  wrap.appendChild(inp);

  const currentPlayerNo = String(getPlayerNo() || (getProfile()||{}).playerNo || "").trim().toUpperCase();
  const shouldShowRoomsForPlayer = /^[A-Z0-9]{7}$/.test(currentPlayerNo);
  if(shouldShowRoomsForPlayer){
    const roomsHint = document.createElement("div");
    roomsHint.className = "muted";
    roomsHint.style.marginTop = "10px";
    roomsHint.textContent = (getLang()==="en")
      ? "Rooms available for this player number:"
      : "Pokoje dostępne dla tego numeru gracza:";
    wrap.appendChild(roomsHint);

    const select = document.createElement("select");
    select.id = "joinRoomSelectByPlayer";
    select.className = "input";
    select.style.textTransform = "none";
    select.innerHTML = `<option value="">${getLang()==="en" ? "Loading…" : "Ładowanie…"}</option>`;
    wrap.appendChild(select);

    (async ()=>{
      const rooms = await __listRoomsForPlayerNo(currentPlayerNo);
      if(!rooms.length){
        select.innerHTML = `<option value="">${getLang()==="en" ? "No saved rooms for this player" : "Brak pokoi dla tego numeru gracza"}</option>`;
        return;
      }
      select.innerHTML = `<option value="">${getLang()==="en" ? "Choose room from list…" : "Wybierz pokój z listy…"}</option>` + rooms.map(r=>{
        const role = r.admin ? (getLang()==="en" ? "admin" : "admin") : (getLang()==="en" ? "player" : "gracz");
        return `<option value="${escapeHtml(r.code)}">${escapeHtml(r.name)} [${escapeHtml(r.code)}] • ${role}</option>`;
      }).join("");
      if(rooms.length===1){
        select.value = rooms[0].code;
        inp.value = rooms[0].code;
      }else{
        select.value = "";
      }
    })();

    select.addEventListener('change', ()=>{
      const code = String(select.value||'').trim().toUpperCase();
      if(code) inp.value = code;
    });
  }

  const row = document.createElement("div");
row.className = "rowRight";

const btnMenu = makeSysImgButton("btn_menu.png", {
  cls: "sysBtn small",
  alt: "menu",
  title: (getLang()==="en") ? "Menu" : "Menu",
  onClick: ()=>{ modalClose(); openRoomsChoiceModal(); }
});

const btnEnter = makeSysImgButton("btn_wejdz_pokoj.png", {
  cls: "sysBtn joinRoomEnterBtn",
  alt: "enter",
  title: (getLang()==="en") ? "Join" : "Dołącz",
  onClick: async ()=>{
    const code = (inp.value||"").trim().toUpperCase();
    if(code.length!==6){
      showToast(getLang()==="en" ? "Enter 6-character code" : "Wpisz kod (6 znaków)");
      return;
    }

    const select = document.getElementById("joinRoomSelectByPlayer");
    const selectedCode = String(select?.value || "").trim().toUpperCase();
    const chosenFromList = selectedCode.length === 6 && selectedCode === code;

    modalClose();
    // Kod wybrany z listy pokojów przywraca istniejące konto gracza w danym pokoju.
    // Kod wpisany ręcznie pozwala dołączyć do nowego pokoju bez zmiany obecnego profilu.
    const pn = String(getPlayerNo() || (getProfile()||{}).playerNo || "").trim().toUpperCase();
    const usePlayerNoLogin = /^[A-Z0-9]{7}$/.test(pn);
    window.__pendingPlayerNoLogin = false;
    if(usePlayerNoLogin && chosenFromList){
      await performNewLogin(pn, code);
    }else{
      await joinRoom(code);
    }
  }
});

row.appendChild(btnMenu);
row.appendChild(btnEnter);

  wrap.appendChild(row);

  modalOpen((getLang()==="en") ? "JOIN ROOM" : "DOŁĄCZ DO POKOJU", wrap);
  hideCenterLoading();
  setTimeout(()=>{ inp.focus(); }, 50);
}

// ===== NEW LOGIN (other device) =====
// Wymaga: nr gracza + kod pokoju. Szukamy w rooms/{code}/players dokumentu z playerNo.
function openNewLoginModal(){
  const wrap = document.createElement("div");
  wrap.className = "joinRoom";

  const lab1 = document.createElement("div");
  lab1.className = "muted";
  lab1.textContent = (getLang()==="en")
    ? "Enter player number (e.g. P123456):"
    : "Podaj nr gracza (np. P123456):";
  wrap.appendChild(lab1);

  const inpNo = document.createElement("input");
  inpNo.id = "newLoginPlayerNo";
  inpNo.className = "input";
  inpNo.maxLength = 7;
  inpNo.autocomplete = "off";
  inpNo.placeholder = "P123456";
  inpNo.style.textTransform = "uppercase";
  wrap.appendChild(inpNo);

  const lab2 = document.createElement("div");
  lab2.className = "muted";
  lab2.style.marginTop = "10px";
  lab2.textContent = (getLang()==="en")
    ? "Enter room code (6 characters):"
    : "Podaj kod pokoju (6 znaków):";
  wrap.appendChild(lab2);

  const inpCode = document.createElement("input");
  inpCode.id = "newLoginRoomCode";
  inpCode.className = "input";
  inpCode.maxLength = 6;
  inpCode.autocomplete = "off";
  inpCode.placeholder = "ABC123";
  inpCode.style.textTransform = "uppercase";
  wrap.appendChild(inpCode);

  const row = document.createElement("div");
  row.className = "rowRight";

  const btnNo = makeSysImgButton("btn_no.png", {
    cls:"sysBtn",
    alt:"no",
    title:(getLang()==="en")?"No":"Nie",
    onClick: ()=>{ modalClose(); openRoomsChoiceModal(); }
  });

  const btnYes = makeSysImgButton("btn_yes.png", {
    cls:"sysBtn",
    alt:"yes",
    title:(getLang()==="en")?"Yes":"Tak",
    onClick: async ()=>{
      const pn = String(inpNo.value||"").trim().toUpperCase();
      const code = String(inpCode.value||"").trim().toUpperCase();
      if(!/^[A-Z0-9]{7}$/.test(pn)){
        showToast(getLang()==="en" ? "Invalid player number" : "Niepoprawny nr gracza");
        return;
      }
      if(code.length !== 6){
        showToast(getLang()==="en" ? "Invalid room code" : "Niepoprawny kod pokoju");
        return;
      }
      await performNewLogin(pn, code);
    }
  });

  row.appendChild(btnNo);
  row.appendChild(btnYes);
  wrap.appendChild(row);

  modalOpen((getLang()==="en")?"NEW LOGIN":"NOWE LOGOWANIE", wrap);
  setTimeout(()=> inpNo.focus(), 50);
}


async function __findPlayerDocsInRoomByPlayerNo(roomCode, playerNo){
  const pno = String(playerNo||"").trim().toUpperCase();
  if(!pno || !roomCode) return [];
  try{
    const q = boot.query(playersCol(roomCode), boot.where("playerNo","==", pno));
    const qs = await boot.getDocs(q);
    return qs.docs || [];
  }catch(e){
    console.warn("findPlayerDocsInRoomByPlayerNo failed", e);
    return [];
  }
}

function __joinedAtMs(v){
  try{
    if(!v) return 0;
    if(typeof v.toMillis === 'function') return v.toMillis();
    if(typeof v.seconds === 'number') return v.seconds * 1000 + Math.floor((v.nanoseconds||0)/1e6);
    const n = Number(v);
    return Number.isFinite(n) ? n : 0;
  }catch(e){ return 0; }
}

function __chooseCanonicalPlayerDoc(docs){
  if(!Array.isArray(docs) || !docs.length) return null;
  const scored = docs.map(docSnap=>{
    const d = docSnap.data() || {};
    let score = 0;
    if(d.admin) score += 1000;
    if(docSnap.id === userUid) score += 900;
    if(String(d.nick||'').trim()) score += 50;
    if(String(d.avatar||'').trim()) score += 20;
    if(String(d.country||'').trim()) score += 10;
    if(String(d.favClub||'').trim()) score += 10;
    score -= Math.floor(__joinedAtMs(d.joinedAt) / 1000 / 60 / 60 / 24 / 365); // tiny stabilizer
    return {docSnap, d, score, joined: __joinedAtMs(d.joinedAt)};
  });
  scored.sort((a,b)=>{
    if(b.score !== a.score) return b.score - a.score;
    if(a.joined !== b.joined) return a.joined - b.joined;
    return String(a.docSnap.id).localeCompare(String(b.docSnap.id));
  });
  return scored[0].docSnap;
}

async function __canonicalizeRoomPlayerByPlayerNo(roomCode, playerNo){
  const docs = await __findPlayerDocsInRoomByPlayerNo(roomCode, playerNo);
  if(!docs.length) return null;
  const canonical = __chooseCanonicalPlayerDoc(docs);
  if(!canonical) return null;
  if(docs.length <= 1) return canonical;

  try{
    const canonicalRef = boot.doc(db, 'rooms', roomCode, 'players', canonical.id);
    const canonicalData = canonical.data() || {};
    const patch = {
      uid: canonical.id,
      playerNo: String(playerNo||'').trim().toUpperCase() || null,
      admin: !!canonicalData.admin,
      nick: canonicalData.nick || null,
      country: canonicalData.country || null,
      favClub: canonicalData.favClub || null,
      avatar: canonicalData.avatar || null,
      joinedAt: canonicalData.joinedAt || boot.serverTimestamp(),
      lastActiveAt: boot.serverTimestamp()
    };
    await boot.setDoc(canonicalRef, patch, {merge:true});

    for(const docSnap of docs){
      if(docSnap.id === canonical.id) continue;
      const d = docSnap.data() || {};
      // migrate picks if canonical has none and duplicate has picks
      try{
        const dupPickRef = boot.doc(db, 'rooms', roomCode, 'picks', docSnap.id);
        const canPickRef = boot.doc(db, 'rooms', roomCode, 'picks', canonical.id);
        const [dupPickSnap, canPickSnap] = await Promise.all([boot.getDoc(dupPickRef), boot.getDoc(canPickRef)]);
        const dupPicks = dupPickSnap.exists() ? (dupPickSnap.data()?.picks || null) : null;
        const canPicks = canPickSnap.exists() ? (canPickSnap.data()?.picks || null) : null;
        if(dupPicks && (!canPicks || !Object.keys(canPicks).length)){
          await boot.setDoc(canPickRef, { picks: dupPicks }, {merge:true});
        }
      }catch(e){ console.warn('picks migration failed', e); }

      // merge richer profile/admin fields if duplicate has something missing
      const enrich = {};
      if(d.admin && !canonicalData.admin) enrich.admin = true;
      if(!canonicalData.nick && d.nick) enrich.nick = d.nick;
      if(!canonicalData.country && d.country) enrich.country = d.country;
      if(!canonicalData.favClub && d.favClub) enrich.favClub = d.favClub;
      if(!canonicalData.avatar && d.avatar) enrich.avatar = d.avatar;
      if(Object.keys(enrich).length){
        enrich.uid = canonical.id;
        enrich.playerNo = String(playerNo||'').trim().toUpperCase() || null;
        enrich.lastActiveAt = boot.serverTimestamp();
        await boot.setDoc(canonicalRef, enrich, {merge:true});
      }

      try{ await boot.deleteDoc(boot.doc(db, 'rooms', roomCode, 'players', docSnap.id)); }catch(e){ console.warn('dup player delete failed', e); }
      try{ await boot.deleteDoc(boot.doc(db, 'rooms', roomCode, 'picks', docSnap.id)); }catch(e){}
    }
  }catch(e){
    console.warn('__canonicalizeRoomPlayerByPlayerNo failed', e);
  }
  return canonical;
}

async function __resolveRoomIdentityByPlayerNo(roomCode, playerNo){
  const pno = String(playerNo||'').trim().toUpperCase();
  if(!roomCode || !pno) return null;
  const canonical = await __canonicalizeRoomPlayerByPlayerNo(roomCode, pno);
  if(canonical){
    userUid = canonical.id;
    return canonical;
  }
  return null;
}

async function __listRoomsForPlayerNo(playerNo){
  const pno = String(playerNo||'').trim().toUpperCase();
  if(!pno) return [];
  const out = [];
  try{
    const roomsSnap = await boot.getDocs(boot.collection(db, 'rooms'));
    for(const roomDoc of roomsSnap.docs || []){
      const code = String(roomDoc.id || '').trim().toUpperCase();
      if(code.length !== 6) continue;
      const data = roomDoc.data() || {};
      const docs = await __findPlayerDocsInRoomByPlayerNo(code, pno);
      if(docs.length){
        const canonical = __chooseCanonicalPlayerDoc(docs);
        const pd = canonical ? (canonical.data() || {}) : {};
        out.push({
          code,
          name: String(data.name || code),
          admin: !!pd.admin,
          joinedAtMs: __joinedAtMs(pd.joinedAt)
        });
      }
    }
  }catch(e){ console.warn('__listRoomsForPlayerNo failed', e); }
  out.sort((a,b)=>{
    if(b.joinedAtMs !== a.joinedAtMs) return b.joinedAtMs - a.joinedAtMs;
    return String(a.name).localeCompare(String(b.name), 'pl');
  });
  return out;
}

async function performNewLogin(playerNo, roomCode){
  try{
    const pno = String(playerNo||"").trim().toUpperCase();
    const code = String(roomCode||"").trim().toUpperCase();
    const snap = await boot.getDoc(roomRef(code));
    if(!snap.exists()){
      showToast(getLang()==="en" ? "Room not found" : "Nie ma takiego pokoju");
      return;
    }

    const canonical = await __resolveRoomIdentityByPlayerNo(code, pno);
    if(!canonical){
      showToast(getLang()==="en" ? "Player number not found in this room" : "Nie znaleziono nr gracza w tym pokoju");
      return;
    }

    const data = canonical.data() || {};
    if(data.nick) localStorage.setItem(KEY_NICK, String(data.nick));
    const prof = getProfile() || {};
    if(data.country) prof.country = String(data.country);
    if(data.favClub) prof.favClub = String(data.favClub);
    if(data.avatar) prof.avatar = String(data.avatar);
    prof.nick = String(data.nick || prof.nick || "");
    prof.playerNo = pno;
    setProfile(prof);
    localStorage.setItem(KEY_PLAYER_NO, pno);
    localStorage.setItem(KEY_LAST_PLAYERNO, pno);
    __setAuthedThisSession(pno);

    localStorage.setItem(KEY_ACTIVE_ROOM, code);
    pushRoomHistory(code);

    window.__pendingPlayerNoLogin = false;
    modalClose();
    await openRoomWithEntryLoader(code, {force:true});
  }catch(e){
    console.error(e);
    showToast(getLang()==="en" ? "Cannot login" : "Nie udało się zalogować");
  }
}

function openCreateRoomModal(){
  const wrap = document.createElement("div");
  wrap.className = "createRoom";

  const lab = document.createElement("div");
  lab.className = "muted";
  lab.textContent = (getLang()==="en")
    ? "Room name:"
    : "Nazwa pokoju:";
  wrap.appendChild(lab);

  const inp = document.createElement("input");
  inp.id = "createRoomNameInput";
  inp.className = "input";
  inp.maxLength = 24;
  inp.autocomplete = "off";
  inp.placeholder = (getLang()==="en") ? "e.g. Friends League" : "np. Ekipa znajomych";
  wrap.appendChild(inp);

  const row = document.createElement("div");
  row.className = "rowRight";

const btnMenu = makeSysImgButton("btn_menu.png", {
  cls: "sysBtn small",
  alt: "menu",
  title: (getLang()==="en") ? "Menu" : "Menu",
  onClick: ()=>{ modalClose(); openRoomsChoiceModal(); }
});

const btnCreate = makeSysImgButton("btn_zaloz.png", {
  cls: "sysBtn",
  alt: "create",
  title: (getLang()==="en") ? "Create" : "Stwórz",
  onClick: async ()=>{
    const name = (inp.value||"").trim();
    if(name.length<2){
      showToast(getLang()==="en" ? "Enter room name" : "Wpisz nazwę pokoju");
      return;
    }
    modalClose();
    await createRoom(name);
  }
});

row.appendChild(btnMenu);
row.appendChild(btnCreate);

  wrap.appendChild(row);

  modalOpen((getLang()==="en") ? "CREATE ROOM" : "STWÓRZ POKÓJ", wrap);
  setTimeout(()=>{ inp.focus(); }, 50);
}



// ===== Clear profile (wipe all local data + caches) =====
async function clearProfile(){
  const ok = await customConfirmClearProfile();
  if(!ok) return;
  try{
    localStorage.clear();
    sessionStorage.clear();

    // Clear Cache Storage (PWA)
    if ("caches" in window){
      const keys = await caches.keys();
      await Promise.all(keys.map(k => caches.delete(k)));
    }

    // Unregister service workers
    if (navigator.serviceWorker && navigator.serviceWorker.getRegistrations){
      const regs = await navigator.serviceWorker.getRegistrations();
      await Promise.all(regs.map(r => r.unregister()));
    }

    showToast(t("cleared"));
    setTimeout(()=> location.reload(), 450);
  }catch(e){
    console.error(e);
    alert(t("clearFailed"));
  }
}

// Custom confirm modal for clearing profile (instead of system confirm)
// ===== Clear profile confirm modal — system buttons consistent with the game =====
let _clearProfileConfirmModal = null;
function ensureClearProfileConfirmModal(){
  if(_clearProfileConfirmModal) return _clearProfileConfirmModal;
  ensureSystemConfirmStyles();

  if(!document.getElementById('clearProfileConfirmStyles')){
    const st = document.createElement('style');
    st.id = 'clearProfileConfirmStyles';
    st.textContent = `
      .clearProfileOverlay{position:fixed;inset:0;z-index:99999;background:rgba(0,0,0,.55);display:none;align-items:center;justify-content:center;padding:16px;}
      .clearProfileBox{width:min(860px,92vw);background:rgba(6,18,40,.94);border:1px solid rgba(255,255,255,.12);border-radius:16px;box-shadow:0 18px 60px rgba(0,0,0,.55);padding:22px 22px 18px;}
      .clearProfileTitle{font-weight:900;font-size:22px;margin:0 0 10px 0;color:#fff;}
      .clearProfileText{font-weight:650;line-height:1.35;font-size:15px;color:rgba(255,255,255,.90);white-space:pre-wrap;}
    `;
    document.head.appendChild(st);
  }

  const overlay = document.createElement('div');
  overlay.className = 'clearProfileOverlay';
  overlay.innerHTML = `
    <div class="clearProfileBox" role="dialog" aria-modal="true">
      <div class="clearProfileTitle" id="clearProfileConfirmTitle"></div>
      <div class="clearProfileText" id="clearProfileConfirmText"></div>
      <div class="clearProfileActions systemConfirmActions">
        <button id="clearProfileBtnYes" class="modernAppBtn systemConfirmBtn" type="button">
          <span class="appBtnIcon ico-check" aria-hidden="true"></span><span class="label-pl">TAK</span><span class="label-en">YES</span>
        </button>
        <button id="clearProfileBtnNo" class="modernAppBtn systemConfirmBtn" type="button">
          <span class="appBtnIcon ico-no" aria-hidden="true"></span><span class="label-pl">NIE</span><span class="label-en">NO</span>
        </button>
      </div>
    </div>
  `;
  document.body.appendChild(overlay);

  const elTitle = overlay.querySelector('#clearProfileConfirmTitle');
  const elText = overlay.querySelector('#clearProfileConfirmText');
  const btnYes = overlay.querySelector('#clearProfileBtnYes');
  const btnNo = overlay.querySelector('#clearProfileBtnNo');

  let _resolver = null;
  function close(val){
    overlay.style.display = 'none';
    const r = _resolver; _resolver = null;
    if(r) r(val);
  }

  overlay.addEventListener('click', (e)=>{ if(e.target === overlay) close(false); });
  btnNo.addEventListener('click', ()=>close(false));
  btnYes.addEventListener('click', ()=>close(true));

  _clearProfileConfirmModal = {
    open: (text)=>{
      const en = getLang()==='en';
      elTitle.textContent = en ? 'Delete profile' : 'Skasuj profil';
      btnYes.setAttribute('aria-label', en ? 'Yes' : 'Tak');
      btnNo.setAttribute('aria-label', en ? 'No' : 'Nie');
      elText.textContent = text;
      overlay.style.display = 'flex';
      return new Promise(resolve=>{ _resolver = resolve; });
    }
  };

  return _clearProfileConfirmModal;
}

// ===== RIGHT PANEL: players list should fill space until buttons, scroll only on overflow =====
function ensurePlayersPanelFillFix(){
  if(document.getElementById('playersPanelFillFix')) return;
  const st = document.createElement('style');
  st.id = 'playersPanelFillFix';
  st.textContent = `
    /* Right panel layout: allow playersList to grow to bottom stack */
    .rightBar{display:flex;flex-direction:column;}
    .rightBar .playersList{flex:1 1 auto; min-height:0; overflow-y:auto; -webkit-overflow-scrolling:touch;}
    .rightBar .rightBottomStack{flex:0 0 auto;}
    /* remove spacer that was stealing space */
    .rightBar > .spacer{display:none !important;}
    /* optional: hide scrollbar visuals but keep scroll */
    .rightBar .playersList{scrollbar-width:none;}
    .rightBar .playersList::-webkit-scrollbar{width:0;height:0;}
  `;
  document.head.appendChild(st);
}

async function customConfirmClearProfile(){
  const txt = (getLang()==='en')
    ? 'Are you sure you want to delete your profile? Deleting it will remove all your stats and everything related to this profile. Do you confirm deleting the profile?'
    : 'Czy na pewno chcesz skasować swój profil. Usunięcie go spowoduje utratę wszystkich statystyk i wszystkiego co z tym profilem jest związane. Czy potwierdzasz usunięcie profilu?';
  return await ensureClearProfileConfirmModal().open(txt);
}


function ensureSystemConfirmStyles(){
  if(document.getElementById('systemConfirmButtonStyles')) return;
  const st = document.createElement('style');
  st.id = 'systemConfirmButtonStyles';
  st.textContent = `
    .systemConfirmActions{display:flex;gap:18px;justify-content:center;align-items:center;flex-wrap:wrap;margin-top:20px;}
    .systemConfirmBtn.modernAppBtn{
      min-width:172px;
      min-height:52px;
      padding:9px 18px;
      border-radius:14px;
      gap:10px;
      font-size:16px;
      line-height:1;
    }
    .systemConfirmBtn.modernAppBtn .appBtnIcon{width:25px;height:25px;flex:0 0 25px;}
    @media (max-width:520px){
      .systemConfirmActions{gap:12px;}
      .systemConfirmBtn.modernAppBtn{min-width:132px;min-height:46px;padding:8px 13px;font-size:14px;}
      .systemConfirmBtn.modernAppBtn .appBtnIcon{width:22px;height:22px;flex-basis:22px;}
    }
  `;
  document.head.appendChild(st);
}

// ===== Delete player (admin) confirm modal (YES/NO) =====
// Uses ui/buttons/{lang}/btn_yes.png and btn_no.png
let _deletePlayerConfirmModal = null;
function ensureDeletePlayerConfirmModal(){
  if(_deletePlayerConfirmModal) return _deletePlayerConfirmModal;
  ensureSystemConfirmStyles();

  if(!document.getElementById('deletePlayerConfirmStyles')){
    const st = document.createElement('style');
    st.id = 'deletePlayerConfirmStyles';
    st.textContent = `
      .deletePlayerOverlay{position:fixed;inset:0;z-index:99999;background:rgba(0,0,0,.55);display:none;align-items:center;justify-content:center;padding:16px;}
      .deletePlayerBox{width:min(820px,92vw);background:rgba(6,18,40,.94);border:1px solid rgba(255,255,255,.12);border-radius:16px;box-shadow:0 18px 60px rgba(0,0,0,.55);padding:22px 22px 18px;}
      .deletePlayerTitle{font-weight:900;font-size:22px;margin:0 0 10px 0;color:#fff;}
      .deletePlayerText{font-weight:650;line-height:1.35;font-size:15px;color:rgba(255,255,255,.90);white-space:pre-wrap;}
    `;
    document.head.appendChild(st);
  }

  const overlay = document.createElement('div');
  overlay.className = 'deletePlayerOverlay';
  overlay.innerHTML = `
    <div class="deletePlayerBox" role="dialog" aria-modal="true">
      <div class="deletePlayerTitle" id="deletePlayerConfirmTitle"></div>
      <div class="deletePlayerText" id="deletePlayerConfirmText"></div>
      <div class="deletePlayerActions systemConfirmActions">
        <button id="deletePlayerBtnYes" class="modernAppBtn systemConfirmBtn" type="button">
          <span class="appBtnIcon ico-check" aria-hidden="true"></span><span class="label-pl">TAK</span><span class="label-en">YES</span>
        </button>
        <button id="deletePlayerBtnNo" class="modernAppBtn systemConfirmBtn" type="button">
          <span class="appBtnIcon ico-no" aria-hidden="true"></span><span class="label-pl">NIE</span><span class="label-en">NO</span>
        </button>
      </div>
    </div>
  `;
  document.body.appendChild(overlay);

  const elTitle = overlay.querySelector('#deletePlayerConfirmTitle');
  const elText = overlay.querySelector('#deletePlayerConfirmText');
  const btnYes = overlay.querySelector('#deletePlayerBtnYes');
  const btnNo = overlay.querySelector('#deletePlayerBtnNo');

  let _resolver = null;
  function close(val){
    overlay.style.display = 'none';
    const r = _resolver; _resolver = null;
    if(r) r(val);
  }

  overlay.addEventListener('click', (e)=>{ if(e.target === overlay) close(false); });
  btnNo.addEventListener('click', ()=>close(false));
  btnYes.addEventListener('click', ()=>close(true));

  _deletePlayerConfirmModal = {
    open: (text)=>{
      const en = getLang()==='en';
      elTitle.textContent = en ? 'Delete player' : 'Usuń gracza';
      btnYes.setAttribute('aria-label', en ? 'Yes' : 'Tak');
      btnNo.setAttribute('aria-label', en ? 'No' : 'Nie');
      elText.textContent = text;
      overlay.style.display = 'flex';
      return new Promise(resolve=>{ _resolver = resolve; });
    }
  };

  return _deletePlayerConfirmModal;
}

async function confirmDeletePlayer(nick){
  const txt = (getLang()==='en')
    ? `Delete player and permanently remove them?\n\nPlayer: ${nick}`
    : `Czy skasować i bezpowrotnie usunąć gracza?\n\nGracz: ${nick}`;
  return await ensureDeletePlayerConfirmModal().open(txt);
}

async function adminDeletePlayer(uid, nick){
  if(!isAdmin()) return;
  if(!currentRoomCode) return;
  if(uid === currentRoom?.adminUid) { showToast(getLang()==='en' ? "Can't delete admin" : "Nie można usunąć admina"); return; }
  if(uid === userUid) { showToast(getLang()==='en' ? "Can't delete yourself" : "Nie można usunąć siebie"); return; }

  const ok = await confirmDeletePlayer(nick || "—");
  if(!ok) return;

  try{
    await boot.deleteDoc(boot.doc(db, "rooms", currentRoomCode, "picks", uid));
  }catch{}
  try{
    await boot.deleteDoc(boot.doc(db, "rooms", currentRoomCode, "players", uid));
  }catch(e){
    console.error(e);
  }

  // Exit delete mode after action
  deletePlayerMode = false;
  renderPlayers(lastPlayers);
}


// ===== "My profile" – enter player number modal (YES/NO) =====
// BUILD 3087: system buttons consistent with the rest of the game
let _myProfileNoModal = null;
function ensureMyProfileNoModal(){
  if(_myProfileNoModal) return _myProfileNoModal;
  ensureSystemConfirmStyles();

  if(!document.getElementById('myProfileNoStyles')){
    const st = document.createElement('style');
    st.id = 'myProfileNoStyles';
    st.textContent = `
      .myProfileNoOverlay{position:fixed;inset:0;z-index:99999;background:rgba(0,0,0,.55);display:none;align-items:center;justify-content:center;padding:16px;}
      .myProfileNoBox{width:min(780px,92vw);background:rgba(6,18,40,.94);border:1px solid rgba(255,255,255,.12);border-radius:16px;box-shadow:0 18px 60px rgba(0,0,0,.55);padding:22px 22px 18px;}
      .myProfileNoTitle{font-weight:900;font-size:22px;margin:0 0 10px 0;color:#fff;}
      .myProfileNoText{font-weight:650;line-height:1.35;font-size:15px;color:rgba(255,255,255,.90);white-space:pre-wrap;margin-bottom:12px;}
      .myProfileNoRow{display:flex;justify-content:center;margin:12px 0 6px;}
      .myProfileNoInput{width:min(420px,86vw);padding:10px 12px;border-radius:10px;border:1px solid rgba(0,0,0,.25);background:#fff;color:#000;font-weight:800;letter-spacing:.5px;text-transform:uppercase;}
      .myProfileNoActions.systemConfirmActions{margin-top:18px;}
    `;
    document.head.appendChild(st);
  }

  const overlay = document.createElement('div');
  overlay.className = 'myProfileNoOverlay';
  overlay.innerHTML = `
    <div class="myProfileNoBox" role="dialog" aria-modal="true">
      <div class="myProfileNoTitle" id="myProfileNoTitle"></div>
      <div class="myProfileNoText" id="myProfileNoText"></div>
      <div class="myProfileNoRow">
        <input id="myProfileNoInput" class="myProfileNoInput" type="text" maxlength="7" placeholder="A123456" />
      </div>
      <div class="myProfileNoActions systemConfirmActions">
        <button id="myProfileNoYes" class="modernAppBtn systemConfirmBtn" type="button">
          <span class="appBtnIcon ico-check" aria-hidden="true"></span><span class="label-pl">TAK</span><span class="label-en">YES</span>
        </button>
        <button id="myProfileNoNo" class="modernAppBtn systemConfirmBtn" type="button">
          <span class="appBtnIcon ico-no" aria-hidden="true"></span><span class="label-pl">NIE</span><span class="label-en">NO</span>
        </button>
      </div>
    </div>
  `;
  document.body.appendChild(overlay);

  const title = overlay.querySelector('#myProfileNoTitle');
  const textNode = overlay.querySelector('#myProfileNoText');
  const inp = overlay.querySelector('#myProfileNoInput');
  const btnYes = overlay.querySelector('#myProfileNoYes');
  const btnNo = overlay.querySelector('#myProfileNoNo');

  let _resolver = null;
  function close(val){
    overlay.style.display = 'none';
    const r = _resolver; _resolver = null;
    if(r) r(val);
  }

  overlay.addEventListener('click', (e)=>{ if(e.target === overlay) close(null); });
  btnNo.addEventListener('click', ()=>close(null));
  btnYes.addEventListener('click', ()=>{
    const raw = String(inp.value || '').trim().toUpperCase();
    close(raw);
  });

  _myProfileNoModal = {
    open: ()=>{
      const en = getLang()==='en';
      title.textContent = en ? 'My profile' : 'Mój profil';
      textNode.textContent = en ? 'Enter player number' : 'Wpisz nr gracza';
      btnYes.setAttribute('aria-label', en ? 'Yes' : 'Tak');
      btnNo.setAttribute('aria-label', en ? 'No' : 'Nie');
      inp.value = "";
      overlay.style.display = 'flex';
      setTimeout(()=>{ try{ inp.focus(); }catch(e){} }, 50);
      return new Promise(resolve=>{ _resolver = resolve; });
    }
  };

  return _myProfileNoModal;
}

async function askAndSetPlayerNoFromMyProfile(){
  const lang = getLang();
  const raw = await ensureMyProfileNoModal().open();
  if(!raw) return;

  // Accept formats: A123456 or just 123456 (then prefix from profile/country or X)
  let val = raw;
  if(/^[0-9]{6}$/.test(val)){
    const p = getProfile() || {};
    const c = String(p.country || "").trim().toUpperCase();
    const prefix = (c && /^[A-Z]{2}$/.test(c)) ? c[0] : "X";
    val = prefix + val;
  }
  if(!/^[A-Z][0-9]{6}$/.test(val)){
    showToast(lang==='en' ? 'Invalid player number. Use A123456.' : 'Niepoprawny nr gracza. Użyj formatu A123456.');
    return;
  }

  localStorage.setItem(KEY_PLAYER_NO, val);
  const p = getProfile() || {};
  p.playerNo = val;
  setProfile(p);

  // Update readonly field if profile modal is open
  const pnEl = document.getElementById("profilePlayerNo");
  if(pnEl) pnEl.value = val;

  try{ updatePlayerDocProfile(); }catch{}
  showToast(lang==='en' ? 'Player number saved.' : 'Nr gracza zapisany.');

  // After entering player number, go straight to room join/create window.
  // Next join action will use playerNo-based login (restore profile from room).
  window.__pendingPlayerNoLogin = true;
  try{ openRoomsChoiceModal(); }catch{}
}



// ===== Regulamin TYPERA — BUILD 3087 =====
function syncRulesLanguage(){
  const ov = el("rulesOverlay");
  if(!ov) return;
  const lang = getLang()==="en" ? "en" : "pl";
  ov.dataset.rulesLang = lang;
}

let _rulesPromptShownThisLogin = false;

function getRulesAcceptanceKey(){
  const prof = getProfile() || {};
  const playerNo = String(prof.playerNo || getPlayerNo() || "").trim().toUpperCase();
  return /^[A-Z0-9]{7}$/.test(playerNo)
    ? `typerRulesAccepted:${playerNo}`
    : "typerRulesAccepted:current";
}

function hasAcceptedRules(){
  try{
    return localStorage.getItem(getRulesAcceptanceKey()) === "1";
  }catch{
    return false;
  }
}

function openRulesModal(){
  const ov = el("rulesOverlay");
  if(!ov) return;
  syncRulesLanguage();
  const content = ov.querySelector(".rulesContent");
  if(content) content.scrollTop = 0;
  ov.hidden = false;
  ov.classList.add("show");
  ov.setAttribute("aria-hidden", "false");
}

function closeRulesModal(accepted=false){
  if(accepted){
    try{
      localStorage.setItem(getRulesAcceptanceKey(), "1");
      localStorage.setItem(`${getRulesAcceptanceKey()}:acceptedAt`, new Date().toISOString());
    }catch{}
  }
  const ov = el("rulesOverlay");
  if(!ov) return;
  ov.classList.remove("show");
  ov.setAttribute("aria-hidden", "true");
  ov.hidden = true;
}

function maybeShowRulesAfterRoomLogin(){
  if(_rulesPromptShownThisLogin || hasAcceptedRules()) return;
  _rulesPromptShownThisLogin = true;
  setTimeout(()=>openRulesModal(), 120);
}

// ===== Settings modal =====
function openSettings(){
  const wrap = document.createElement("div");
  wrap.style.display = "flex";
  wrap.style.flexDirection = "column";
  wrap.style.gap = "12px";

  const head = document.createElement("div");
  head.className = "chip";
  head.textContent = t("settings");
  // delikatnie większy nagłówek w oknie Ustawień
  head.style.fontSize = "18px";
  head.style.padding = "12px 16px";
  wrap.appendChild(head);

  // Przyciski: Profil + Reset profilu (bez avatara i bez opisów)
  const btnRow = document.createElement("div");
  btnRow.className = "settingsActionRow";

  const makeSettingsActionBtn = ({iconCls, pl, en, onClick})=>{
    const b = document.createElement("button");
    b.type = "button";
    b.className = "imgBtn modernAppBtn settingsActionBtn";
    b.innerHTML = `<span class="appBtnIcon ${iconCls}" aria-hidden="true"></span><span class="label-pl">${pl}</span><span class="label-en">${en}</span>`;
    b.title = getLang()==="en" ? en : pl;
    b.setAttribute("aria-label", b.title);
    if(onClick) b.onclick = onClick;
    return b;
  };

  const btnProfil = makeSettingsActionBtn({
    iconCls: "ico-profile2",
    pl: "Profil",
    en: "Profile",
    onClick: ()=> openProfileModal({required:false})
  });
  btnRow.appendChild(btnProfil);

  const btnClear = makeSettingsActionBtn({
    iconCls: "ico-trash2",
    pl: "Skasuj profil",
    en: "Delete profile",
    onClick: ()=> clearProfile()
  });
  btnRow.appendChild(btnClear);

  wrap.appendChild(btnRow);

  modalOpen(t("settings"), wrap);
}


function getNick(){
  return (localStorage.getItem(KEY_NICK) || "").trim();
}
async function ensureNick(){
  let nick = getNick();
  if(nick) return nick;

  while(!nick){
    const res = await nickModalAsk();
    if(res === null) return null; // cancelled
    nick = (res || "").trim();
    if (nick.length < 3 || nick.length > 16){
      nick = "";
      showToast(t("nickInvalid"));
    }
  }

  localStorage.setItem(KEY_NICK, nick);
  refreshNickLabels();
  return nick;
}

// =====================
// PROFIL (v1)
// =====================
function getProfile(){
  try{
    const raw = localStorage.getItem(KEY_PROFILE);
    return raw ? JSON.parse(raw) : null;
  }catch(e){
    return null;
  }
}

function setProfile(p){
  localStorage.setItem(KEY_PROFILE, JSON.stringify(p || {}));
}

function getPlayerNo(){
  const p = getProfile() || {};
  const fromProfile = String(p.playerNo || "").trim();
  const fromLS = String(localStorage.getItem(KEY_PLAYER_NO) || "").trim();
  const val = (fromProfile || fromLS).toUpperCase();
  return /^[A-Z]\d{6}$/.test(val) ? val : "";
}

// ===== PIN LOGIN (local per device) =====
const KEY_SESSION_AUTH = "typer_session_auth_v1";
const KEY_LAST_PLAYERNO = "typer_last_playerno_v1";
const KEY_PINHASH_PREFIX = "typer_pinhash_"; // + playerNo

function __pinKey(playerNo){
  return KEY_PINHASH_PREFIX + String(playerNo||"").trim().toUpperCase();
}

// Simple SHA-256 hash (browser native)
async function __sha256(text){
  const enc = new TextEncoder();
  const buf = await crypto.subtle.digest("SHA-256", enc.encode(text));
  return Array.from(new Uint8Array(buf)).map(b=>b.toString(16).padStart(2,"0")).join("");
}

function __getStoredPinHash(playerNo){
  try{ return (localStorage.getItem(__pinKey(playerNo)) || "").trim(); }catch(e){ return ""; }
}

async function __setStoredPinHash(playerNo, pin){
  const pno = String(playerNo||"").trim().toUpperCase();
  const hash = await __sha256(pno + "|" + String(pin));
  localStorage.setItem(__pinKey(pno), hash);
  return hash;
}

function __isAuthedThisSession(playerNo){
  try{
    const v = (sessionStorage.getItem(KEY_SESSION_AUTH) || "").trim().toUpperCase();
    return v && v === String(playerNo||"").trim().toUpperCase();
  }catch(e){ return false; }
}

function __setAuthedThisSession(playerNo){
  try{ sessionStorage.setItem(KEY_SESSION_AUTH, String(playerNo||"").trim().toUpperCase()); }catch(e){}
}


function __makeLoginEntryChoiceModal(){
  const existing = document.getElementById("loginEntryChoiceModal");
  if(existing) existing.remove();

  const en = getLang() === "en";
  const wrap = document.createElement("div");
  wrap.id = "loginEntryChoiceModal";
  wrap.className = "loginEntryChoiceOverlay";
  wrap.innerHTML = `
    <div class="loginEntryChoiceBox" role="dialog" aria-modal="true" aria-labelledby="loginEntryChoiceTitle">
      <div class="loginEntryChoiceTitle" id="loginEntryChoiceTitle">${en ? "Welcome to TYPER" : "Witaj w TYPERZE"}</div>
      <div class="loginEntryChoiceText">${en ? "Choose how you want to continue." : "Wybierz sposób wejścia do gry."}</div>
      <div class="loginEntryChoiceActions">
        <button id="loginEntryExisting" class="modernAppBtn loginEntryChoiceBtn" type="button">
          <span class="appBtnIcon ico-join2" aria-hidden="true"></span>
          <span class="label-pl">Logowanie</span><span class="label-en">Login</span>
        </button>
        <button id="loginEntryNewProfile" class="modernAppBtn loginEntryChoiceBtn" type="button">
          <span class="appBtnIcon ico-profile2" aria-hidden="true"></span>
          <span class="label-pl">Nowy profil</span><span class="label-en">New profile</span>
        </button>
      </div>
    </div>
  `;

  if(!document.getElementById("loginEntryChoiceStyles")){
    const st = document.createElement("style");
    st.id = "loginEntryChoiceStyles";
    st.textContent = `
      .loginEntryChoiceOverlay{position:fixed;inset:0;z-index:100120;display:flex;align-items:center;justify-content:center;padding:18px;background:rgba(2,9,24,.72);backdrop-filter:blur(9px);-webkit-backdrop-filter:blur(9px);}
      .loginEntryChoiceBox{width:min(600px,92vw);padding:28px 26px 24px;border:1px solid rgba(121,190,255,.28);border-radius:22px;background:linear-gradient(160deg,rgba(7,25,56,.98),rgba(4,14,34,.98));box-shadow:0 26px 70px rgba(0,0,0,.60),inset 0 1px 0 rgba(255,255,255,.10);}
      .loginEntryChoiceTitle{font-size:28px;font-weight:1000;color:#fff;text-align:center;letter-spacing:.2px;}
      .loginEntryChoiceText{margin-top:9px;text-align:center;color:rgba(255,255,255,.78);font-size:15px;font-weight:650;}
      .loginEntryChoiceActions{display:flex;justify-content:center;gap:16px;flex-wrap:wrap;margin-top:24px;}
      .loginEntryChoiceBtn{min-width:220px;min-height:58px;padding:11px 22px;font-size:16px;gap:11px;}
      .loginEntryChoiceBtn .appBtnIcon{width:27px;height:27px;flex-basis:27px;}
      @media(max-width:620px){
        .loginEntryChoiceBox{padding:23px 16px 19px;border-radius:18px;}
        .loginEntryChoiceTitle{font-size:23px;}
        .loginEntryChoiceText{font-size:13px;}
        .loginEntryChoiceActions{gap:11px;margin-top:19px;}
        .loginEntryChoiceBtn{width:100%;min-width:0;min-height:52px;font-size:14px;}
      }
    `;
    document.head.appendChild(st);
  }

  document.body.appendChild(wrap);
  return wrap;
}

function chooseLoginEntryMode(){
  return new Promise((resolve)=>{
    const modal = __makeLoginEntryChoiceModal();
    const finish = (mode)=>{
      modal.remove();
      resolve(mode);
    };
    modal.querySelector("#loginEntryExisting").onclick = ()=>finish("login");
    modal.querySelector("#loginEntryNewProfile").onclick = ()=>finish("newProfile");
  });
}

function createNewProfileFromStartup(){
  return new Promise((resolve)=>{
    openProfileModal({
      required:true,
      newProfile:true,
      onDone: ()=>resolve(true),
      onCancel: ()=>resolve(false)
    });
  });
}

async function returnToLoginEntryFromProfile(){
  try{
    let okLogin = false;
    while(!okLogin){
      const entryMode = await chooseLoginEntryMode();
      if(entryMode === "newProfile"){
        const created = await createNewProfileFromStartup();
        if(!created) continue;
      }
      okLogin = await ensurePinLogin(true);
    }
    showScreen("home");
    openJoinRoomModal();
  }catch(err){
    console.error("Return to login entry failed:", err);
  }
}

function __makeLoginModal(){
  const existing = document.getElementById("pinLoginModal");
  if(existing) return existing;

  const wrap = document.createElement("div");
  wrap.id = "pinLoginModal";
  wrap.className = "modal active";
  wrap.innerHTML = `
    <div class="modalBox" style="max-width:560px; width:min(92vw,560px);">
      <div class="modalTitle" style="display:flex;justify-content:space-between;align-items:center;gap:12px;">
        <div style="font-size:22px;font-weight:800;">${(getLang()==="en")?"Login":"Logowanie"}</div>
      </div>

      <div style="margin-top:10px;opacity:.9;font-size:14px;">
        ${(getLang()==="en")?"Enter your Player No and 4-digit PIN.":"Wpisz nr gracza i 4-cyfrowy PIN."}
      </div>

      <div style="margin-top:14px;display:grid;grid-template-columns:1fr;gap:10px;">
        <label style="display:grid;gap:6px;">
          <span style="font-weight:700;">${(getLang()==="en")?"Player No":"Nr gracza"}</span>
          <input id="pinLoginPlayerNo" class="inp" autocomplete="username" inputmode="text" placeholder="P123456" style="padding:10px 12px;border-radius:10px;border:1px solid rgba(255,255,255,.15);background:rgba(0,0,0,.25);color:#fff;"/>
        </label>

        <label style="display:grid;gap:6px;">
          <span style="font-weight:700;">${(getLang()==="en")?"PIN (4 digits)":"PIN (4 cyfry)"}</span>
          <input id="pinLoginPin" class="inp" autocomplete="current-password" inputmode="numeric" maxlength="4" placeholder="1234" style="padding:10px 12px;border-radius:10px;border:1px solid rgba(255,255,255,.15);background:rgba(0,0,0,.25);color:#fff;"/>
        </label>

        <div id="pinLoginSetArea" style="display:none;gap:10px;">
          <div style="margin-top:2px;opacity:.9;font-size:13px;">
            ${(getLang()==="en")?"No PIN set for this Player No on this device. Set a new PIN now.":"Brak PIN dla tego nr gracza na tym urządzeniu. Ustaw nowy PIN."}
          </div>
          <label style="display:grid;gap:6px;">
            <span style="font-weight:700;">${(getLang()==="en")?"Repeat PIN":"Powtórz PIN"}</span>
            <input id="pinLoginPin2" class="inp" autocomplete="new-password" inputmode="numeric" maxlength="4" placeholder="1234" style="padding:10px 12px;border-radius:10px;border:1px solid rgba(255,255,255,.15);background:rgba(0,0,0,.25);color:#fff;"/>
          </label>
        </div>

        <div id="pinLoginError" style="display:none;color:#ff9b9b;font-weight:700;"></div>

        <div class="pinLoginActions">
          <button id="pinLoginYes" class="modernAppBtn pinLoginActionBtn" type="button" aria-label="${(getLang()==="en")?"Yes":"Tak"}">
            <span class="appBtnIcon ico-check" aria-hidden="true"></span>
            <span class="label-pl">TAK</span><span class="label-en">YES</span>
          </button>
          <button id="pinLoginNo" class="modernAppBtn pinLoginActionBtn" type="button" aria-label="${(getLang()==="en")?"No":"Nie"}">
            <span class="appBtnIcon ico-no" aria-hidden="true"></span>
            <span class="label-pl">NIE</span><span class="label-en">NO</span>
          </button>
        </div>
      </div>
    </div>
  `;
  document.body.appendChild(wrap);
  return wrap;
}

async function ensurePinLogin(force=false){
  // Normally we may skip within the same tab session,
  // but on app start we want to always show the login modal with the last player number.
  const last = (localStorage.getItem(KEY_LAST_PLAYERNO) || getPlayerNo() || "").trim();
  if(!force && last && __isAuthedThisSession(last)) return true;

  return await new Promise((resolve)=>{
    const modal = __makeLoginModal();
    const inpNo = modal.querySelector("#pinLoginPlayerNo");
    const inpPin = modal.querySelector("#pinLoginPin");
    const setArea = modal.querySelector("#pinLoginSetArea");
    const inpPin2 = modal.querySelector("#pinLoginPin2");
    const err = modal.querySelector("#pinLoginError");

    const showErr = (msg)=>{
      err.textContent = msg;
      err.style.display = "block";
    };
    const clearErr = ()=>{ err.style.display="none"; err.textContent=""; };

    // prefill last playerNo
    if(last) inpNo.value = last;

    const refreshSetArea = ()=>{
      const pno = String(inpNo.value||"").trim().toUpperCase();
      if(!pno){ setArea.style.display="none"; return; }
      const has = !!__getStoredPinHash(pno);
      setArea.style.display = has ? "none" : "grid";
    };

    inpNo.addEventListener("input", refreshSetArea);
    refreshSetArea();

    // Focus PIN when last player number is available; otherwise focus player number.
    setTimeout(()=>{
      try{
        if(last){ inpPin.focus(); inpPin.select?.(); }
        else { inpNo.focus(); inpNo.select?.(); }
      }catch(e){}
    }, 20);

    modal.querySelector("#pinLoginNo").onclick = ()=>{ 
      // do not allow continue without login
      showErr((getLang()==="en")?"Login required.":"Logowanie wymagane.");
    };

    modal.querySelector("#pinLoginYes").onclick = async ()=>{
      clearErr();
      const pno = String(inpNo.value||"").trim().toUpperCase();
      const pin = String(inpPin.value||"").trim();
      if(!pno){ showErr((getLang()==="en")?"Enter Player No.":"Wpisz nr gracza."); return; }
      if(!/^[A-Z]\d{6}$/.test(pno) && !/^\d{6,8}$/.test(pno)){
        // allow older formats, just require something non-empty
      }

      const stored = __getStoredPinHash(pno);

      if(stored){
        if(!/^\d{4}$/.test(pin)){ showErr((getLang()==="en")?"Enter 4-digit PIN.":"Wpisz 4-cyfrowy PIN."); return; }
        const hash = await __sha256(pno + "|" + pin);
        if(hash !== stored){
          showErr((getLang()==="en")?"Wrong PIN.":"Błędny PIN.");
          return;
        }
      }else{
        // first time on this device: set PIN
        const pin2 = String(inpPin2.value||"").trim();
        if(!/^\d{4}$/.test(pin)){ showErr((getLang()==="en")?"Set a 4-digit PIN.":"Ustaw 4-cyfrowy PIN."); return; }
        if(pin !== pin2){ showErr((getLang()==="en")?"PINs do not match.":"PIN-y nie są takie same."); return; }
        await __setStoredPinHash(pno, pin);
      }

      // success
      try{ localStorage.setItem(KEY_LAST_PLAYERNO, pno); }catch(e){}
      __setAuthedThisSession(pno);

      // also store in profile if available (so join-room by playerNo works)
      try{
        const prof = getProfile() || {};
        prof.playerNo = pno;
        setProfile(prof);
      }catch(e){}

      modal.classList.remove("active");
      resolve(true);
    };
  });
}

function ensurePlayerNoForCountry(countryCode){
  const c = String(countryCode || "").trim().toUpperCase();
  const prefix = (c && /^[A-Z]{2}$/.test(c)) ? c[0] : "X";

  // Jeśli jest już poprawny numer — dopasuj tylko literę do kraju
  const existing = getPlayerNo();
  if(existing){
    const digits = existing.slice(1);
    const next = prefix + digits;
    localStorage.setItem(KEY_PLAYER_NO, next);
    const p = getProfile() || {};
    p.playerNo = next;
    setProfile(p);
    return next;
  }

  const digits = String(Math.floor(Math.random()*1_000_000)).padStart(6, "0");
  const next = prefix + digits;
  localStorage.setItem(KEY_PLAYER_NO, next);
  const p = getProfile() || {};
  p.playerNo = next;
  setProfile(p);
  return next;
}

function isProfileComplete(p){
  if(!p) return false;
  const nickOk = typeof p.nick === "string" && p.nick.trim().length >= 3;
  const c = String(p.country || "").trim();
  // Accept any ISO-3166 alpha-2 country/region code from our list
  const countryOk = /^[a-z]{2}$/i.test(c) && __COUNTRY_CODE_SET.has(c.toUpperCase());
  return nickOk && countryOk;
}

// ISO 3166-1 alpha-2 country/region codes (plus XK used by many services for Kosovo)
const __COUNTRY_CODES = [
  "AF","AL","DZ","AS","AD","AO","AI","AQ","AG","AR","AM","AW","AU","AT","AZ",
  "BS","BH","BD","BB","BY","BE","BZ","BJ","BM","BT","BO","BQ","BA","BW","BV","BR","IO","BN","BG","BF","BI",
  "CV","KH","CM","CA","KY","CF","TD","CL","CN","CX","CC","CO","KM","CG","CD","CK","CR","CI","HR","CU","CW","CY","CZ",
  "DK","DJ","DM","DO",
  "EC","EG","SV","GQ","ER","EE","SZ","ET",
  "FK","FO","FJ","FI","FR","GF","PF","TF",
  "GA","GM","GE","DE","GH","GI","GR","GL","GD","GP","GU","GT","GG","GN","GW","GY",
  "HT","HM","VA","HN","HK","HU",
  "IS","IN","ID","IR","IQ","IE","IM","IL","IT",
  "JM","JP","JE","JO",
  "KZ","KE","KI","KP","KR","KW","KG",
  "LA","LV","LB","LS","LR","LY","LI","LT","LU",
  "MO","MG","MW","MY","MV","ML","MT","MH","MQ","MR","MU","YT","MX","FM","MD","MC","MN","ME","MS","MA","MZ","MM",
  "NA","NR","NP","NL","NC","NZ","NI","NE","NG","NU","NF","MK","MP","NO",
  "OM",
  "PK","PW","PS","PA","PG","PY","PE","PH","PN","PL","PT","PR","QA",
  "RE","RO","RU","RW",
  "BL","SH","KN","LC","MF","PM","VC","WS","SM","ST","SA","SN","RS","SC","SL","SG","SX","SK","SI","SB","SO","ZA","GS","SS","ES","LK","SD","SR","SJ","SE","CH","SY",
  "TW","TJ","TZ","TH","TL","TG","TK","TO","TT","TN","TR","TM","TC","TV",
  "UG","UA","AE","GB","UM","US","UY","UZ",
  "VU","VE","VN","VG","VI",
  "WF","EH",
  "YE",
  "ZM","ZW",
  "XK"
];
const __COUNTRY_CODE_SET = new Set(__COUNTRY_CODES);

function __getCountryDisplayName(lang, codeUpper){
  // Prefer native browser localization if available
  try{
    if(typeof Intl !== "undefined" && Intl.DisplayNames){
      const dn = new Intl.DisplayNames([lang || "en"], {type:"region"});
      const n = dn.of(codeUpper);
      if(n) return n;
    }
  }catch(e){/* ignore */}
  // Fallbacks (keep a couple common-friendly labels)
  if(codeUpper === "GB") return (lang === "pl") ? "Wielka Brytania" : "United Kingdom";
  if(codeUpper === "US") return (lang === "pl") ? "Stany Zjednoczone" : "United States";
  if(codeUpper === "PL") return (lang === "pl") ? "Polska" : "Poland";
  if(codeUpper === "XK") return (lang === "pl") ? "Kosowo" : "Kosovo";
  return codeUpper;
}

function __buildCountryOptionsHtml(lang){
  const opts = [];
  // Empty option first so the select can start blank
  opts.push('<option value=""></option>');
  for(const codeUpper of __COUNTRY_CODES){
    const value = codeUpper.toLowerCase();
    const name = __getCountryDisplayName(lang, codeUpper);
    opts.push(`<option value="${value}">${escapeHtml(name)}</option>`);
  }
  return opts.join("\n");
}


/* v4007: Avatar picker (auto-detect ui/avatars/avatar_1..avatar_60) */
let __avatarPickerStylesAdded = false;

function __injectAvatarPickerStyles(){
  if(__avatarPickerStylesAdded) return;
  __avatarPickerStylesAdded = true;
  const st = document.createElement("style");
  st.textContent = `
  .avatarPickerOverlay{
    position: fixed; inset: 0; z-index: 99999;
    display: flex; align-items: center; justify-content: center;
    background: rgba(0,0,0,.45);
    backdrop-filter: blur(10px);
    -webkit-backdrop-filter: blur(10px);
  }
  .avatarPickerPanel{
    width: min(860px, 92vw);
    max-height: min(640px, 82vh);
    overflow: hidden;
    border-radius: 22px;
    background: rgba(10,24,44,.88);
    box-shadow: 0 18px 40px rgba(0,0,0,.45);
    border: 1px solid rgba(255,255,255,.12);
  }
  .avatarPickerHeader{
    display:flex; align-items:center; justify-content: space-between;
    padding: 14px 16px;
    border-bottom: 1px solid rgba(255,255,255,.10);
  }
  .avatarPickerTitle{
    font-weight: 800;
    font-size: 22px;
    letter-spacing: .2px;
  }
  .avatarPickerClose,
  .avatarPickerUpload{
    cursor:pointer;
    padding: 8px 12px;
    border-radius: 12px;
    background: rgba(255,255,255,.10);
    border: 1px solid rgba(255,255,255,.12);
    color: #fff;
    font-weight: 700;
  }
  .avatarPickerBody{
    padding: 14px 16px 18px;
    overflow: auto;
    max-height: calc(min(640px, 82vh) - 58px);
  }
  .avatarGrid{
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(74px, 1fr));
    gap: 12px;
  }
  .avatarItem{
    cursor: pointer;
    border-radius: 16px;
    padding: 10px;
    background: rgba(255,255,255,.06);
    border: 1px solid rgba(255,255,255,.10);
    transition: transform .08s ease, background .12s ease;
    display:flex; align-items:center; justify-content:center;
  }
  .avatarItem:hover{ transform: translateY(-1px); background: rgba(255,255,255,.10); }
  .avatarItemSelected{ outline: 2px solid rgba(110,210,255,.9); }
  .avatarItem img{
    width: 58px; height: 58px;
    object-fit: contain;
    image-rendering: auto;
  }
  .profileAvatarImg{
    width: 100%;
    height: 100%;
    object-fit: contain;
    border-radius: 16px;
    display: block;
  }
  /* Profil: stały rozmiar boksu avatara, aby obraz nie rozjeżdżał układu przy pierwszym wejściu */
  .profileAvatarBox{
    width: 180px;
    height: 180px;
    border-radius: 18px;
    overflow: hidden;
    background: rgba(255,255,255,.05);
    border: 1px solid rgba(255,255,255,.10);
    display: flex;
    align-items: center;
    justify-content: center;
  }
  `;
  document.head.appendChild(st);
}

function __avatarCacheBust(){
  // Stabilny cache-bust w obrębie builda
  const v = (window && window.__BUILD) ? window.__BUILD : "";
  return v ? `?v=${encodeURIComponent(v)}` : "";
}

function __normalizeAvatarValue(val){
  if(!val) return "";
  if(typeof val !== "string") return "";
  const raw = String(val).trim();
  if(!raw) return "";
  if(raw.startsWith("data:image/")) return raw;
  // usuń ewentualny query string / hash (cache bust)
  const cleaned = raw.split("?")[0].split("#")[0].trim();
  if(!cleaned) return "";
  // allow either 'avatar_1.png' / 'avatar_1.jpg' or full 'ui/avatars/avatar_1.png'
  if(cleaned.includes("/")) return cleaned;
  return `ui/avatars/${cleaned}`;
}

function __avatarSrc(val){
  const src = __normalizeAvatarValue(val);
  if(!src) return "";
  return src.startsWith("data:image/") ? src : (src + __avatarCacheBust());
}

function __fileToJpegDataUrl(file, maxSide=256, quality=0.86){
  return new Promise((resolve, reject)=>{
    try{
      const fr = new FileReader();
      fr.onerror = ()=> reject(new Error("Nie udało się odczytać pliku."));
      fr.onload = ()=>{
        const img = new Image();
        img.onerror = ()=> reject(new Error("Nie udało się wczytać obrazu."));
        img.onload = ()=>{
          const w = img.width || 1;
          const h = img.height || 1;
          const scale = Math.min(1, maxSide / Math.max(w, h));
          const cw = Math.max(1, Math.round(w * scale));
          const ch = Math.max(1, Math.round(h * scale));
          const canvas = document.createElement("canvas");
          canvas.width = cw;
          canvas.height = ch;
          const ctx = canvas.getContext("2d");
          if(!ctx){ reject(new Error("Brak canvas.")); return; }
          ctx.drawImage(img, 0, 0, cw, ch);
          resolve(canvas.toDataURL("image/jpeg", quality));
        };
        img.src = fr.result;
      };
      fr.readAsDataURL(file);
    }catch(err){ reject(err); }
  });
}

function __probeImage(url, timeoutMs=2500){
  return new Promise((resolve) => {
    const img = new Image();
    let done = false;
    const finish = (ok) => { if(done) return; done = true; resolve(ok); };
    const t = setTimeout(() => finish(false), timeoutMs);
    img.onload = () => { clearTimeout(t); finish(true); };
    img.onerror = () => { clearTimeout(t); finish(false); };
    img.src = url + __avatarCacheBust();
  });
}

async function __listAvailableAvatars(max=30){
  // Avatary systemowe: skanujemy pełny zakres avatar_1..avatar_30
  // bez przerywania po brakach, żeby nowe pliki dodane później do ui/avatars
  // też pojawiały się na liście wyboru.
  const present = [];

  for(let i=1;i<=max;i++){
    const candidates = [
      `ui/avatars/avatar_${i}.png`,
      `ui/avatars/avatar_${i}.jpg`,
      `ui/avatars/avatar_${i}.jpeg`,
    ];

    let found = "";
    for(const u of candidates){
      // eslint-disable-next-line no-await-in-loop
      const ok = await __probeImage(u);
      if(ok){ found = u; break; }
    }

    if(found) present.push(found);
  }

  return present;
}

function __avatarValueToStore(val){
  // dla własnych avatarów przechowujemy dataURL, dla wbudowanych samą nazwę pliku
  if(!val) return "";
  const raw = String(val).trim();
  if(raw.startsWith("data:image/")) return raw;
  const cleaned = raw.split("?")[0].split("#")[0].trim();
  return cleaned.split("/").pop();
}

function openAvatarPicker({lang="pl", current="", onPick}={}){
  __injectAvatarPickerStyles();

  const currentNorm = __normalizeAvatarValue(current);
  const title = (lang==="en") ? "Choose avatar" : "Wybierz avatar";
  const closeTxt = (lang==="en") ? "Close" : "Zamknij";
  const loadingTxt = (lang==="en") ? "Loading..." : "Ładowanie...";
  const emptyTxt = (lang==="en")
    ? "No avatars found in ui/avatars (expected avatar_1.png / avatar_1.jpg ...)."
    : "Nie znaleziono avatarów w ui/avatars (oczekiwane avatar_1.png / avatar_1.jpg ...).";

  const overlay = document.createElement("div");
  overlay.className = "avatarPickerOverlay";
  overlay.innerHTML = `
    <div class="avatarPickerPanel" role="dialog" aria-modal="true">
      <div class="avatarPickerHeader">
        <div class="avatarPickerTitle">${title}</div>
        <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
          <button type="button" class="avatarPickerUpload modernAppBtn sysModernBtn sysModernBtn--blue sysModernBtn--small"><span class="appBtnIcon ico-profile2" aria-hidden="true"></span><span class="label-pl">Dodaj JPG</span><span class="label-en">Add JPG</span></button>
          <button type="button" class="avatarPickerClose modernAppBtn sysModernBtn sysModernBtn--danger sysModernBtn--small"><span class="appBtnIcon ico-no" aria-hidden="true"></span><span class="label-pl">Zamknij</span><span class="label-en">Close</span></button>
        </div>
      </div>
      <div class="avatarPickerBody">
        <input id="__avatarUploadInput" type="file" accept=".jpg,.jpeg,image/jpeg" style="display:none;" />
        <div class="mutedText" id="__avatarLoading">${loadingTxt}</div>
        <div class="avatarGrid" id="__avatarGrid" style="display:none;"></div>
        <div class="mutedText" id="__avatarEmpty" style="display:none;">${emptyTxt}</div>
      </div>
    </div>
  `;
  document.body.appendChild(overlay);

  const closeBtn = overlay.querySelector(".avatarPickerClose");
  const uploadBtn = overlay.querySelector(".avatarPickerUpload");
  const uploadInput = overlay.querySelector("#__avatarUploadInput");
  const grid = overlay.querySelector("#__avatarGrid");
  const loading = overlay.querySelector("#__avatarLoading");
  const empty = overlay.querySelector("#__avatarEmpty");

  const close = () => {
    document.removeEventListener("keydown", onKey);
    overlay.remove();
  };

  const onKey = (e) => {
    if(e.key === "Escape") close();
  };

  document.addEventListener("keydown", onKey);
  closeBtn.addEventListener("click", close);
  if(uploadBtn && uploadInput){
    uploadBtn.addEventListener("click", ()=> uploadInput.click());
    uploadInput.addEventListener("change", async ()=>{
      const file = uploadInput.files && uploadInput.files[0];
      if(!file) return;
      const okType = /image\/jpe?g/i.test(file.type) || /\.jpe?g$/i.test(file.name || "");
      if(!okType){
        alert(lang==="en" ? "Select a JPG file." : "Wybierz plik JPG.");
        uploadInput.value = "";
        return;
      }
      try{
        const dataUrl = await __fileToJpegDataUrl(file, 256, 0.86);
        if(typeof onPick === "function") onPick(dataUrl);
        close();
      }catch(err){
        console.error(err);
        alert(lang==="en" ? "Could not add avatar." : "Nie udało się dodać avatara.");
      }finally{
        uploadInput.value = "";
      }
    });
  }
  overlay.addEventListener("click", (e) => { if(e.target === overlay) close(); });

  (async () => {
    const avatars = await __listAvailableAvatars(60);

    loading.style.display = "none";

    if(!avatars.length){
      empty.style.display = "block";
      return;
    }

    grid.style.display = "grid";
    grid.innerHTML = "";

    avatars.forEach((url) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "avatarItem" + ((currentNorm && currentNorm === url) ? " avatarItemSelected" : "");
      btn.title = url.split("/").pop();
      btn.innerHTML = `<img alt="avatar" src="${url + __avatarCacheBust()}">`;
      btn.addEventListener("click", () => {
        if(typeof onPick === "function") onPick(url);
        close();
      });
      grid.appendChild(btn);
    });
  })().catch((err) => {
    console.error(err);
    loading.style.display = "none";
    empty.style.display = "block";
  });
}

function openProfileModal({required=false, newProfile=false, onDone, onCancel}={}){
  const lang = getLang();
  const L = (lang === "en")
    ? {title:"Profile", desc: required?"Complete your profile to start.":"Edit your profile.", nick:"Nickname", country:"Country", playerNo:"Player number", fav:"Favorite club", saveBtn:"Change", cancelBtn:"Back"}
    : {title:"Profil", desc: required?"Uzupełnij profil, aby rozpocząć grę.":"Edytuj swój profil.", nick:"Nick", country:"Kraj", playerNo:"Nr gracza", fav:"Ulubiony klub", saveBtn:"Zmień", cancelBtn:"Cofnij"};

  const existing = newProfile ? {} : (getProfile() || {});
  const defaultNick = newProfile ? "" : (localStorage.getItem(KEY_NICK) || existing.nick || "").trim();
  // Start blank when no country is set yet
  const defaultCountry = newProfile ? "" : (existing.country || "");
  const defaultFav = newProfile ? "" : (existing.favClub || "").trim();
  const defaultPlayerNo = newProfile ? "" : getPlayerNo();

  const wrap = document.createElement("div");
  wrap.className = "profileModal";
  wrap.innerHTML = `
    <div class="profileRow">
      <div class="profileLeftCol" aria-label="Avatar">
        <div class="profileAvatarBox" style="width:180px;height:180px;overflow:hidden;border-radius:18px;display:flex;align-items:center;justify-content:center;">
          <img id="profileAvatarImg" class="profileAvatarImg" alt="avatar" style="display:none;width:100%;height:100%;object-fit:contain;display:block;" />
          <div class="profileAvatarPlaceholder" id="profileAvatarPlaceholder">🙂</div>
        </div>
        <div id="profileAvatarBtnSlot" class="profileAvatarBtnSlot"></div>
      </div>
      <div class="profileFields">
        <div class="profileDesc">${escapeHtml(L.desc)}</div>
        <label class="profileLabel">${escapeHtml(L.playerNo)}
          <input id="profilePlayerNo" class="profileInput" type="text" value="${escapeHtml(defaultPlayerNo)}" readonly />
        </label>
        <label class="profileLabel">${escapeHtml(L.nick)}
          <input id="profileNick" class="profileInput" type="text" maxlength="16" value="${escapeHtml(defaultNick)}" />
        </label>
        <label class="profileLabel">${escapeHtml(L.country)}
          <select id="profileCountry" class="profileSelect">
            ${__buildCountryOptionsHtml(lang)}
          </select>
        </label>
        <label class="profileLabel">${escapeHtml(L.fav)}
          <input id="profileFav" class="profileInput" type="text" maxlength="26" value="${escapeHtml(defaultFav)}" />
        </label>
      </div>
    </div>
    <div class="profileBtns" id="profileBtns"></div>
  `;

  modalOpen(L.title, wrap);

  // Układ profilu: większy tytuł + przycisk "Wróć" u góry obok "Wyjście"
  const modalEl = el("modal");
  if(modalEl) modalEl.classList.add("profileMode");
  const modalCloseBtn = el("modalClose");
  if(modalCloseBtn){
    modalCloseBtn.onclick = ()=>{
      modalClose();
      if(typeof onCancel === "function"){
        onCancel();
      }else{
        void returnToLoginEntryFromProfile();
      }
    };
  }
  if(modalCloseBtn && !el("modalBack")){
    const btnBackTop = makeSysImgButton("btn_back.png", {cls:"sysBtn small", alt:L.cancelBtn, title:L.cancelBtn});
    btnBackTop.id = "modalBack";
    btnBackTop.onclick = ()=>{
      modalClose();
      if(typeof onCancel === "function") onCancel();
    };
    modalCloseBtn.parentNode.insertBefore(btnBackTop, modalCloseBtn);
  }

  // Avatar (ui/avatars/avatar_1.png ... avatar_60.png) – wybór z okna
  let chosenAvatar = (!newProfile && existing && existing.avatar) ? existing.avatar : "";
  const avatarImgEl = wrap.querySelector("#profileAvatarImg");
  const avatarPlaceholderEl = wrap.querySelector("#profileAvatarPlaceholder");

  function renderProfileAvatar(){
    const path = __normalizeAvatarValue(chosenAvatar);
    if(path){
      if(avatarImgEl){
        avatarImgEl.src = __avatarSrc(path);
        avatarImgEl.onload = ()=>{ try{ avatarImgEl.style.width="100%"; avatarImgEl.style.height="100%"; avatarImgEl.style.objectFit="contain"; }catch(e){} };
        avatarImgEl.style.display = "block";
      }
      if(avatarPlaceholderEl) avatarPlaceholderEl.style.display = "none";
    }else{
      if(avatarImgEl) avatarImgEl.style.display = "none";
      if(avatarPlaceholderEl) avatarPlaceholderEl.style.display = "flex";
    }
  }

  renderProfileAvatar();


  // Przycisk Avatar (obsługę wyboru avatara dodamy w kolejnym kroku)
  const avatarSlot = wrap.querySelector('#profileAvatarBtnSlot');
  if(avatarSlot){
    const btnAvatar = makeSysImgButton('btn_avatar.png', {cls:'sysBtn profileAvatarBtn', alt:(lang==='en'?'Avatar':'Avatar'), title:(lang==='en'?'Avatar':'Avatar')});
    btnAvatar.onclick = ()=>{
      openAvatarPicker({
        lang,
        current: chosenAvatar,
        onPick: async (url)=>{
          chosenAvatar = __avatarValueToStore(url);
          renderProfileAvatar();

          // v2040: po wybraniu własnego JPG zapisujemy go od razu do profilu
          // bez dodatkowego klikania, ale tylko gdy edytujemy już istniejący profil.
          const isCustomUpload = String(url||'').startsWith('data:image/');
          if(isCustomUpload && !required && isProfileComplete(existing) && !!getPlayerNo()){
            try{
              const nick = (document.getElementById("profileNick")?.value || "").trim();
              const country = String((document.getElementById("profileCountry")?.value || "")).trim().toLowerCase();
              const favClub = (document.getElementById("profileFav")?.value || "").trim();
              const avatarVal = __avatarValueToStore(chosenAvatar);
              const playerNo = ensurePlayerNoForCountry(country);
              const profile = {...existing, nick, country, favClub, playerNo, avatar: avatarVal, updatedAt: Date.now()};
              if(isProfileComplete(profile)){
                localStorage.setItem(KEY_NICK, nick);
                setProfile(profile);
                try{ updatePlayerDocProfile(); }catch{}
                refreshNickLabels();
                showToast(lang === "en" ? "Avatar added." : "Avatar dodany.");
              }
            }catch(err){
              console.error(err);
            }
          }
        }
      });
    };
    avatarSlot.appendChild(btnAvatar);

    // Zamiast przycisku "Zmień" na dole: "Dodaj profil" obok "Avatar"
    const btnAddProfile = makeSysImgButton("btn_add_profil.png", {
      cls:"sysBtn profileAvatarBtn profileAddBtn",
      alt:(lang === "en" ? "Add profile" : "Dodaj profil"),
      title:(lang === "en" ? "Add profile" : "Dodaj profil")
    });
    btnAddProfile.onclick = async ()=>{
      const nick = (document.getElementById("profileNick")?.value || "").trim();
      const country = String((document.getElementById("profileCountry")?.value || "")).trim().toLowerCase();
      const favClub = (document.getElementById("profileFav")?.value || "").trim();
      const avatarVal = __avatarValueToStore(chosenAvatar);

      // Czy mamy już zapisany kompletny profil + numer gracza?
      const existingOk = isProfileComplete(existing) && !!getPlayerNo();

      // Czy użytkownik coś zmienił?
      const hasChanges = existingOk && (
        (String(nick||"") !== String(existing.nick||"")) ||
        (String(country||"") !== String(existing.country||"")) ||
        (String(favClub||"") !== String(existing.favClub||"")) ||
        (String(avatarVal||"") !== String(existing.avatar||""))
      );

      // Domyślnie: aktualizujemy istniejący profil (ten sam nr gracza)
      let keepSamePlayerNo = true;

      // Jeśli są zmiany w profilu, pokaż okno potwierdzenia:
      // TAK = uwzględnij zmiany (ten sam nr gracza)
      // NIE = nowy profil (nowy nr gracza)
      if(hasChanges){
        const langNow = getLang();
        const modal = ensureProfileChangeConfirmModal();
        const text = (langNow === "en")
          ? "You changed the player profile. Apply changes?\nYES = apply changes\nNO = new profile"
          : "Dokonałeś zmian w profilu gracza. Czy uwzględnić zmiany.\nJeśli to zmiany kliknij TAK jeśli nowy profil NIE.";
        keepSamePlayerNo = await modal.open({text});
      }

      const playerNo = newProfile
        ? generateFreshPlayerNo(country)
        : (keepSamePlayerNo ? ensurePlayerNoForCountry(country) : generateFreshPlayerNo(country));

      // pokaż w polu readonly
      const pnEl = document.getElementById("profilePlayerNo");
      if(pnEl) pnEl.value = playerNo;

      const profile = {...existing, nick, country, favClub, playerNo, avatar: avatarVal, updatedAt: Date.now()};
      if(!isProfileComplete(profile)){
        showToast(lang === "en" ? "Fill nickname and country." : "Uzupełnij nick i kraj.");
        return;
      }
      localStorage.setItem(KEY_NICK, nick);
      setProfile(profile);

      // Jeśli jesteśmy w pokoju – uaktualnij dane gracza tylko gdy aktualizujemy istniejący profil (TAK)
      if(keepSamePlayerNo){
        try{ updatePlayerDocProfile(); }catch{}
      }

      refreshNickLabels();
      modalClose();
      if(typeof onDone === "function") onDone(profile);
    };
    avatarSlot.appendChild(btnAddProfile);

    // NOWE: btn_my_profil.png (pod Avatar + Dodaj profil) – wpisanie nr gracza ręcznie
    const br = document.createElement('div');
    br.style.flexBasis = '100%';
    br.style.height = '0';
    avatarSlot.appendChild(br);

    const btnMyProfil = makeSysImgButton("btn_my_profil.png", {
      cls:"sysBtn profileAvatarBtn",
      alt:(lang === "en" ? "My profile" : "Mój profil"),
      title:(lang === "en" ? "My profile" : "Mój profil")
    });
    btnMyProfil.onclick = ()=>{ askAndSetPlayerNoFromMyProfile(); };
    avatarSlot.appendChild(btnMyProfil);
  }

  requestAnimationFrame(()=>{
    const sel = document.getElementById("profileCountry");
    if(sel) sel.value = defaultCountry;
  });

  // Dolny pasek przycisków nieużywany w profilu (akcje są przy avatarze + u góry)
  const btnRow = wrap.querySelector("#profileBtns");
  if(btnRow) btnRow.innerHTML = "";
}

async function ensureProfile(){
  const p = getProfile();
  if(isProfileComplete(p)){
    // upewnij się, że nr gracza istnieje
    if(!getPlayerNo()){
      ensurePlayerNoForCountry(p.country);
    }
    return true;
  }
  return await new Promise((resolve)=>{
    openProfileModal({required:true, onDone: ()=>resolve(true), onCancel: ()=>resolve(false)});
  });
}

function nickModalAsk(){
  return new Promise((resolve)=>{
    const wrap = document.createElement("div");
    wrap.className = "nickWrap";

    const hero = document.createElement("div");
    hero.className = "nickHero";

    const icon = document.createElement("div");
    icon.className = "nickIcon";
    icon.textContent = "👤";

    const tx = document.createElement("div");
    const title = document.createElement("div");
    title.className = "nickTitle";
    title.textContent = t("addProfileTitle");
    const sub = document.createElement("div");
    sub.className = "nickSub";
    sub.textContent = t("addProfileSub");
    tx.appendChild(title);
    tx.appendChild(sub);

    hero.appendChild(icon);
    hero.appendChild(tx);

    const label = document.createElement("div");
    label.style.fontWeight = "900";
    label.style.opacity = ".85";
    label.textContent = t("nickLabel");

    const row = document.createElement("div");
    row.className = "nickRow";

    const input = document.createElement("input");
    input.className = "nickInput";
    input.type = "text";
    input.maxLength = 16;
    input.placeholder = t("nickPlaceholder");
    input.value = getNick() || "";
    input.autocomplete = "nickname";

    row.appendChild(input);

    const meta = document.createElement("div");
    meta.className = "nickMeta";

    const tip = document.createElement("div");
    tip.textContent = (getLang() === "pl") ? "3–16 znaków • litery/cyfry" : "3–16 chars • letters/numbers";

    const count = document.createElement("div");
    count.className = "nickCount";
    const updateCount = () => { count.textContent = `${(input.value||"").length}/16`; };
    updateCount();
    input.addEventListener("input", updateCount);

    meta.appendChild(tip);
    meta.appendChild(count);

    const btns = document.createElement("div");
    btns.className = "nickBtns";

    const mkImgBtn = (dataBtn, title) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "imgBtn nickImgBtn";
      b.title = title || "";
      const img = document.createElement("img");
      img.alt = title || "";
      img.dataset.btn = dataBtn;
      // src will be set by refreshAllButtonImages()
      b.appendChild(img);
      return b;
    };

    const btnCancel = mkImgBtn("btn_cancel.png", t("cancel"));
    const btnOk = mkImgBtn("btn_ok.png", t("ok"));

    btns.appendChild(btnCancel);
    btns.appendChild(btnOk);

    wrap.appendChild(hero);
    wrap.appendChild(label);
    wrap.appendChild(row);
    wrap.appendChild(meta);
    wrap.appendChild(btns);

    modalOpen(t("addProfileTitle"), wrap);
    refreshAllButtonImages();

    const closeBtn = el("modalClose");
    const prevCloseOnClick = closeBtn ? closeBtn.onclick : null;

    setTimeout(()=>{ try{ input.focus(); input.select(); }catch(e){} }, 50);

    const closeAndResolve = (val)=>{
      if(closeBtn){
        closeBtn.onclick = prevCloseOnClick || (()=> modalClose());
      }
      modalClose();
      resolve(val);
    };

    if(closeBtn){
      // Keep the close button as an image; only override action to cancel for this modal
      closeBtn.onclick = () => closeAndResolve(null);
    }

    btnCancel.onclick = ()=> closeAndResolve(null);

    const submit = ()=>{
      const v = (input.value || "").trim();
      if(!v){
        showToast(t("nickRequired"));
        try{ input.focus(); }catch(e){}
        return;
      }
      closeAndResolve(v);
    };
    btnOk.onclick = submit;

    input.addEventListener("keydown",(e)=>{
      if(e.key === "Enter"){ e.preventDefault(); submit(); }
      if(e.key === "Escape"){ e.preventDefault(); closeAndResolve(null); }
    });
  });
}
function refreshNickLabels(){
  const nick = getNick() || "—";
  if (el("nickLabelRooms")) el("nickLabelRooms").textContent = nick;
  if (el("nickLabelRoom")) el("nickLabelRoom").textContent = nick;
  if (el("leagueNick")) el("leagueNick").textContent = nick;

  // 6016: karta profilu w pokoju (avatar + nick + kraj + ulubiony klub)
  try{
    const p = getProfile() || {};
    const lang = getLang ? getLang() : "pl";
    const nickShow = (p.nick || nick || "—").toString().trim() || "—";
    if(el("roomProfileNick")) el("roomProfileNick").textContent = nickShow;

    const c = String(p.country || "").trim().toUpperCase();
    const countryName = c ? __getCountryDisplayName(lang, c) : "—";
    if(el("roomProfileCountry")) el("roomProfileCountry").textContent = countryName;

    const fav = String(p.favClub || "").trim();
    if(el("roomProfileFav")) el("roomProfileFav").textContent = (fav || "—");
    if(el("roomProfilePointsText")) el("roomProfilePointsText").textContent = (lang === "en") ? "Points" : "Punkty";
    if(el("roomProfilePlaceText")) el("roomProfilePlaceText").textContent = (lang === "en") ? "Place" : "Miejsce";

    const avatarFile = String(p.avatar || "").trim();
    const avatarImg = el("roomAvatarImg");
    const avatarFallback = el("roomAvatarFallback");
    if(avatarImg){
      if(avatarFile){
        avatarImg.src = __avatarSrc(avatarFile);
        avatarImg.style.display = "block";
        if(avatarFallback) avatarFallback.style.display = "none";
      }else{
        avatarImg.removeAttribute("src");
        avatarImg.style.display = "none";
        if(avatarFallback) avatarFallback.style.display = "block";
      }
    }
    updateRoomProfileLeagueMini();
  }catch(e){/* ignore */}
}

function getSavedRoom(){
  return (localStorage.getItem(KEY_ACTIVE_ROOM) || "").trim().toUpperCase();
}
function clearSavedRoom(){
  localStorage.removeItem(KEY_ACTIVE_ROOM);
}
function pushRoomHistory(code){
  code = (code||"").trim().toUpperCase();
  if(code.length !== 6) return;
  const raw = localStorage.getItem(KEY_ROOMS_HISTORY) || "[]";
  let arr = [];
  try{ arr = JSON.parse(raw); }catch{ arr=[]; }
  arr = arr.filter(x => String(x).toUpperCase() !== code);
  arr.unshift(code);
  arr = arr.slice(0, 12);
  localStorage.setItem(KEY_ROOMS_HISTORY, JSON.stringify(arr));
}

// Firebase boot
let app, auth, db;
let userUid = null;
const boot = {};

let unsubRoomDoc = null;
let unsubPlayers = null;
let unsubMatches = null;
let unsubPicks = null;
let unsubRoomLeague = null;

let currentRoomCode = null;
let currentRoom = null;
let currentRoundNo = 1;
let currentSeasonNo = 1;
let announcementShowing = false;
let announcementChecking = false;

let matchesCache = [];
let picksCache = {};
let picksDocByUid = {};
let picksNickByUid = {};
let picksPlayerNoByUid = {};
let picksUpdatedAtByUid = {};
let submittedByUid = {};
let lastPlayers = [];
let deletePlayerMode = false;


// ===== BUILD 3087: numer gracza jest główną tożsamością w pokoju =====
function normalizePlayerNoValue(value){
  return String(value || "").trim().toUpperCase();
}
function isUsefulPlayerNick(value){
  const nick = String(value || "").trim();
  if(!nick || nick === "—") return false;
  // Nie pokazuj technicznych identyfikatorów Firebase jako nicku.
  if(/^[A-Za-z0-9_-]{18,}$/.test(nick)) return false;
  return true;
}
// BUILD 3099: naprawa historycznego powiązania numeru gracza z rankingami.
// Numer gracza jest kluczem tożsamości, a nick służy wyłącznie do wyświetlania.
const KNOWN_PLAYER_NUMBER_REPAIRS = Object.freeze({
  semusiu: "N279809",
  semusio: "N279809"
});
function normalizePlayerNickKey(value){
  return String(value || "")
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]/g, "");
}
function knownPlayerNoFromNick(nick){
  return normalizePlayerNoValue(KNOWN_PLAYER_NUMBER_REPAIRS[normalizePlayerNickKey(nick)] || "");
}
function buildPlayerNumberLookup(players = lastPlayers){
  const uidToPlayerNo = new Map();
  const nickNoSets = new Map();
  const playerByNo = new Map();

  (players || []).forEach(raw=>{
    const uid = String(raw?.uid || raw?.id || raw?.playerUid || raw?.playerId || "");
    const playerNo = normalizePlayerNoValue(raw?.playerNo || raw?.playerNumber || raw?.nrGracza || raw?.number);
    const nick = String(raw?.nick || "").trim();
    if(uid && playerNo) uidToPlayerNo.set(uid, playerNo);
    if(playerNo){
      const current = playerByNo.get(playerNo);
      if(!current || (!isUsefulPlayerNick(current?.nick) && isUsefulPlayerNick(nick))){
        playerByNo.set(playerNo, {...raw, uid, playerNo, nick});
      }
    }
    const nickKey = normalizePlayerNickKey(nick);
    if(nickKey && playerNo){
      if(!nickNoSets.has(nickKey)) nickNoSets.set(nickKey, new Set());
      nickNoSets.get(nickKey).add(playerNo);
    }
  });

  const nickToPlayerNo = new Map();
  nickNoSets.forEach((set,key)=>{
    if(set.size === 1) nickToPlayerNo.set(key, [...set][0]);
  });
  Object.entries(KNOWN_PLAYER_NUMBER_REPAIRS).forEach(([key,value])=>{
    nickToPlayerNo.set(key, normalizePlayerNoValue(value));
  });

  return {uidToPlayerNo, nickToPlayerNo, playerByNo};
}
function inferPlayerNoForRankingRecord(record, uid, lookup){
  const direct = normalizePlayerNoValue(record?.playerNo || record?.playerNumber || record?.nrGracza || record?.number);
  if(direct) return direct;
  const byUid = normalizePlayerNoValue(lookup?.uidToPlayerNo?.get(String(uid || "")) || "");
  if(byUid) return byUid;
  const nickKey = normalizePlayerNickKey(record?.nick);
  const byNick = normalizePlayerNoValue(lookup?.nickToPlayerNo?.get(nickKey) || "");
  if(byNick) return byNick;
  return knownPlayerNoFromNick(record?.nick);
}
function identityTimeMs(value){
  try{
    if(!value) return 0;
    if(typeof value.toMillis === "function") return value.toMillis();
    if(typeof value.seconds === "number") return value.seconds * 1000 + Math.floor((value.nanoseconds || 0) / 1e6);
    if(typeof value._seconds === "number") return value._seconds * 1000 + Math.floor((value._nanoseconds || 0) / 1e6);
    const n = Number(value);
    return Number.isFinite(n) ? n : 0;
  }catch(e){ return 0; }
}
function getRoomPlayerIdentities(players = lastPlayers){
  const groups = new Map();
  const ensureGroup = (pno, uid="")=>{
    const cleanNo = normalizePlayerNoValue(pno);
    const cleanUid = String(uid || "");
    const key = cleanNo ? `PN:${cleanNo}` : `UID:${cleanUid}`;
    if(!groups.has(key)){
      groups.set(key, {
        key,
        playerNo:cleanNo,
        members:[],
        leagueRows:[],
        candidatePickUids:new Set()
      });
    }
    return groups.get(key);
  };

  const leagueByUid = new Map();
  const leagueByPlayerNo = new Map();
  (roomLeagueRows || []).forEach(row=>{
    const uid = String(row?.uid || "");
    const pno = normalizePlayerNoValue(row?.playerNo);
    const rowUids = [...new Set([uid, ...((row?.memberUids || []).map(String))].filter(Boolean))];
    rowUids.forEach(rowUid=>leagueByUid.set(rowUid, row));
    if(pno && !leagueByPlayerNo.has(pno)) leagueByPlayerNo.set(pno, row);
    if(pno){
      const group = ensureGroup(pno, uid || rowUids[0] || "");
      group.leagueRows.push(row);
      rowUids.forEach(rowUid=>group.candidatePickUids.add(rowUid));
    }
  });

  (players || []).forEach((raw, idx)=>{
    const uid = String(raw?.uid || raw?.id || raw?.playerUid || raw?.playerId || "");
    const pno = normalizePlayerNoValue(raw?.playerNo || raw?.playerNumber || raw?.nrGracza || raw?.number);
    const group = ensureGroup(pno, uid || `row-${idx}`);
    group.members.push({...raw, uid:uid || raw?.id || ""});
    if(uid) group.candidatePickUids.add(uid);
  });

  // Dokumenty typów mogą pozostać nawet wtedy, gdy starszy wpis gracza został usunięty.
  // Dzięki playerNo nadal pokażemy gracza na liście i połączymy jego punkty/status.
  Object.keys(picksDocByUid || {}).forEach(uid=>{
    const pickNo = normalizePlayerNoValue(picksPlayerNoByUid?.[uid]);
    const player = (players || []).find(p=>String(p?.uid || p?.id || "") === String(uid));
    const league = leagueByUid.get(String(uid));
    const pno = pickNo || normalizePlayerNoValue(player?.playerNo || league?.playerNo);
    const group = ensureGroup(pno, uid);
    group.candidatePickUids.add(String(uid));
  });

  const result = [];
  groups.forEach(group=>{
    const members = group.members || [];
    const leagueRows = group.leagueRows || [];
    const pno = normalizePlayerNoValue(group.playerNo);
    const memberUids = [...new Set(members.map(x=>String(x?.uid || x?.id || "")).filter(Boolean))];
    const candidatePickUids = [...new Set([...(group.candidatePickUids || []), ...memberUids])];

    const sortedMembers = [...members].sort((a,b)=>{
      const score = x =>
        (String(x?.uid || x?.id || "") === String(currentRoom?.adminUid || "") ? 10000 : 0) +
        (String(x?.uid || x?.id || "") === String(userUid || "") ? 9000 : 0) +
        (isUsefulPlayerNick(x?.nick) ? 1000 : 0) +
        (String(x?.avatar || "").trim() ? 100 : 0) +
        identityTimeMs(x?.lastActiveAt) / 1e13;
      return score(b) - score(a);
    });
    const base = sortedMembers[0] || leagueRows[0] || {};

    const pickUid = [...candidatePickUids].sort((a,b)=>{
      const completeA = isCompletePicksObject(picksDocByUid?.[a]) ? 1 : 0;
      const completeB = isCompletePicksObject(picksDocByUid?.[b]) ? 1 : 0;
      if(completeB !== completeA) return completeB - completeA;
      const timeA = Number(picksUpdatedAtByUid?.[a] || 0);
      const timeB = Number(picksUpdatedAtByUid?.[b] || 0);
      if(timeB !== timeA) return timeB - timeA;
      if(String(a) === String(userUid)) return -1;
      if(String(b) === String(userUid)) return 1;
      return String(a).localeCompare(String(b));
    })[0] || "";

    const currentPno = normalizePlayerNoValue(getPlayerNo() || getProfile()?.playerNo);
    const nickCandidates = [
      ...(pno && pno === currentPno ? [getNick()] : []),
      ...sortedMembers.map(x=>x?.nick),
      ...candidatePickUids.map(uid=>picksNickByUid?.[uid]),
      ...leagueRows.map(x=>x?.nick),
      leagueByPlayerNo.get(pno)?.nick,
      ...candidatePickUids.map(uid=>leagueByUid.get(uid)?.nick)
    ];
    const nick = String(nickCandidates.find(isUsefulPlayerNick) || (getLang()==="en" ? "Player" : "Gracz"));

    const activeMember = [...members].sort((a,b)=>identityTimeMs(b?.lastActiveAt)-identityTimeMs(a?.lastActiveAt))[0] || base;
    const admin = members.some(x=>String(x?.uid || x?.id || "") === String(currentRoom?.adminUid || "") || x?.admin === true)
      || leagueRows.some(x=>String(x?.uid || "") === String(currentRoom?.adminUid || ""));
    const canonicalUid = String(
      members.find(x=>String(x?.uid || x?.id || "") === String(currentRoom?.adminUid || ""))?.uid ||
      members.find(x=>String(x?.uid || x?.id || "") === String(userUid || ""))?.uid ||
      base?.uid || base?.id || pickUid || ""
    );

    result.push({
      ...base,
      uid:canonicalUid,
      id:canonicalUid,
      playerNo:pno,
      nick,
      admin,
      members,
      leagueRows,
      memberUids,
      candidatePickUids,
      pickUid,
      lastActiveAt:activeMember?.lastActiveAt || base?.lastActiveAt || null,
      avatar:sortedMembers.find(x=>String(x?.avatar || "").trim())?.avatar || base?.avatar || "",
      country:sortedMembers.find(x=>String(x?.country || "").trim())?.country || base?.country || "",
      favClub:sortedMembers.find(x=>String(x?.favClub || "").trim())?.favClub || base?.favClub || ""
    });
  });

  return result;
}
function identitySubmitted(identity){
  if(!identity) return false;
  const key = identity.playerNo ? `PN:${identity.playerNo}` : "";
  return !!((key && submittedByUid[key]) || submittedByUid[identity.pickUid] || submittedByUid[identity.uid]);
}
function identityPoints(identity){
  if(!identity) return 0;
  const key = identity.playerNo ? `PN:${identity.playerNo}` : "";
  if(key && Number.isFinite(Number(pointsByUid[key]))) return Number(pointsByUid[key]);
  if(identity.pickUid && Number.isFinite(Number(pointsByUid[identity.pickUid]))) return Number(pointsByUid[identity.pickUid]);
  return Number(pointsByUid[identity.uid] || 0);
}
function currentPlayerIdentity(){
  const identities = getRoomPlayerIdentities(lastPlayers);
  const pno = normalizePlayerNoValue(getPlayerNo?.() || getProfile?.()?.playerNo);
  return identities.find(x=>pno && x.playerNo === pno)
    || identities.find(x=>x.memberUids?.includes(String(userUid)) || x.pickUid === String(userUid))
    || null;
}
let _identityRepairTimer = null;
let _identityRepairRunning = false;
function scheduleRoomIdentityRepair(){
  // BUILD 3087: wyłączono automatyczne usuwanie duplikatów UID.
  // Lista i punktacja są scalane wyłącznie do odczytu według numeru gracza,
  // dzięki czemu żaden klient nie może przypadkowo usunąć wpisów innych graczy.
}
async function repairRoomPlayerIdentities(){
  return;
}


// ===== 6008: COUNTDOWN DO KOŃCA TYPOWANIA =====
// Koniec typowania = 1 minuta przed pierwszym (najwcześniejszym) meczem w kolejce.
let typingDeadlineMs = null; // timestamp ms
let typingClosed = false;

function parseKickoffMs(m){
  const raw = m?.kickoff ?? m?.kickoffAt ?? m?.dateTime ?? m?.datetime ?? m?.date ?? null;
  if(!raw) return null;
  if(raw instanceof Date) return raw.getTime();
  if(typeof raw === "number" && Number.isFinite(raw)) return raw;
  if(typeof raw === "string"){
    const ms = Date.parse(raw);
    if(!Number.isNaN(ms)) return ms;
  }
  return null;
}

function recomputeTypingDeadline(){
  if(!matchesCache || !matchesCache.length){
    typingDeadlineMs = null;
    typingClosed = false;
    return;
  }

  // If room has explicit typing deadline (manual), use it
  try{
    const rawDL = currentRoom?.typingDeadlineMs ?? currentRoom?.typingDeadline ?? null;
    let dlMs = null;
    if(typeof rawDL === "number" && isFinite(rawDL)) dlMs = rawDL;
    else if(typeof rawDL === "string"){
      const p = Date.parse(rawDL);
      if(isFinite(p)) dlMs = p;
    }else if(rawDL && typeof rawDL === "object"){
      // Firestore Timestamp {seconds, nanoseconds}
      if(typeof rawDL.seconds === "number") dlMs = rawDL.seconds*1000;
      else if(typeof rawDL._seconds === "number") dlMs = rawDL._seconds*1000;
    }
    if(dlMs != null){
      typingDeadlineMs = dlMs;
      typingClosed = Date.now() >= typingDeadlineMs;
      return;
    }
  }catch(e){}
  let minKick = null;
  for(const m of matchesCache){
    const ms = parseKickoffMs(m);
    if(ms==null) continue;
    if(minKick==null || ms < minKick) minKick = ms;
  }
  if(minKick==null){
    typingDeadlineMs = null;
    typingClosed = false;
    return;
  }
  typingDeadlineMs = minKick - 60_000; // 1 minuta przed
  typingClosed = Date.now() >= typingDeadlineMs;
}

function updateTypingDeadlineUI(){
  const bar = el("typingCountdownBar");
  const bottomValue = el("typingCountdownValue");
  const bottomLabel = el("typingCountdownLabel");
  const settledBox = el("typingSettledPoints");
  const en = getLang()==="en";

  if(bottomLabel){
    bottomLabel.textContent = en ? "Time left for typing:" : "Do końca typowania pozostało:";
  }

  const settledPtsSum = matchesCache.reduce((acc, mm)=>{
    const pp = picksCache[mm.id] || {};
    const one = scoreOneMatch(pp.h, pp.a, mm.resultH, mm.resultA);
    return acc + (Number.isInteger(one) ? one : 0);
  }, 0);
  if(settledBox){
    settledBox.textContent = en ? `Settled pts: ${settledPtsSum}` : `Suma pkt: ${settledPtsSum}`;
  }

  if(typingDeadlineMs == null || !matchesCache.length){
    if(bar) bar.style.display = "none";
    return;
  }

  const left = typingDeadlineMs - Date.now();
  if(left <= 0) typingClosed = true;

  if(bar){
    bar.style.display = "flex";
    bar.classList.toggle("typingClosed", typingClosed);
    bar.title = en
      ? `Typing deadline: ${new Date(typingDeadlineMs).toLocaleString("en-GB")}`
      : `Koniec typowania: ${new Date(typingDeadlineMs).toLocaleString("pl-PL")}`;
  }
  if(bottomValue){
    bottomValue.textContent = typingClosed ? "00:00:00" : formatCountdown(left);
  }
}

function formatCountdown(msLeft){
  const s = Math.max(0, Math.floor(msLeft/1000));
  const days = Math.floor(s/86400);
  const hours = Math.floor((s%86400)/3600);
  const mins = Math.floor((s%3600)/60);
  const secs = s%60;
  const pad = (n)=>String(n).padStart(2,"0");
  if(days>0) return `${days}d ${pad(hours)}:${pad(mins)}:${pad(secs)}`;
  return `${pad(hours)}:${pad(mins)}:${pad(secs)}`;
}


let pointsByUid = {};
let myPoints = null;
let roomLeagueRows = [];
let roomPlacementCounts = new Map();
let roomPlacementLoadSeq = 0;

function roomRef(code){ return boot.doc(db, "rooms", code); }
function playersCol(code){ return boot.collection(db, "rooms", code, "players"); }
function matchesCol(code){ return boot.collection(db, "rooms", code, "matches"); }
function picksCol(code){ return boot.collection(db, "rooms", code, "picks"); }
function roundsCol(code){ return boot.collection(db, "rooms", code, "rounds"); }
function leagueCol(code){ return boot.collection(db, "rooms", code, "league"); }
function eventsCol(code){ return boot.collection(db, "rooms", code, "events"); }

function roundDocRef(code, roundNo, seasonNo=null){
  if(seasonNo==null) return boot.doc(db, "rooms", code, "rounds", `round_${roundNo}`);
  return boot.doc(db, "rooms", code, "rounds", `season_${seasonNo}_round_${roundNo}`);
}
function leagueDocRef(code, uid){
  return boot.doc(db, "rooms", code, "league", uid);
}

function getSeasonRoundLabel(roundNo=currentRoundNo, seasonNo=currentSeasonNo){
  const seasonTxt = (getLang()==="en") ? `Season ${seasonNo}` : `Sezon ${seasonNo}`;
  return `${roundNo} • ${seasonTxt}`;
}
function refreshRoomSeasonLabels(){
  if(el("roundLabel")) el("roundLabel").textContent = getSeasonRoundLabel();
}
function getEventSeenKey(code, eventId, playerNo){
  return `${KEY_SEEN_EVENT_PREFIX}_${String(code||"").toUpperCase()}_${String(playerNo||"").toUpperCase()}_${String(eventId||"")}`;
}
function hasSeenEvent(code, eventId, playerNo){
  try{ return localStorage.getItem(getEventSeenKey(code,eventId,playerNo)) === "1"; }catch(e){ return false; }
}
function markEventSeen(code, eventId, playerNo){
  try{ localStorage.setItem(getEventSeenKey(code,eventId,playerNo), "1"); }catch(e){}
}
function buildAnnouncementPlayerCard(entry, big=false){
  const card = document.createElement("div");
  card.style.display = "flex";
  card.style.flexDirection = "column";
  card.style.alignItems = "center";
  card.style.justifyContent = "flex-start";
  card.style.gap = "8px";
  const avatar = document.createElement("div");
  avatar.style.width = big ? "94px" : "72px";
  avatar.style.height = big ? "94px" : "72px";
  avatar.style.borderRadius = "18px";
  avatar.style.background = "rgba(255,255,255,.08)";
  avatar.style.border = "1px solid rgba(255,255,255,.18)";
  avatar.style.display = "flex";
  avatar.style.alignItems = "center";
  avatar.style.justifyContent = "center";
  avatar.style.overflow = "hidden";
  const av = __normalizeAvatarValue(String(entry?.avatar||"").trim());
  if(av){
    const img = document.createElement("img");
    img.src = __avatarSrc(av);
    img.alt = "avatar";
    img.style.width = "100%";
    img.style.height = "100%";
    img.style.objectFit = "contain";
    img.onerror = () => {
      avatar.innerHTML = "";
      avatar.textContent = "🙂";
      avatar.style.fontSize = big ? "44px" : "34px";
    };
    avatar.appendChild(img);
  }else{
    avatar.textContent = "🙂";
    avatar.style.fontSize = big ? "44px" : "34px";
  }
  const nick = document.createElement("div");
  nick.textContent = String(entry?.nick||"—");
  nick.style.fontWeight = "1000";
  nick.style.textAlign = "center";
  nick.style.maxWidth = big ? "170px" : "140px";
  nick.style.whiteSpace = "nowrap";
  nick.style.overflow = "hidden";
  nick.style.textOverflow = "ellipsis";
  const pts = document.createElement("div");
  pts.textContent = (getLang()==="en") ? `${entry?.points ?? 0} pts` : `${entry?.points ?? 0} pkt`;
  pts.style.opacity = ".9";
  pts.style.fontWeight = "900";
  pts.style.fontSize = big ? "18px" : "15px";
  card.appendChild(avatar);
  card.appendChild(nick);
  card.appendChild(pts);
  return card;
}
function ensureAnnouncementOverlay(){
  let ov = document.getElementById("announcementOverlay");
  if(ov) return ov;
  ov = document.createElement("div");
  ov.id = "announcementOverlay";
  ov.style.position = "fixed";
  ov.style.inset = "0";
  ov.style.zIndex = "999999";
  ov.style.display = "none";
  ov.style.alignItems = "center";
  ov.style.justifyContent = "center";
  ov.style.background = "rgba(0,0,0,.68)";
  ov.style.backdropFilter = "blur(8px)";
  ov.style.webkitBackdropFilter = "blur(8px)";
  document.body.appendChild(ov);
  return ov;
}
function showRoundWinnersAnnouncement(ev){
  return new Promise(resolve=>{
    const ov = ensureAnnouncementOverlay();
    ov.innerHTML = "";
    ov.classList.add("roundWinnerOverlay");
    ov.style.display = "flex";

    const winner = Array.isArray(ev?.winners) && ev.winners.length ? ev.winners[0] : null;
    if(!winner){
      ov.style.display = "none";
      ov.classList.remove("roundWinnerOverlay");
      resolve();
      return;
    }

    const card = document.createElement("div");
    card.className = "roundWinnerCard";

    const heading = document.createElement("div");
    heading.className = "roundWinnerHeading";
    heading.innerHTML = `<span class="roundWinnerLaurel" aria-hidden="true">❧</span><span>${getLang()==="en" ? `ROUND ${ev.roundNo} WINNER` : `ZWYCIĘZCA KOLEJKI ${ev.roundNo}`}</span><span class="roundWinnerLaurel mirror" aria-hidden="true">❧</span>`;

    const trophy = document.createElement("div");
    trophy.className = "roundWinnerTrophy";
    trophy.innerHTML = `<img src="ui/medale/puchar_1.png" alt="${getLang()==="en" ? "Winner trophy" : "Puchar zwycięzcy"}">`;

    const avatar = document.createElement("div");
    avatar.className = "roundWinnerAvatar";
    const av = __normalizeAvatarValue(String(winner?.avatar||"").trim());
    if(av){
      const img = document.createElement("img");
      img.src = __avatarSrc(av);
      img.alt = String(winner?.nick||"avatar");
      img.onerror = ()=>{ avatar.innerHTML = '<span aria-hidden="true">🙂</span>'; };
      avatar.appendChild(img);
    }else{
      avatar.innerHTML = '<span aria-hidden="true">🙂</span>';
    }

    const nick = document.createElement("div");
    nick.className = "roundWinnerNick";
    nick.textContent = String(winner?.nick||"—");

    const points = document.createElement("div");
    points.className = "roundWinnerPoints";
    const pts = Number(winner?.points||0);
    points.textContent = getLang()==="en" ? `${pts} POINTS` : `${pts} PUNKTÓW`;

    const details = document.createElement("div");
    details.className = "roundWinnerDetails";
    const exact = Number(winner?.exactCount||0);
    const outcomes = Number(winner?.outcomeCount||0);
    if(exact || outcomes){
      details.textContent = getLang()==="en"
        ? `${exact} exact scores  •  ${outcomes} correct outcomes`
        : `${exact} dokładne wyniki  •  ${outcomes} rozstrzygnięć`;
    }else{
      details.textContent = getLang()==="en" ? `Season ${ev.seasonNo}` : `Sezon ${ev.seasonNo}`;
    }

    const footer = document.createElement("div");
    footer.className = "roundWinnerFooter";
    footer.textContent = getLang()==="en"
      ? "Congratulations! The best result of this round."
      : "Gratulacje! Najlepszy wynik tej kolejki.";

    card.append(heading, trophy, avatar, nick, points, details, footer);
    ov.appendChild(card);

    const close = ()=>{
      card.classList.add("isClosing");
      setTimeout(()=>{
        ov.style.display = "none";
        ov.classList.remove("roundWinnerOverlay");
        ov.innerHTML = "";
        resolve();
      }, 220);
    };
    setTimeout(close, 3000);
  });
}
function normalizeSeasonPodiumPlaces(ev){
  const normalized = [];
  if(Array.isArray(ev?.podiumPlaces) && ev.podiumPlaces.length){
    ev.podiumPlaces.forEach(group=>{
      const place = Number(group?.place || 0);
      const players = Array.isArray(group?.players) ? group.players.filter(Boolean) : [];
      if(place >= 1 && place <= 3 && players.length) normalized.push({ place, players });
    });
  }else if(Array.isArray(ev?.podium)){
    ev.podium.slice(0,3).forEach((player, idx)=>{
      if(player) normalized.push({ place:idx+1, players:[player] });
    });
  }
  normalized.sort((a,b)=>a.place-b.place);
  return normalized;
}

function seasonPodiumInitials(nick){
  const parts = String(nick||"?").trim().split(/\s+/).filter(Boolean);
  return (parts.slice(0,2).map(x=>x[0]||"").join("") || "?").toUpperCase();
}

function buildSeasonPodiumAvatar(player, place, compact=false){
  const avatar = document.createElement("div");
  avatar.className = `seasonPodiumAvatar place${place}${compact ? " compact" : ""}`;
  const av = __normalizeAvatarValue(String(player?.avatar||"").trim());
  if(av){
    const img = document.createElement("img");
    img.src = __avatarSrc(av);
    img.alt = String(player?.nick||"avatar");
    img.onerror = ()=>{ avatar.innerHTML = `<span>${escapeHtml(seasonPodiumInitials(player?.nick))}</span>`; };
    avatar.appendChild(img);
  }else{
    avatar.innerHTML = `<span>${escapeHtml(seasonPodiumInitials(player?.nick))}</span>`;
  }
  return avatar;
}

function buildSeasonPodiumPlace(group){
  const place = Number(group?.place||0);
  const players = Array.isArray(group?.players) ? group.players : [];
  const col = document.createElement("div");
  col.className = `seasonPodiumPlace seasonPodiumPlace${place}`;

  const medal = document.createElement("div");
  medal.className = `seasonPodiumMedal medal${place}`;
  medal.textContent = String(place);

  const avatars = document.createElement("div");
  avatars.className = `seasonPodiumAvatars count${Math.min(players.length,3)}`;
  players.slice(0,3).forEach(player=>avatars.appendChild(buildSeasonPodiumAvatar(player, place, players.length>1)));

  const podium = document.createElement("div");
  podium.className = `seasonPodiumBlock place${place}`;
  const names = document.createElement("div");
  names.className = "seasonPodiumNames";
  if(!players.length){
    names.innerHTML = '<div class="seasonPodiumEmpty">—</div>';
  }else{
    players.slice(0,3).forEach(player=>{
      const row = document.createElement("div");
      row.className = "seasonPodiumNameRow";
      const name = document.createElement("strong");
      name.textContent = String(player?.nick||"—");
      const pts = document.createElement("span");
      const points = Number(player?.points||0);
      pts.textContent = getLang()==="en" ? `${points} pts` : `${points} pkt`;
      row.append(name, pts);
      names.appendChild(row);
    });
  }
  podium.appendChild(names);
  col.append(medal, avatars, podium);
  return col;
}

function loadCanvasImage(src){
  return new Promise(resolve=>{
    if(!src){ resolve(null); return; }
    const img = new Image();
    img.crossOrigin = "anonymous";
    let settled = false;
    const finish = value=>{ if(settled) return; settled=true; clearTimeout(timer); resolve(value); };
    const timer = setTimeout(()=>finish(null), 3500);
    img.onload = ()=>finish(img);
    img.onerror = ()=>finish(null);
    img.src = src;
  });
}

function canvasRoundRect(ctx,x,y,w,h,r){
  const rr = Math.min(r,w/2,h/2);
  ctx.beginPath();
  ctx.moveTo(x+rr,y);
  ctx.arcTo(x+w,y,x+w,y+h,rr);
  ctx.arcTo(x+w,y+h,x,y+h,rr);
  ctx.arcTo(x,y+h,x,y,rr);
  ctx.arcTo(x,y,x+w,y,rr);
  ctx.closePath();
}

function canvasFitText(ctx,text,maxWidth,startSize,minSize=18){
  let size=startSize;
  while(size>minSize){
    ctx.font=`900 ${size}px Arial, sans-serif`;
    if(ctx.measureText(text).width<=maxWidth) return size;
    size-=2;
  }
  return minSize;
}

async function drawSeasonPdfAvatar(ctx, player, cx, cy, radius, place){
  const colors = place===1 ? ["#ffe07b","#9c6700"] : place===2 ? ["#eaf2ff","#77859b"] : ["#efb07d","#88451d"];
  ctx.save();
  ctx.shadowColor="rgba(0,0,0,.45)";
  ctx.shadowBlur=18;
  ctx.beginPath();
  ctx.arc(cx,cy,radius+7,0,Math.PI*2);
  ctx.fillStyle=colors[0];
  ctx.fill();
  ctx.shadowBlur=0;
  ctx.beginPath();
  ctx.arc(cx,cy,radius,0,Math.PI*2);
  ctx.clip();
  const av = __normalizeAvatarValue(String(player?.avatar||"").trim());
  const img = av ? await loadCanvasImage(__avatarSrc(av)) : null;
  if(img){
    const scale=Math.max((radius*2)/img.width,(radius*2)/img.height);
    const w=img.width*scale,h=img.height*scale;
    ctx.drawImage(img,cx-w/2,cy-h/2,w,h);
  }else{
    const grad=ctx.createLinearGradient(cx-radius,cy-radius,cx+radius,cy+radius);
    grad.addColorStop(0,"#173b68");
    grad.addColorStop(1,"#081b3e");
    ctx.fillStyle=grad;
    ctx.fillRect(cx-radius,cy-radius,radius*2,radius*2);
    ctx.fillStyle="#ffffff";
    ctx.font=`900 ${Math.round(radius*.72)}px Arial, sans-serif`;
    ctx.textAlign="center";
    ctx.textBaseline="middle";
    ctx.fillText(seasonPodiumInitials(player?.nick),cx,cy+2);
  }
  ctx.restore();
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx,cy,radius+3,0,Math.PI*2);
  ctx.strokeStyle=colors[1];
  ctx.lineWidth=5;
  ctx.stroke();
  ctx.restore();
}

async function buildSeasonPodiumCanvas(ev){
  const canvas=document.createElement("canvas");
  canvas.width=1600;
  canvas.height=900;
  const ctx=canvas.getContext("2d");
  const lang=getLang();
  const groups=normalizeSeasonPodiumPlaces(ev);
  const byPlace=new Map(groups.map(g=>[g.place,g]));

  const bg=ctx.createLinearGradient(0,0,1600,900);
  bg.addColorStop(0,"#06142f");
  bg.addColorStop(.55,"#0a2b61");
  bg.addColorStop(1,"#071128");
  ctx.fillStyle=bg;
  ctx.fillRect(0,0,1600,900);
  const glow=ctx.createRadialGradient(800,340,20,800,340,560);
  glow.addColorStop(0,"rgba(40,117,255,.25)");
  glow.addColorStop(1,"rgba(0,0,0,0)");
  ctx.fillStyle=glow;
  ctx.fillRect(0,0,1600,900);

  const confettiColors=["#f4c64d","#2f8fff","#ffffff","#d79637"];
  for(let i=0;i<54;i++){
    const x=(i*197)%1540+30;
    const y=(i*89)%420+30;
    ctx.save();
    ctx.translate(x,y);
    ctx.rotate((i%8)*.35);
    ctx.fillStyle=confettiColors[i%confettiColors.length];
    ctx.globalAlpha=.4+(i%5)*.12;
    ctx.fillRect(-4,-8,8,16);
    ctx.restore();
  }

  ctx.textAlign="center";
  ctx.textBaseline="middle";
  ctx.shadowColor="rgba(0,0,0,.55)";
  ctx.shadowBlur=12;
  ctx.fillStyle="#ffffff";
  ctx.font="900 76px Arial, sans-serif";
  ctx.fillText(lang==="en" ? "SEASON COMPLETE" : "KONIEC SEZONU",800,90);
  ctx.shadowBlur=0;
  ctx.fillStyle="#e9f2ff";
  ctx.font="500 34px Arial, sans-serif";
  ctx.fillText(lang==="en" ? `Season ${ev?.seasonNo||1} completed after 20 rounds` : `Sezon ${ev?.seasonNo||1} zakończony po 20 kolejkach`,800,150);

  const positions={
    1:{x:800,avatarY:330,r:106,blockY:485,blockW:430,blockH:255,top:"#ffc93c",bottom:"#9f6100"},
    2:{x:420,avatarY:390,r:82,blockY:545,blockW:360,blockH:195,top:"#e7edf7",bottom:"#7d8a9c"},
    3:{x:1180,avatarY:410,r:78,blockY:575,blockW:360,blockH:165,top:"#e59857",bottom:"#85431d"}
  };

  for(const place of [2,1,3]){
    const cfg=positions[place];
    const group=byPlace.get(place);
    const players=group?.players||[];
    const count=Math.max(1,Math.min(players.length,3));
    const avatarRadius=players.length>1 ? Math.round(cfg.r*.68) : cfg.r;
    const spacing=players.length>1 ? avatarRadius*1.55 : 0;
    if(players.length){
      for(let i=0;i<Math.min(players.length,3);i++){
        const offset=(i-(count-1)/2)*spacing;
        await drawSeasonPdfAvatar(ctx,players[i],cfg.x+offset,cfg.avatarY,avatarRadius,place);
      }
    }

    const badgeX=cfg.x-(players.length>1 ? spacing*.72 : cfg.r*.82);
    const badgeY=cfg.avatarY-cfg.r*.75;
    ctx.save();
    ctx.beginPath();
    ctx.arc(badgeX,badgeY,40,0,Math.PI*2);
    const mg=ctx.createLinearGradient(badgeX,badgeY-40,badgeX,badgeY+40);
    mg.addColorStop(0,cfg.top);
    mg.addColorStop(1,cfg.bottom);
    ctx.fillStyle=mg;
    ctx.shadowColor="rgba(0,0,0,.45)";
    ctx.shadowBlur=15;
    ctx.fill();
    ctx.shadowBlur=0;
    ctx.strokeStyle="#fff1b4";
    ctx.lineWidth=4;
    ctx.stroke();
    ctx.fillStyle="#fff";
    ctx.font="900 40px Arial, sans-serif";
    ctx.fillText(String(place),badgeX,badgeY+2);
    ctx.restore();

    ctx.save();
    const x=cfg.x-cfg.blockW/2;
    const y=cfg.blockY;
    canvasRoundRect(ctx,x,y,cfg.blockW,cfg.blockH,24);
    const pg=ctx.createLinearGradient(x,y,x,y+cfg.blockH);
    pg.addColorStop(0,cfg.top);
    pg.addColorStop(.12,"#152544");
    pg.addColorStop(1,"#07142f");
    ctx.fillStyle=pg;
    ctx.shadowColor="rgba(0,0,0,.55)";
    ctx.shadowBlur=22;
    ctx.fill();
    ctx.shadowBlur=0;
    ctx.strokeStyle=cfg.top;
    ctx.lineWidth=4;
    ctx.stroke();
    if(!players.length){
      ctx.fillStyle="rgba(255,255,255,.45)";
      ctx.font="900 42px Arial, sans-serif";
      ctx.fillText("—",cfg.x,y+cfg.blockH/2);
    }else{
      let lineY=y+48;
      players.slice(0,3).forEach(p=>{
        const name=String(p?.nick||"—");
        const size=canvasFitText(ctx,name,cfg.blockW-45,place===1?38:31,20);
        ctx.font=`900 ${size}px Arial, sans-serif`;
        ctx.fillStyle="#fff";
        ctx.fillText(name,cfg.x,lineY);
        ctx.font=`900 ${place===1?31:26}px Arial, sans-serif`;
        ctx.fillStyle=cfg.top;
        ctx.fillText(lang==="en" ? `${Number(p?.points||0)} pts` : `${Number(p?.points||0)} pkt`,cfg.x,lineY+38);
        lineY += place===1 ? 78 : 68;
      });
    }
    ctx.restore();
  }

  ctx.fillStyle="#eaf3ff";
  ctx.font="600 29px Arial, sans-serif";
  ctx.fillText(lang==="en" ? "Congratulations to the best tipsters of the season!" : "Gratulacje dla najlepszych typerów sezonu!",800,800);
  ctx.fillStyle="rgba(255,255,255,.68)";
  ctx.font="500 20px Arial, sans-serif";
  const room=String(ev?.roomName||currentRoom?.name||"").trim();
  ctx.fillText(room ? `${room}  •  TYPER v.3.099` : "TYPER v.3.099",800,850);
  return canvas;
}

function canvasJpegToPdfBlob(canvas){
  const dataUrl=canvas.toDataURL("image/jpeg",.94);
  const raw=atob(dataUrl.split(",")[1]);
  const jpg=new Uint8Array(raw.length);
  for(let i=0;i<raw.length;i++) jpg[i]=raw.charCodeAt(i);

  const enc=new TextEncoder();
  const chunks=[];
  const offsets=[0];
  let length=0;
  const pushBytes=(bytes)=>{ chunks.push(bytes); length+=bytes.length; };
  const push=(s)=>pushBytes(enc.encode(s));
  push("%PDF-1.4\n%TYPER\n");

  const obj=(n,body)=>{ offsets[n]=length; push(`${n} 0 obj\n${body}\nendobj\n`); };
  obj(1,"<< /Type /Catalog /Pages 2 0 R >>");
  obj(2,"<< /Type /Pages /Kids [3 0 R] /Count 1 >>");
  const pageW=842;
  const pageH=595;
  const margin=18;
  const scale=Math.min((pageW-margin*2)/canvas.width,(pageH-margin*2)/canvas.height);
  const w=canvas.width*scale;
  const h=canvas.height*scale;
  const x=(pageW-w)/2;
  const y=(pageH-h)/2;
  obj(3,`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageW} ${pageH}] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>`);
  offsets[4]=length;
  push(`4 0 obj\n<< /Type /XObject /Subtype /Image /Width ${canvas.width} /Height ${canvas.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpg.length} >>\nstream\n`);
  pushBytes(jpg);
  push("\nendstream\nendobj\n");
  const content=`q\n${w.toFixed(2)} 0 0 ${h.toFixed(2)} ${x.toFixed(2)} ${y.toFixed(2)} cm\n/Im0 Do\nQ\n`;
  obj(5,`<< /Length ${enc.encode(content).length} >>\nstream\n${content}endstream`);

  const xref=length;
  push("xref\n0 6\n0000000000 65535 f \n");
  for(let i=1;i<=5;i++) push(`${String(offsets[i]).padStart(10,"0")} 00000 n \n`);
  push(`trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`);
  return new Blob(chunks,{type:"application/pdf"});
}

async function downloadSeasonPodiumPdf(ev){
  const canvas=await buildSeasonPodiumCanvas(ev);
  const blob=canvasJpegToPdfBlob(canvas);
  const safeRoom=String(ev?.roomName||currentRoom?.name||"TYPER")
    .replace(/[^a-zA-Z0-9ąćęłńóśźżĄĆĘŁŃÓŚŹŻ_-]+/g,"_")
    .replace(/^_+|_+$/g,"");
  const filename=`${safeRoom||"TYPER"}_sezon_${Number(ev?.seasonNo||1)}_podium.pdf`;
  const url=URL.createObjectURL(blob);
  const a=document.createElement("a");
  a.href=url;
  a.download=filename;
  a.rel="noopener";
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),30000);
}

function showSeasonPodiumAnnouncement(ev){
  return new Promise(resolve=>{
    const ov=ensureAnnouncementOverlay();
    ov.innerHTML="";
    ov.className="seasonPodiumOverlay";
    ov.style.display="flex";

    const card=document.createElement("div");
    card.className="seasonPodiumCard";
    const confetti=document.createElement("div");
    confetti.className="seasonPodiumConfetti";
    for(let i=0;i<28;i++){
      const piece=document.createElement("i");
      piece.style.setProperty("--x",`${(i*37)%100}%`);
      piece.style.setProperty("--d",`${(i%7)*.16}s`);
      piece.style.setProperty("--r",`${(i*43)%180}deg`);
      confetti.appendChild(piece);
    }

    const header=document.createElement("div");
    header.className="seasonPodiumHeader";
    const title=document.createElement("div");
    title.className="seasonPodiumTitle";
    title.textContent=getLang()==="en" ? "SEASON COMPLETE" : "KONIEC SEZONU";
    const subtitle=document.createElement("div");
    subtitle.className="seasonPodiumSubtitle";
    subtitle.innerHTML=getLang()==="en"
      ? `Season <b>${Number(ev?.seasonNo||1)}</b> completed after <strong>20</strong> rounds`
      : `Sezon <b>${Number(ev?.seasonNo||1)}</b> zakończony po <strong>20</strong> kolejkach`;
    header.append(title,subtitle);

    const stage=document.createElement("div");
    stage.className="seasonPodiumStage";
    const groups=normalizeSeasonPodiumPlaces(ev);
    const byPlace=new Map(groups.map(g=>[g.place,g]));
    [2,1,3].forEach(place=>stage.appendChild(buildSeasonPodiumPlace(byPlace.get(place)||{place,players:[]})));

    const congrats=document.createElement("div");
    congrats.className="seasonPodiumCongrats";
    congrats.textContent=getLang()==="en"
      ? "Congratulations to the best tipsters of the season!"
      : "Gratulacje dla najlepszych typerów sezonu!";

    const timer=document.createElement("div");
    timer.className="seasonPodiumTimer";
    timer.innerHTML='<span></span>';

    const pdfPrompt=document.createElement("div");
    pdfPrompt.className="seasonPdfPrompt";
    const question=document.createElement("div");
    question.className="seasonPdfQuestion";
    question.textContent=getLang()==="en"
      ? "Save the final winners screen as a PDF?"
      : "Czy zapisać końcowy ekran zwycięzców w PDF?";
    const actions=document.createElement("div");
    actions.className="seasonPdfActions";
    const yes=document.createElement("button");
    yes.type="button";
    yes.className="seasonPdfBtn seasonPdfYes";
    yes.innerHTML=`<span class="seasonPdfIcon">⇩</span><span>${getLang()==="en" ? "SAVE PDF" : "ZAPISZ PDF"}</span>`;
    const no=document.createElement("button");
    no.type="button";
    no.className="seasonPdfBtn seasonPdfNo";
    no.innerHTML=`<span class="seasonPdfIcon">×</span><span>${getLang()==="en" ? "NOT NOW" : "NIE TERAZ"}</span>`;
    actions.append(yes,no);
    pdfPrompt.append(question,actions);

    card.append(confetti,header,stage,congrats,timer,pdfPrompt);
    ov.appendChild(card);

    let finished=false;
    const close=()=>{
      if(finished) return;
      finished=true;
      card.classList.add("isClosing");
      setTimeout(()=>{
        ov.style.display="none";
        ov.className="";
        ov.innerHTML="";
        resolve();
      },260);
    };
    no.onclick=close;
    yes.onclick=async()=>{
      yes.disabled=true;
      no.disabled=true;
      const label=yes.querySelector("span:last-child");
      if(label) label.textContent=getLang()==="en" ? "CREATING…" : "TWORZENIE…";
      try{
        await downloadSeasonPodiumPdf(ev);
        showToast(getLang()==="en" ? "PDF saved" : "PDF został przygotowany");
      }catch(err){
        console.error("Season podium PDF failed",err);
        showToast(getLang()==="en" ? "Could not create PDF" : "Nie udało się utworzyć PDF");
      }
      close();
    };

    setTimeout(()=>{
      timer.classList.add("done");
      pdfPrompt.classList.add("show");
      pdfPrompt.scrollIntoView({block:"nearest",behavior:"smooth"});
    },7000);
  });
}

async function maybeShowPendingEvents(){
  if(!currentRoomCode || announcementShowing || announcementChecking) return;
  const playerNo = getPlayerNo();
  if(!playerNo) return;
  announcementChecking = true;
  try{
    const q = boot.query(eventsCol(currentRoomCode), boot.orderBy("eventOrder","asc"));
    const qs = await boot.getDocs(q);
    const pending = [];
    qs.forEach(doc=>{
      const data = doc.data() || {};
      if(!hasSeenEvent(currentRoomCode, doc.id, playerNo)) pending.push({ id: doc.id, ...data });
    });
    if(!pending.length) return;
    announcementShowing = true;
    for(const ev of pending){
      if(ev.type === "season_podium") await showSeasonPodiumAnnouncement(ev);
      else await showRoundWinnersAnnouncement(ev);
      markEventSeen(currentRoomCode, ev.id, playerNo);
    }
    announcementShowing = false;
  }catch(e){
    console.warn("maybeShowPendingEvents failed", e);
  }finally{
    announcementChecking = false;
  }
}

function isCompletePicksObject(picksObj){
  if(!matchesCache.length) return false;
  if(!picksObj || typeof picksObj !== "object") return false;
  for(const m of matchesCache){
    const p = picksObj[m.id];
    if(!p) return false;
    if(!Number.isInteger(p.h) || !Number.isInteger(p.a)) return false;
  }
  return true;
}
function recomputeSubmittedMap(){
  submittedByUid = {};
  for(const [uid, picksObj] of Object.entries(picksDocByUid)){
    submittedByUid[uid] = isCompletePicksObject(picksObj);
  }
  for(const identity of getRoomPlayerIdentities(lastPlayers)){
    const complete = isCompletePicksObject(picksDocByUid?.[identity.pickUid]);
    identity.memberUids.forEach(uid=>{ submittedByUid[uid] = complete; });
    if(identity.pickUid) submittedByUid[identity.pickUid] = complete;
    if(identity.playerNo) submittedByUid[`PN:${identity.playerNo}`] = complete;
  }
}
function iAmSubmitted(){
  const identity = currentPlayerIdentity();
  return identity ? identitySubmitted(identity) : !!submittedByUid[userUid];
}

// Numer gracza jest tożsamością. Duplikaty UID tego samego numeru liczymy jako jednego gracza.
function allPlayersSubmitted(){
  if(!matchesCache.length) return false;
  const identities = getRoomPlayerIdentities(lastPlayers).filter(x=>x.playerNo && x.members?.length);
  if(!identities.length) return false;
  return identities.every(identity => identitySubmitted(identity));
}
function isMatchResultLocked(m){
  if(!m) return false;
  return m.cancelled === true || m.resultLocked === true || (Number.isInteger(m.resultH) && Number.isInteger(m.resultA));
}
function hasAnySettledResult(){
  return matchesCache.some(m => !m?.cancelled && Number.isInteger(m?.resultH) && Number.isInteger(m?.resultA));
}
function allResultsComplete(){
  if(!matchesCache.length) return false;
  return matchesCache.every(m => isMatchResultLocked(m));
}

// scoring: 3 exact, 1 outcome, 0 else
function outcomeSign(h,a){
  if(h>a) return 1;
  if(h<a) return -1;
  return 0;
}
function scoreOneMatch(pH,pA,rH,rA){
  if(!Number.isInteger(pH) || !Number.isInteger(pA) || !Number.isInteger(rH) || !Number.isInteger(rA)) return null;
  if(pH===rH && pA===rA) return 3;
  if(outcomeSign(pH,pA) === outcomeSign(rH,rA)) return 1;
  return 0;
}
function dotClassFor(pH,pA,rH,rA){
  const pts = scoreOneMatch(pH,pA,rH,rA);
  if(pts === null) return "gray";
  if(pts === 3) return "green";
  if(pts === 1) return "yellow";
  return "red";
}

function buildLiveRoundRanking(){
  const settled = matchesCache.filter(m => !m?.cancelled && Number.isInteger(m?.resultH) && Number.isInteger(m?.resultA));
  if(!settled.length) return [];

  const rows = [];
  for(const identity of getRoomPlayerIdentities(lastPlayers)){
    const uid = identity.pickUid;
    const picksObj = picksDocByUid?.[uid];
    if(!uid || !isCompletePicksObject(picksObj)) continue;
    let points = 0;
    let exactCount = 0;
    let outcomeCount = 0;
    for(const m of settled){
      const p = picksObj[m.id];
      const pts = scoreOneMatch(p?.h, p?.a, m.resultH, m.resultA);
      if(pts === 3) exactCount += 1;
      else if(pts === 1) outcomeCount += 1;
      if(Number.isInteger(pts)) points += pts;
    }
    rows.push({
      uid: identity.uid || uid,
      pickUid: uid,
      playerNo: identity.playerNo,
      nick: String(identity.nick || picksNickByUid?.[uid] || (getLang()==="en" ? "Player" : "Gracz")),
      points,
      exactCount,
      outcomeCount
    });
  }

  rows.sort((a,b)=>{
    if(b.points !== a.points) return b.points - a.points;
    if(b.exactCount !== a.exactCount) return b.exactCount - a.exactCount;
    if(b.outcomeCount !== a.outcomeCount) return b.outcomeCount - a.outcomeCount;
    return a.nick.localeCompare(b.nick, "pl");
  });

  let lastKey = null;
  let place = 0;
  rows.forEach((row,idx)=>{
    const key = `${row.points}|${row.exactCount}|${row.outcomeCount}`;
    if(key !== lastKey) place = idx + 1;
    row.place = place;
    lastKey = key;
  });
  return rows;
}

function renderLiveRoundTop3(){
  const desktopPanel = el("liveRoundTop3");
  const desktopList = el("liveRoundTop3List");
  const desktopTitle = el("liveRoundTop3Title");
  const desktopSub = el("liveRoundTop3Sub");
  const mobilePanel = el("liveRoundTop3Mobile");
  const mobileList = el("liveRoundTop3MobileList");
  const mobileTitle = el("liveRoundTop3MobileTitle");
  const mobileSub = el("liveRoundTop3MobileSub");
  if((!desktopPanel || !desktopList) && (!mobilePanel || !mobileList)) return;

  const en = getLang()==="en";
  const resolvedCount = matchesCache.filter(m => isMatchResultLocked(m)).length;
  const totalCount = matchesCache.length;
  const fullTitle = en ? `ROUND ${currentRoundNo} • TOP 3` : `KOLEJKA ${currentRoundNo} • TOP 3`;
  const fullSub = resolvedCount
    ? (en ? `Settled matches: ${resolvedCount}/${totalCount}` : `Rozliczone mecze: ${resolvedCount}/${totalCount}`)
    : (en ? "Ranking appears after results are saved" : "Ranking pojawi się po zapisaniu wyników");

  if(desktopTitle) desktopTitle.textContent = fullTitle;
  if(desktopSub) desktopSub.textContent = fullSub;
  if(mobileTitle) mobileTitle.textContent = en ? "LIVE TOP 3" : "TOP 3 NA ŻYWO";
  if(mobileSub) mobileSub.textContent = `${resolvedCount}/${totalCount}`;

  const ranking = buildLiveRoundRanking().slice(0, 3);

  function fillList(list, compact=false){
    if(!list) return;
    list.innerHTML = "";
    if(!ranking.length){
      const empty = document.createElement("div");
      empty.className = "liveRankEmpty";
      empty.textContent = compact
        ? (en ? "Waiting for results" : "Czekamy na wyniki")
        : (en ? "No settled results yet" : "Brak zapisanych wyników");
      list.appendChild(empty);
      return;
    }
    ranking.forEach((r,index)=>{
      const displayPlace = index + 1;
      const row = document.createElement("div");
      row.className = "liveRankRow";
      row.dataset.place = String(displayPlace);
      const place = document.createElement("div");
      place.className = "liveRankPlace";
      place.textContent = String(displayPlace);
      const nick = document.createElement("div");
      nick.className = "liveRankNick";
      nick.textContent = r.nick;
      const pts = document.createElement("div");
      pts.className = "liveRankPoints";
      pts.textContent = compact ? `${r.points}` : (en ? `${r.points} pts` : `${r.points} pkt`);
      row.append(place,nick,pts);
      list.appendChild(row);
    });
  }

  fillList(desktopList, false);
  fillList(mobileList, true);
}

function recomputePoints(){
  pointsByUid = {};
  myPoints = null;

  const settled = matchesCache.filter(m => !m?.cancelled && Number.isInteger(m?.resultH) && Number.isInteger(m?.resultA));
  for(const [uid, picksObj] of Object.entries(picksDocByUid)){
    if(!isCompletePicksObject(picksObj)) continue;
    let sum = 0;
    for(const m of settled){
      const p = picksObj[m.id];
      const pts = scoreOneMatch(p?.h, p?.a, m.resultH, m.resultA);
      if(pts !== null) sum += pts;
    }
    pointsByUid[uid] = sum;
  }

  // Przepisz status i punkty na stabilny numer gracza oraz wszystkie historyczne UID.
  for(const identity of getRoomPlayerIdentities(lastPlayers)){
    const pickUid = identity.pickUid;
    if(!pickUid || !isCompletePicksObject(picksDocByUid?.[pickUid])) continue;
    const sum = Number(pointsByUid[pickUid] || 0);
    identity.memberUids.forEach(uid=>{ pointsByUid[uid] = sum; });
    if(identity.playerNo) pointsByUid[`PN:${identity.playerNo}`] = sum;
  }

  const mine = currentPlayerIdentity();
  if(settled.length && mine && identitySubmitted(mine)){
    myPoints = identityPoints(mine);
    if(el("myPointsLabel")) el("myPointsLabel").textContent = String(myPoints);
  }else if(settled.length && isCompletePicksObject(picksDocByUid[userUid])){
    myPoints = pointsByUid[userUid] ?? 0;
    if(el("myPointsLabel")) el("myPointsLabel").textContent = String(myPoints);
  }else if(el("myPointsLabel")){
    el("myPointsLabel").textContent = "—";
  }
  renderLiveRoundTop3();
  renderLiveSeasonTop3();
}

function _roomProfileRankRows(){
  const rows = [...(roomLeagueRows||[])].map(r=>({
    uid: r.uid,
    nick: String(r.nick || "—"),
    playerNo: String(r.playerNo || "").trim().toUpperCase(),
    points: Number(r.points || 0),
    firstPlaces: Number((roomPlacementCounts.get(r.uid) || {}).firstPlaces || 0),
    secondPlaces: Number((roomPlacementCounts.get(r.uid) || {}).secondPlaces || 0)
  }));
  rows.sort((a,b)=>{
    if(b.points !== a.points) return b.points - a.points;
    if(b.firstPlaces !== a.firstPlaces) return b.firstPlaces - a.firstPlaces;
    if(b.secondPlaces !== a.secondPlaces) return b.secondPlaces - a.secondPlaces;
    return String(a.nick).localeCompare(String(b.nick), "pl");
  });
  return rows;
}


function buildLiveSeasonRanking(){
  const identities = getRoomPlayerIdentities(lastPlayers);
  const rows = [];

  for(const identity of identities){
    const leagueRows = Array.isArray(identity.leagueRows) ? identity.leagueRows : [];
    const basePoints = leagueRows.reduce((sum,row)=>{
      const value = Number(row?.points || 0);
      return sum + (Number.isFinite(value) ? value : 0);
    }, 0);
    const livePoints = identitySubmitted(identity) ? Number(identityPoints(identity) || 0) : 0;
    const countUids = new Set([
      identity.uid,
      identity.pickUid,
      ...(identity.memberUids || []),
      ...(identity.candidatePickUids || [])
    ].filter(Boolean).map(String));
    let firstPlaces = 0;
    let secondPlaces = 0;
    countUids.forEach(uid=>{
      const c = roomPlacementCounts.get(uid) || {};
      firstPlaces += Number(c.firstPlaces || 0);
      secondPlaces += Number(c.secondPlaces || 0);
    });
    rows.push({
      uid:identity.uid || identity.pickUid || identity.playerNo,
      playerNo:identity.playerNo || "",
      nick:String(identity.nick || (getLang()==="en" ? "Player" : "Gracz")),
      points:basePoints + livePoints,
      firstPlaces,
      secondPlaces
    });
  }

  rows.sort((a,b)=>{
    if(b.points !== a.points) return b.points - a.points;
    if(b.firstPlaces !== a.firstPlaces) return b.firstPlaces - a.firstPlaces;
    if(b.secondPlaces !== a.secondPlaces) return b.secondPlaces - a.secondPlaces;
    return String(a.nick).localeCompare(String(b.nick), "pl");
  });
  return rows.slice(0,3).map((row,index)=>({...row,place:index+1}));
}

function renderLiveSeasonTop3(){
  const desktopList = el("seasonTop3DesktopList");
  const desktopTitle = el("seasonTop3DesktopTitle");
  const desktopSub = el("seasonTop3DesktopSub");
  const mobileList = el("seasonTop3MobileList");
  const mobileTitle = el("seasonTop3MobileTitle");
  const mobileSub = el("seasonTop3MobileSub");
  if(!desktopList && !mobileList) return;

  const en = getLang()==="en";
  const title = en ? `SEASON ${currentSeasonNo} • TOP 3` : `SEZON ${currentSeasonNo} • TOP 3`;
  if(desktopTitle) desktopTitle.textContent = title;
  if(desktopSub) desktopSub.textContent = en ? "Live season ranking" : "Ranking sezonu na żywo";
  if(mobileTitle) mobileTitle.textContent = title;
  if(mobileSub) mobileSub.textContent = en ? "LIVE" : "NA ŻYWO";

  const ranking = buildLiveSeasonRanking();
  const fill = (list,compact=false)=>{
    if(!list) return;
    list.innerHTML = "";
    if(!ranking.length){
      const empty = document.createElement("div");
      empty.className = "seasonRankEmpty";
      empty.textContent = en ? "Season ranking is not available yet" : "Ranking sezonu nie jest jeszcze dostępny";
      list.appendChild(empty);
      return;
    }
    ranking.forEach(row=>{
      const item = document.createElement("div");
      item.className = "seasonRankRow";
      item.dataset.place = String(row.place);
      const place = document.createElement("div");
      place.className = "seasonRankPlace";
      place.textContent = String(row.place);
      const nick = document.createElement("div");
      nick.className = "seasonRankNick";
      nick.textContent = row.nick;
      const points = document.createElement("div");
      points.className = "seasonRankPoints";
      points.textContent = compact ? String(row.points) : (en ? `${row.points} pts` : `${row.points} pkt`);
      item.append(place,nick,points);
      list.appendChild(item);
    });
  };

  fill(desktopList,false);
  fill(mobileList,true);
}

function updateRoomProfileLeagueMini(){
  renderLiveSeasonTop3();
  const pointsEl = el("roomProfilePoints");
  const placeEl = el("roomProfilePlace");
  if(!pointsEl && !placeEl) return;

  const rows = _roomProfileRankRows();
  const profile = getProfile() || {};
  const myPlayerNo = String(getPlayerNo() || profile.playerNo || "").trim().toUpperCase();
  let myRow = rows.find(r => r.uid === userUid);
  if(!myRow && myPlayerNo) myRow = rows.find(r => String(r.playerNo || "").trim().toUpperCase() === myPlayerNo);

  if(!myRow){
    if(pointsEl) pointsEl.textContent = rows.length ? '0' : '—';
    if(placeEl) placeEl.textContent = '—';
    return;
  }

  let currentPlace = 0;
  let myPlace = '—';
  rows.forEach((r, idx)=>{
    if(idx === 0) currentPlace = 1;
    else {
      const prev = rows[idx-1];
      const same = Number(prev.points||0) === Number(r.points||0)
        && Number(prev.firstPlaces||0) === Number(r.firstPlaces||0)
        && Number(prev.secondPlaces||0) === Number(r.secondPlaces||0);
      if(!same) currentPlace = idx + 1;
    }
    if(r.uid === myRow.uid) myPlace = String(currentPlace);
  });

  if(pointsEl) pointsEl.textContent = String(Number(myRow.points || 0));
  if(placeEl) placeEl.textContent = myPlace;
}

async function loadRoomPlacementCounts(roomCode, seasonNo=currentSeasonNo){
  const code = String(roomCode || '').trim().toUpperCase();
  const targetSeasonNo = Number(seasonNo || currentSeasonNo || 1);
  if(!code || !boot.getDocs) return;
  const seq = ++roomPlacementLoadSeq;
  const counts = new Map();
  const ensure = (uid)=>{
    if(!counts.has(uid)) counts.set(uid, { firstPlaces:0, secondPlaces:0 });
    return counts.get(uid);
  };
  try{
    let qs = await boot.getDocs(boot.query(roundsCol(code), boot.orderBy('archiveIndex','desc')));
    if(qs.empty){
      qs = await boot.getDocs(boot.query(roundsCol(code), boot.orderBy('roundNo','desc')));
    }
    qs.forEach(d=>{
      const rd = d.data() || {};
      const sn = Number(rd?.seasonNo || 1);
      if(sn !== targetSeasonNo) return;
      const ptsMap = rd?.pointsByUid || {};
      const entries = Object.entries(ptsMap)
        .filter(([,pts])=> Number.isFinite(Number(pts)))
        .map(([uid,pts])=>({ uid, points:Number(pts) }));
      if(!entries.length) return;
      const bestPoints = Math.max(...entries.map(x=>x.points));
      const first = entries.filter(x=> x.points === bestPoints);
      first.forEach(x=>{ ensure(x.uid).firstPlaces += 1; });
      if(first.length === 1){
        const belowFirst = entries.filter(x=> x.points < bestPoints);
        if(belowFirst.length){
          const secondPoints = Math.max(...belowFirst.map(x=>x.points));
          belowFirst.filter(x=> x.points === secondPoints).forEach(x=>{ ensure(x.uid).secondPlaces += 1; });
        }
      }
    });
    if(seq !== roomPlacementLoadSeq) return;
    roomPlacementCounts = counts;
    updateRoomProfileLeagueMini();
  }catch(err){
    console.warn('loadRoomPlacementCounts failed', err);
  }
}

function subscribeRoomLeagueMini(roomCode){
  if(unsubRoomLeague){ try{ unsubRoomLeague(); }catch{} unsubRoomLeague = null; }
  roomLeagueRows = [];
  roomPlacementCounts = new Map();
  updateRoomProfileLeagueMini();
  const code = String(roomCode || '').trim().toUpperCase();
  if(!code || !boot.onSnapshot) return;
  try{
    unsubRoomLeague = boot.onSnapshot(leagueCol(code), (qs)=>{
      const lookup = buildPlayerNumberLookup(lastPlayers);
      const grouped = new Map();
      const repairs = [];

      qs.forEach(d=>{
        const x = d.data() || {};
        const uid = String(x.uid || d.id || "");
        const playerNo = inferPlayerNoForRankingRecord(x, uid, lookup);
        const key = playerNo ? `PN:${playerNo}` : `UID:${uid}`;
        if(!grouped.has(key)){
          grouped.set(key, {
            uid,
            playerNo,
            memberUids:[],
            nickCandidates:[],
            points:0
          });
        }
        const row = grouped.get(key);
        if(uid && !row.memberUids.includes(uid)) row.memberUids.push(uid);
        if(isUsefulPlayerNick(x.nick)) row.nickCandidates.push(String(x.nick));
        const seasonPoints = Number(x.seasonPoints || 0);
        if(Number.isFinite(seasonPoints)) row.points += seasonPoints;
        if(playerNo && !normalizePlayerNoValue(x.playerNo)) repairs.push({ref:d.ref, playerNo});
      });

      const rows = [...grouped.values()].map(row=>{
        const currentPlayer = row.playerNo ? lookup.playerByNo.get(row.playerNo) : null;
        const nick = [currentPlayer?.nick, ...row.nickCandidates].find(isUsefulPlayerNick)
          || (getLang()==="en" ? "Player" : "Gracz");
        return {
          uid: String(currentPlayer?.uid || row.uid || row.memberUids[0] || ""),
          nick: String(nick),
          playerNo: row.playerNo,
          memberUids: row.memberUids,
          points: row.points
        };
      });

      roomLeagueRows = rows;
      updateRoomProfileLeagueMini();
      loadRoomPlacementCounts(code, currentSeasonNo);

      // Jednorazowo przywróć brakujący numer w starych dokumentach ligi.
      if(repairs.length && isAdmin()){
        try{
          const batch = boot.writeBatch(db);
          repairs.forEach(item=>batch.set(item.ref, {
            playerNo:item.playerNo,
            updatedAt:boot.serverTimestamp()
          }, {merge:true}));
          batch.commit().catch(err=>console.warn("league playerNo repair failed", err));
        }catch(err){
          console.warn("league playerNo repair prepare failed", err);
        }
      }
    });
  }catch(err){
    console.warn('subscribeRoomLeagueMini failed', err);
    loadRoomPlacementCounts(code, currentSeasonNo);
  }
}

async function initFirebase(){
  const { initializeApp } = await import("https://www.gstatic.com/firebasejs/10.12.5/firebase-app.js");
  const { getAuth, onAuthStateChanged, signInAnonymously } = await import("https://www.gstatic.com/firebasejs/10.12.5/firebase-auth.js");
  const {
    getFirestore, doc, getDoc, setDoc, updateDoc, addDoc, serverTimestamp,
    collection, query, where, orderBy, onSnapshot,
    writeBatch, deleteDoc, getDocs, increment
  } = await import("https://www.gstatic.com/firebasejs/10.12.5/firebase-firestore.js");

  app = initializeApp(firebaseConfig);
  auth = getAuth(app);
  db = getFirestore(app);

  boot.doc = doc; boot.getDoc = getDoc; boot.setDoc = setDoc; boot.updateDoc = updateDoc; boot.addDoc = addDoc;
  boot.serverTimestamp = serverTimestamp;
  boot.collection = collection; boot.query = query; boot.orderBy = orderBy; boot.onSnapshot = onSnapshot;
  boot.where = where;
  boot.writeBatch = writeBatch; boot.deleteDoc = deleteDoc; boot.getDocs = getDocs;
  boot.increment = increment;

  await new Promise((resolve, reject)=>{
    const unsub = onAuthStateChanged(auth, async(u)=>{
      try{
        if(u){
          userUid = u.uid;
          unsub();
          resolve();
          return;
        }
        await signInAnonymously(auth);
      }catch(e){ reject(e); }
    });
    setTimeout(()=>reject(new Error("Auth timeout (12s)")), 12000);
  });
}

// ===== MESSAGES (ROOM) =====
let unsubMsgsUnread = null;
let unreadMsgsCount = 0;
let _lastUnreadToastAt = 0;

function updateMessagesBadge(){
  const b = el("msgBadge");
  if(!b) return;
  b.style.display = unreadMsgsCount > 0 ? "flex" : "none";
}

function stopMessagesListener(){
  if(unsubMsgsUnread){ try{unsubMsgsUnread();}catch(e){} }
  unsubMsgsUnread = null;
  unreadMsgsCount = 0;
  updateMessagesBadge();
}

function startMessagesListener(){
  stopMessagesListener();
  if(!db || !currentRoomCode || !userUid) return;

  const col = boot.collection(db, "rooms", currentRoomCode, "messages");
  // Unikamy zapytań wymagających indeksów złożonych (2x where). Filtrujemy po stronie klienta.
  const q = boot.query(col, boot.where("toUid","==", userUid));

  unsubMsgsUnread = boot.onSnapshot(q, (qs)=>{
    const prev = unreadMsgsCount;
    let c = 0;
    qs.forEach((d)=>{
      const x = d.data() || {};
      if(x.read === false) c += 1;
    });
    unreadMsgsCount = c;
    updateMessagesBadge();

    // delikatny toast przy nowej wiadomości (max raz na 4s)
    if(unreadMsgsCount > prev){
      const now = Date.now();
      if(now - _lastUnreadToastAt > 4000){
        _lastUnreadToastAt = now;
        showToast(getLang()==="en" ? "New message" : "Nowa wiadomość");
      }
    }
  });
}

let _msgsCache = { inbox: [], sent: [], system: [] };
let _msgsActiveTab = "inbox";
let _msgsOpenKind = null;
let _msgsOpenId = null;

let _msgsSelected = { inbox: new Set(), sent: new Set(), system: new Set() };

function _updateMsgDeleteBtn(){
  const btn = el("btnMsgDelete");
  if(!btn) return;
  const set = _msgsSelected[_msgsActiveTab];
  const n = set ? set.size : 0;
  // jeśli przycisk ma skórkę obrazkową, nie nadpisuj HTML; tylko pokaż licznik
  let badge = btn.querySelector(".msgDeleteCount");
  if(!badge){
    badge = document.createElement("span");
    badge.className = "msgDeleteCount";
    btn.appendChild(badge);
  }

  if(n>0){
    btn.classList.add("show");
    badge.style.display = "inline-block";
    badge.textContent = String(n);
    btn.title = (getLang()==="en") ? "Delete" : "Usuń";
    btn.setAttribute("aria-label", btn.title);
  }else{
    btn.classList.remove("show");
    badge.style.display = "none";
    badge.textContent = "";
    btn.title = (getLang()==="en") ? "Delete" : "Usuń";
    btn.setAttribute("aria-label", btn.title);
  }
}

function _setMsgActionButton(node, icon, label){
  if(!node) return;
  node.innerHTML = `<span class="msgBtnIco">${icon}</span><span class="msgBtnTxt">${label}</span>`;
  node.title = label;
  node.setAttribute("aria-label", label);
}

function _applyMessagesBtnSkins(){
  const en = (getLang()==="en");
  const t = en
    ? {
        title:"Messages", del:"Delete", back:"Back", send:"Send",
        inbox:"Inbox", sent:"Sent", system:"System", compose:"New",
        to:"To:", ph:"Write message...", choose:"Select a message from the list."
      }
    : {
        title:"Wiadomości", del:"Usuń", back:"Cofnij", send:"Wyślij",
        inbox:"Odebrane", sent:"Wysłane", system:"Systemowe", compose:"Nowa",
        to:"Do:", ph:"Napisz wiadomość...", choose:"Wybierz wiadomość z listy."
      };

  const title = el("msgTitle");
  if(title) title.textContent = t.title;
  const toLabel = el("msgToLabel");
  if(toLabel) toLabel.textContent = t.to;
  const ta = el("msgText");
  if(ta) ta.placeholder = t.ph;
  ["msgViewEmpty","msgSentEmpty","msgSystemEmpty"].forEach(id=>{ const n = el(id); if(n) n.textContent = t.choose; });

  const tabs = {
    tabInbox:t.inbox,
    tabSent:t.sent,
    tabSystem:t.system,
    tabCompose:t.compose
  };
  Object.entries(tabs).forEach(([id,label])=>{ const n = el(id); if(n) n.textContent = label; });

  _setMsgActionButton(el("btnMsgDelete"), "🗑", t.del);
  _setMsgActionButton(el("btnMsgBack"), "↩", t.back);
  _setMsgActionButton(el("btnMsgSend"), "➤", t.send);
}

async function _deleteSelectedMessages(){
  const kind = _msgsActiveTab;
  const set = _msgsSelected[kind];
  if(!set || set.size===0) return;
  const ids = Array.from(set);
  // usuń definitywnie z firestore
  for(const id of ids){
    try{
      const ref = boot.doc(db, "rooms", currentRoomCode, "messages", id);
      await boot.deleteDoc(ref);
    }catch(e){
      console.warn("delete message failed", id, e);
    }
  }

  // usuń z cache + odśwież widok
  _msgsCache[kind] = (_msgsCache[kind] || []).filter(m=> !set.has(m.id));
  set.clear();
  _updateMsgDeleteBtn();

  // jeżeli skasowano aktualnie podglądaną wiadomość, wyczyść podgląd
  if(_msgsOpenKind === kind && _msgsOpenId && !_msgsCache[kind].some(m=>m.id===_msgsOpenId)){
    _clearView(kind);
    _msgsOpenKind = null;
    _msgsOpenId = null;
  }

  // odśwież listy + badge
  renderMessagesLists();
  startMessagesListener();
}


function _tsToMillis(v){
  try{
    if(!v) return 0;
    if(typeof v === "number") return v;
    if(typeof v?.toMillis === "function") return v.toMillis();
    if(typeof v?.toDate === "function") return v.toDate().getTime();
    if(v?.seconds) return (v.seconds*1000) + Math.floor((v.nanoseconds||0)/1e6);
    const d = new Date(v);
    return isNaN(d.getTime()) ? 0 : d.getTime();
  }catch{ return 0; }
}
function _fmtMsgTime(v){
  const ms = _tsToMillis(v);
  if(!ms) return "—";
  const d = new Date(ms);
  const pad = (n)=> String(n).padStart(2,"0");
  return `${pad(d.getDate())}.${pad(d.getMonth()+1)} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
function _short(s, n=44){
  s = (s||"").trim();
  if(s.length<=n) return s;
  return s.slice(0,n-1) + "…";
}

function switchMessagesTab(tab){
  _msgsActiveTab = tab;
  const tabs = ["inbox","sent","system","compose"];
  tabs.forEach(t=>{
    const b = el("tab"+t.charAt(0).toUpperCase()+t.slice(1));
    if(b) b.classList.toggle("active", t===tab);
    const p = el("pane"+t.charAt(0).toUpperCase()+t.slice(1));
    if(p) p.classList.toggle("show", t===tab);
  });

  // reset zaznaczeń przy zmianie zakładki
  ["inbox","sent","system"].forEach(k=>{ try{ _msgsSelected[k].clear(); }catch(e){} });
  _updateMsgDeleteBtn();

  // czyścimy znacznik nieprzeczytanych po wejściu do Odebrane
  if(tab==="inbox"){
    markAllMyMessagesRead().catch(()=>{});
  }
}

async function _loadMessages(){
  if(!db || !currentRoomCode || !userUid) return;

  const col = boot.collection(db, "rooms", currentRoomCode, "messages");
  const sortDesc = (a,b)=> _tsToMillis(b.createdAt) - _tsToMillis(a.createdAt);

  // Odebrane
  try{
    const qIn = boot.query(col, boot.where("toUid","==", userUid));
    const qs = await boot.getDocs(qIn);
    const arr=[];
    qs.forEach(d=>arr.push({ id:d.id, ...d.data() }));
    arr.sort(sortDesc);
    _msgsCache.inbox = arr.slice(0,50);
  }catch{ _msgsCache.inbox = []; }

  // Wysłane
  try{
    const qOut = boot.query(col, boot.where("fromUid","==", userUid));
    const qs = await boot.getDocs(qOut);
    const arr=[];
    qs.forEach(d=>arr.push({ id:d.id, ...d.data() }));
    arr.sort(sortDesc);
    _msgsCache.sent = arr.slice(0,50);
  }catch{ _msgsCache.sent = []; }

  // Systemowe (na przyszłość)
  try{
    const qSys = boot.query(col, boot.where("type","==","system"));
    const qs = await boot.getDocs(qSys);
    const arr=[];
    qs.forEach(d=>{
      const x = { id:d.id, ...d.data() };
      if(x.toUid === "all" || x.toUid === userUid) arr.push(x);
    });
    arr.sort(sortDesc);
    _msgsCache.system = arr.slice(0,50);
  }catch{ _msgsCache.system = []; }

  renderMessagesLists();
}

function _renderList(kind, nodeId){
  const wrap = el(nodeId);
  if(!wrap) return;

  const arr = _msgsCache[kind] || [];
  const sel = _msgsSelected[kind] || new Set();
  wrap.innerHTML = "";
  if(arr.length===0){
    const div = document.createElement("div");
    div.className = "msgViewEmpty";
    div.textContent = (getLang()==="en") ? "No messages." : "Brak wiadomości.";
    wrap.appendChild(div);
    return;
  }

  arr.forEach(m=>{
    const item = document.createElement("div");
    item.className = "msgItem";
    if(sel.has(m.id)) item.classList.add("msgItemSel");
    item.dataset.kind = kind;
    item.dataset.id = m.id;

    const top = document.createElement("div");
    top.className = "msgItemTop";

    const who = document.createElement("div");
    who.className = "msgItemWho";

    const time = document.createElement("div");
    time.className = "msgItemTime";
    time.textContent = _fmtMsgTime(m.createdAt);

    // kto (nick) + kropka nieprzeczytanych (tylko odebrane)
    if(kind==="inbox"){
      const nick = m.fromNick || "—";
      who.textContent = nick;

      if(m.read === false){
        const dot = document.createElement("span");
        dot.className = "msgDot";
        who.prepend(dot);
      }
    }else if(kind==="sent"){
      who.textContent = (m.toNick || "—");
    }else{
      who.textContent = (m.title || (getLang()==="en" ? "System" : "System"));
    }

    const right = document.createElement("div");
    right.style.display = "flex";
    right.style.alignItems = "center";
    right.style.gap = "10px";

    const chk = document.createElement("input");
    chk.type = "checkbox";
    chk.className = "msgChk";
    chk.checked = sel.has(m.id);
    chk.onclick = (e)=>{
      e.stopPropagation();
      if(chk.checked) sel.add(m.id); else sel.delete(m.id);
      item.classList.toggle("msgItemSel", chk.checked);
      _updateMsgDeleteBtn();
    };

    right.appendChild(time);
    right.appendChild(chk);

    top.appendChild(who);
    top.appendChild(right);

    item.appendChild(top);

    item.onclick = ()=> openMessageView(kind, m.id);

    wrap.appendChild(item);
  });
}

function renderMessagesLists(){
  _renderList("inbox","msgInboxList");
  _renderList("sent","msgSentList");
  _renderList("system","msgSystemList");

  // jeśli nie mamy wybranej wiadomości, wyczyść podgląd
  _clearView("inbox");
  _clearView("sent");
  _clearView("system");
}

function _clearView(kind){
  const map = {
    inbox:{ empty:"msgViewEmpty", card:"msgViewCard" },
    sent:{ empty:"msgSentEmpty", card:"msgSentCard" },
    system:{ empty:"msgSystemEmpty", card:"msgSystemCard" }
  };
  const cfg = map[kind];
  if(!cfg) return;
  const empty = el(cfg.empty);
  const card = el(cfg.card);
  if(empty) empty.style.display = "";
  if(card) card.style.display = "none";
}

async function openMessageView(kind, id){
  _msgsOpenKind = kind;
  _msgsOpenId = id;

  const arr = _msgsCache[kind] || [];
  const m = arr.find(x=>x.id===id);
  if(!m) return;

  const map = {
    inbox:{ empty:"msgViewEmpty", card:"msgViewCard", meta:"msgViewMeta", text:"msgViewText" },
    sent:{ empty:"msgSentEmpty", card:"msgSentCard", meta:"msgSentMeta", text:"msgSentText" },
    system:{ empty:"msgSystemEmpty", card:"msgSystemCard", meta:"msgSystemMeta", text:"msgSystemText" }
  };
  const cfg = map[kind];
  if(!cfg) return;

  const empty = el(cfg.empty);
  const card = el(cfg.card);
  const meta = el(cfg.meta);
  const text = el(cfg.text);

  if(empty) empty.style.display = "none";
  if(card) card.style.display = "";
  if(meta){
    if(kind==="inbox"){
      meta.textContent = `${m.fromNick||"—"} → ${getNick()||"—"} • ${_fmtMsgTime(m.createdAt)}`;
    }else if(kind==="sent"){
      meta.textContent = `${getNick()||"—"} → ${m.toNick||"—"} • ${_fmtMsgTime(m.createdAt)}`;
    }else{
      meta.textContent = `${m.title || (getLang()==="en" ? "System" : "System")} • ${_fmtMsgTime(m.createdAt)}`;
    }
  }
  if(text){
    text.textContent = (m.text || m.body || "").trim();
  }

  // oznacz jako przeczytane po otwarciu (tylko odebrane)
  if(kind==="inbox" && m.read === false){
    try{
      const ref = boot.doc(db, "rooms", currentRoomCode, "messages", id);
      await boot.updateDoc(ref, { read:true, readAt: boot.serverTimestamp() });
      m.read = true;
      // odśwież listę żeby zniknęła kropka
      renderMessagesLists();
      startMessagesListener(); // przeliczy badge
    }catch{}
  }
}

function openMessagesModal(){
  const ov = el("messagesOverlay");
  if(!ov) return;

  // wypełnij select graczami z pokoju
  const sel = el("msgToSelect");
  if(sel){
    sel.innerHTML = "";
    const opts = lastPlayers
      .filter(p=>p && p.uid && p.uid !== userUid)
      .map(p=>({ uid: p.uid, nick: p.nick || "—" }));

    if(opts.length === 0){
      const o = document.createElement("option");
      o.value = "";
      o.textContent = getLang()==="en" ? "No other players" : "Brak innych graczy";
      sel.appendChild(o);
      sel.disabled = true;
    }else{
      sel.disabled = false;
      opts.forEach(p=>{
        const o = document.createElement("option");
        o.value = p.uid;
        o.textContent = p.nick;
        sel.appendChild(o);
      });
    }
  }

  const ta = el("msgText");
  if(ta) ta.value = "";

  // domyślnie pokaż Odebrane
  switchMessagesTab("inbox");

  // reset zaznaczeń i przycisku Usuń
  ["inbox","sent","system"].forEach(k=>{ try{ _msgsSelected[k].clear(); }catch(e){} });
  _updateMsgDeleteBtn();

  // podmień przyciski na grafiki (btn_send / btn_delete)
  _applyMessagesBtnSkins();

  ov.classList.add("show");
  ov.setAttribute("aria-hidden","false");

  _loadMessages().catch(()=>{});
}

function closeMessagesModal(){
  ["inbox","sent","system"].forEach(k=>{ try{ _msgsSelected[k].clear(); }catch(e){} });
  _updateMsgDeleteBtn();
  const ov = el("messagesOverlay");
  if(!ov) return;
  ov.classList.remove("show");
  ov.setAttribute("aria-hidden","true");
}

// ===== SUBSTITUTE (Zastępstwo) – BUILD 8004 =====
let _subMode = "player"; // "player" | "admin"

function openSubstituteMenu(){
  const ov = el("substituteOverlay");
  if(!ov) return;

  // Admin button active only for admin
  const bAdmin = el("btnSubAdmin");
  if(bAdmin){
    bAdmin.disabled = !isAdmin();
    bAdmin.style.opacity = isAdmin() ? "" : "0.45";
  }

  ov.classList.add("show");
  ov.setAttribute("aria-hidden","false");
}

function closeSubstituteMenu(){
  const ov = el("substituteOverlay");
  if(!ov) return;
  ov.classList.remove("show");
  ov.setAttribute("aria-hidden","true");
}

function openSubstitutePick(mode){
  _subMode = mode || "player";
  const ov = el("substitutePickOverlay");
  if(!ov) return;

  // Fill players list
  const sel = el("substitutePlayerSelect");
  if(sel){
    sel.innerHTML = "";
    const opts = (lastPlayers||[])
      .filter(p=>p && p.uid && p.uid !== userUid)
      .map(p=>({ uid:p.uid, nick:(p.nick||"—") }));

    if(opts.length === 0){
      const o = document.createElement("option");
      o.value = "";
      o.textContent = getLang()==="en" ? "No other players" : "Brak innych graczy";
      sel.appendChild(o);
      sel.disabled = true;
    }else{
      sel.disabled = false;
      opts.forEach(p=>{
        const o = document.createElement("option");
        o.value = p.uid;
        o.textContent = p.nick;
        sel.appendChild(o);
      });
    }
  }

  // YES is intentionally inactive for now
  const bYes = el("btnSubYes");
  if(bYes){ bYes.disabled = true; bYes.style.opacity = "0.45"; }
  const bNo = el("btnSubNo");
  if(bNo){ bNo.disabled = false; bNo.style.opacity = ""; }

  // Show
  ov.classList.add("show");
  ov.setAttribute("aria-hidden","false");
}

function closeSubstitutePick(){
  const ov = el("substitutePickOverlay");
  if(!ov) return;
  ov.classList.remove("show");
  ov.setAttribute("aria-hidden","true");
}


async function sendRoomMessage(){
  if(!db || !currentRoomCode) return;
  const sel = el("msgToSelect");
  const ta = el("msgText");
  const toUid = sel?.value || "";
  const text = (ta?.value || "").trim();
  if(!toUid){ showToast(getLang()==="en" ? "Select player" : "Wybierz gracza"); return; }
  if(text.length < 1){ showToast(getLang()==="en" ? "Write message" : "Wpisz wiadomość"); return; }

  const fromNick = getNick() || (currentRoom?.myNick) || "—";
  const toNick = (lastPlayers.find(p=>p.uid===toUid)?.nick) || "—";

  const col = boot.collection(db, "rooms", currentRoomCode, "messages");
  const ref = boot.doc(col);
  await boot.setDoc(ref, {
    fromUid: userUid,
    fromNick,
    toUid,
    toNick,
    text,
    read: false,
    createdAt: boot.serverTimestamp()
  });

  closeMessagesModal();
  showToast(getLang()==="en" ? "Sent" : "Wysłano");
}

async function markAllMyMessagesRead(){
  if(!db || !currentRoomCode || !userUid) return;
  const col = boot.collection(db, "rooms", currentRoomCode, "messages");
  const q = boot.query(col, boot.where("toUid","==", userUid));
  const qs = await boot.getDocs(q);
  if(qs.empty) { unreadMsgsCount = 0; updateMessagesBadge(); return; }

  const batch = boot.writeBatch(db);
  let any = false;
  qs.forEach(d=>{
    const x = d.data() || {};
    if(x.read === false){
      any = true;
      batch.update(d.ref, { read:true, readAt: boot.serverTimestamp() });
    }
  });
  if(!any){ unreadMsgsCount = 0; updateMessagesBadge(); return; }
  await batch.commit();
}


function wcEnsureEventStyles(){
  if(document.getElementById('wcEventStyles')) return;
  const st = document.createElement('style');
  st.id = 'wcEventStyles';
  st.textContent = `
    #modal.worldcupMode .modalCard{width:min(1320px,96vw) !important;height:min(820px,94vh) !important;max-height:94vh !important;display:flex !important;flex-direction:column !important;}
    #modal.worldcupMode #modalClose{display:none !important;visibility:hidden !important;pointer-events:none !important;}
    #modal.worldcupMode .modalHead .sysBtn#modalClose{display:none !important;visibility:hidden !important;pointer-events:none !important;}
    #modal.worldcupMode .modalBody{padding:14px !important;overflow-y:auto !important;overflow-x:hidden !important;-webkit-overflow-scrolling:touch !important;flex:1 1 auto !important;min-height:0 !important;}
    #modal.worldcupMode .wcEventBody{width:100%;height:auto;min-height:100%;display:flex;flex-direction:column;overflow:visible;}
    #modal.worldcupMode .wcEventGrid{display:grid;grid-template-columns:minmax(560px,1.45fr) minmax(360px,.95fr);gap:14px;flex:0 0 auto;min-height:0;align-items:start;overflow:visible;}
    #modal.worldcupMode .wcEventLeft{min-height:0;display:flex;flex-direction:column;overflow:visible;}
    #modal.worldcupMode #wcMatchesList{min-height:0;overflow:visible;padding-right:4px;padding-bottom:8px;}
    #modal.worldcupMode .wcDeadlineBox{min-height:42px;margin:8px 0 0 0;padding:8px 12px;display:flex;align-items:center;justify-content:center;text-align:center;border-radius:16px;border:1px solid rgba(255,255,255,.12);background:rgba(0,0,0,.12);font-weight:1000;color:rgba(255,255,255,.92);flex:0 0 auto;}
    #modal.worldcupMode .wcDeadlineBox.wcDeadlineClosed{color:#ffd37d;border-color:rgba(255,183,70,.3);background:rgba(84,38,8,.18);}
    #modal.worldcupMode .wcBottomActions{margin:0 0 12px 0;min-height:68px;padding:8px 10px;display:flex;align-items:center;justify-content:center;gap:10px;flex-wrap:wrap;border-radius:18px;border:1px solid rgba(255,255,255,.12);background:rgba(0,0,0,.18);flex:0 0 auto;position:sticky;top:0;z-index:20;backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);}
    #modal.worldcupMode .wcPickRow{padding:9px 12px !important;grid-template-columns:minmax(220px,1fr) 120px 170px !important;gap:10px !important;min-height:58px !important;}
    #modal.worldcupMode .wcPickRow .scoreInput{width:42px;height:30px;font-size:15px;}
    #modal.worldcupMode .wcBtnImg img{height:50px !important;width:auto !important;max-width:176px !important;object-fit:contain;}
    #modal.worldcupMode .wcSaveWrap .wcBtnImg img{height:54px !important;max-width:190px !important;}
    #modal.worldcupMode .wcAdminButtons{align-items:center !important;}
    #modal.worldcupMode .wcAdminButtons .wcBtnImg img{height:48px !important;max-width:160px !important;}
    #modal.worldcupMode .wcAdminButtons .btn{min-height:38px !important;padding:7px 13px !important;font-size:14px !important;}
    /* v1006: wszystkie przyciski administracyjne Eventu przeniesione obok Cofnij/Wyjście */
    /* v1008: na komputerze przyciski Eventu wypełniają całą szerokość od lewej do prawej */
    #modal.worldcupMode .wcTopActionBar{
      width:100%;min-width:0;display:grid;
      grid-template-columns:repeat(8,minmax(0,1fr));
      align-items:stretch;justify-content:stretch;
      gap:7px;padding:2px 0 3px 0;flex:0 0 auto;
    }
    /* Kontener admina nie zajmuje osobnej kolumny — wszystkie 8 przycisków tworzy jeden równy rząd. */
    #modal.worldcupMode .wcTopAdminButtons{display:contents !important;}
    #modal.worldcupMode .wcTopActionBar .wcBtnImg{
      width:100% !important;min-width:0 !important;max-width:none !important;
      min-height:40px !important;padding:6px 5px !important;
      font-size:clamp(9.5px,.75vw,11px) !important;
      line-height:1.03 !important;white-space:nowrap;gap:4px !important;
      justify-content:center;text-align:center;
    }
    #modal.worldcupMode .wcTopActionBar .wcBtnImg .appBtnIcon{
      width:15px !important;height:15px !important;flex:0 0 15px !important;
    }
    #modal.worldcupMode .wcTopActionBar #wcBackBtn,
    #modal.worldcupMode .wcTopActionBar #wcExitBtn{
      width:100% !important;min-width:0 !important;max-width:none !important;
    }
    #modal.worldcupMode .wcPlayerSaveBar{
      min-height:58px;margin:8px 0 0 0;padding:7px 10px;display:flex;align-items:center;
      justify-content:center;gap:10px;flex-wrap:wrap;border-radius:18px;
      border:1px solid rgba(255,255,255,.12);background:rgba(0,0,0,.18);flex:0 0 auto;
    }
    #modal.worldcupMode .wcPlayerSaveBar:empty{display:none !important;}
    #modal.worldcupMode .wcPickLocked{opacity:.55;cursor:not-allowed;}
    #modal.worldcupMode .wcBtnDisabled{opacity:.35;filter:grayscale(1) brightness(.8);cursor:not-allowed;pointer-events:none;}
    #modal.worldcupMode .wcEventDropdown{position:relative;z-index:120;flex:0 1 350px;min-width:285px;max-width:390px;}
    #modal.worldcupMode .wcEventDropdownButton{width:100%;min-height:48px;display:grid;grid-template-columns:14px minmax(0,1fr) 30px;align-items:center;gap:10px;padding:8px 10px 8px 15px;border:1px solid rgba(89,185,255,.72);border-radius:18px;background:linear-gradient(180deg,rgba(27,102,198,.98) 0%,rgba(8,56,126,.98) 52%,rgba(5,38,91,.98) 100%);box-shadow:0 6px 16px rgba(0,0,0,.34),inset 0 1px 0 rgba(255,255,255,.28),inset 0 -1px 0 rgba(0,0,0,.3),0 0 0 1px rgba(20,105,215,.22);color:#fff;font:inherit;font-weight:1000;text-align:left;cursor:pointer;transition:transform .16s ease,border-color .16s ease,box-shadow .16s ease,filter .16s ease;}
    #modal.worldcupMode .wcEventDropdownButton:hover{transform:translateY(-1px);border-color:rgba(142,218,255,.96);filter:brightness(1.07);box-shadow:0 8px 20px rgba(0,0,0,.38),0 0 20px rgba(38,143,255,.18),inset 0 1px 0 rgba(255,255,255,.32);}
    #modal.worldcupMode .wcEventDropdownButton:active{transform:translateY(0);filter:brightness(.98);}
    #modal.worldcupMode .wcEventDropdownButton:focus-visible{outline:3px solid rgba(98,194,255,.58);outline-offset:3px;}
    #modal.worldcupMode .wcEventDropdownGlow{width:10px;height:10px;border-radius:50%;background:linear-gradient(180deg,#7ee9ff,#2299ff);box-shadow:0 0 0 3px rgba(70,174,255,.16),0 0 14px rgba(68,188,255,.88);}
    #modal.worldcupMode .wcEventDropdownLabel{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;text-shadow:0 2px 3px rgba(0,0,0,.45);letter-spacing:.05px;}
    #modal.worldcupMode .wcEventDropdownChevron{position:relative;width:28px;height:28px;border-radius:10px;background:rgba(1,20,54,.34);border:1px solid rgba(255,255,255,.14);box-shadow:inset 0 1px 0 rgba(255,255,255,.08);transition:transform .2s ease,background .2s ease;}
    #modal.worldcupMode .wcEventDropdownChevron::before{content:'';position:absolute;left:50%;top:46%;width:8px;height:8px;border-right:2px solid #eaf8ff;border-bottom:2px solid #eaf8ff;transform:translate(-50%,-62%) rotate(45deg);}
    #modal.worldcupMode .wcEventDropdown.open .wcEventDropdownChevron{transform:rotate(180deg);background:rgba(23,102,191,.42);}
    #modal.worldcupMode .wcEventDropdownMenu{position:absolute;left:0;right:0;top:calc(100% + 8px);padding:8px;border-radius:18px;border:1px solid rgba(96,192,255,.62);background:linear-gradient(180deg,rgba(10,41,92,.99),rgba(4,18,47,.99));box-shadow:0 18px 34px rgba(0,0,0,.5),0 0 24px rgba(35,139,255,.16),inset 0 1px 0 rgba(255,255,255,.09);opacity:0;visibility:hidden;pointer-events:none;transform:translateY(-7px) scale(.985);transform-origin:top center;transition:opacity .16s ease,visibility .16s ease,transform .16s ease;max-height:min(330px,52vh);overflow-y:auto;scrollbar-width:thin;scrollbar-color:rgba(79,169,255,.7) rgba(0,0,0,.18);}
    #modal.worldcupMode .wcEventDropdown.open .wcEventDropdownMenu{opacity:1;visibility:visible;pointer-events:auto;transform:translateY(0) scale(1);}
    #modal.worldcupMode .wcEventDropdownItem{width:100%;min-height:44px;display:grid;grid-template-columns:12px minmax(0,1fr) 24px;align-items:center;gap:10px;padding:9px 11px;border:1px solid transparent;border-radius:13px;background:transparent;color:rgba(239,247,255,.94);font:inherit;font-weight:900;text-align:left;cursor:pointer;transition:background .14s ease,border-color .14s ease,transform .14s ease,color .14s ease;}
    #modal.worldcupMode .wcEventDropdownItem + .wcEventDropdownItem{margin-top:4px;}
    #modal.worldcupMode .wcEventDropdownItem:hover,#modal.worldcupMode .wcEventDropdownItem:focus-visible{background:linear-gradient(180deg,rgba(33,122,220,.48),rgba(14,72,151,.48));border-color:rgba(112,205,255,.42);color:#fff;outline:none;transform:translateX(2px);}
    #modal.worldcupMode .wcEventDropdownItem.selected{background:linear-gradient(180deg,rgba(31,132,235,.66),rgba(11,75,162,.64));border-color:rgba(126,218,255,.58);box-shadow:inset 0 1px 0 rgba(255,255,255,.12),0 0 14px rgba(31,145,255,.12);color:#fff;}
    #modal.worldcupMode .wcEventDropdownItemMark{width:8px;height:8px;border-radius:50%;background:rgba(164,190,222,.45);box-shadow:0 0 0 2px rgba(255,255,255,.04);}
    #modal.worldcupMode .wcEventDropdownItem.selected .wcEventDropdownItemMark{background:#61e9ff;box-shadow:0 0 10px rgba(69,213,255,.9);}
    #modal.worldcupMode .wcEventDropdownItemText{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;text-shadow:0 1px 2px rgba(0,0,0,.35);}
    #modal.worldcupMode .wcEventDropdownItemCheck{opacity:0;color:#8dffb9;font-size:18px;text-align:center;text-shadow:0 0 10px rgba(66,255,146,.42);}
    #modal.worldcupMode .wcEventDropdownItem.selected .wcEventDropdownItemCheck{opacity:1;}
    #modal.worldcupMode .wcEventSelectNative{position:absolute!important;width:1px!important;height:1px!important;opacity:0!important;pointer-events:none!important;clip-path:inset(50%)!important;}
    #modal.worldcupMode .wcTeamsEditorSection{width:100%;}
    #modal.worldcupMode .wcTeamsEditorHeader{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;}
    #modal.worldcupMode .wcTeamsEditorLabel{font-weight:900;color:rgba(239,247,255,.94);}
    #modal.worldcupMode .wcTeamAddButton{min-width:164px;min-height:40px;padding:6px 12px;font-size:12px;}
    #modal.worldcupMode .wcTeamAddButton .appBtnIcon{width:20px;height:20px;flex-basis:20px;}
    #modal.worldcupMode .wcTeamsEditorList{max-height:330px;overflow:auto;padding:8px;border:1px solid rgba(101,177,255,.28);border-radius:16px;background:linear-gradient(180deg,rgba(2,13,36,.76),rgba(1,9,27,.82));box-shadow:inset 0 1px 0 rgba(255,255,255,.04);scrollbar-width:thin;scrollbar-color:rgba(76,165,255,.72) rgba(0,0,0,.18);}
    #modal.worldcupMode .wcTeamEditorRow{display:grid;grid-template-columns:38px minmax(0,1fr) 42px 42px;align-items:center;gap:8px;padding:6px 7px;border:1px solid transparent;border-radius:13px;transition:background .15s ease,border-color .15s ease,box-shadow .15s ease;}
    #modal.worldcupMode .wcTeamEditorRow + .wcTeamEditorRow{margin-top:5px;}
    #modal.worldcupMode .wcTeamEditorRow:hover{background:rgba(24,79,149,.18);border-color:rgba(91,178,255,.16);}
    #modal.worldcupMode .wcTeamEditorRow.editing{background:linear-gradient(180deg,rgba(26,111,207,.27),rgba(10,58,127,.27));border-color:rgba(100,197,255,.58);box-shadow:0 0 16px rgba(32,143,255,.1);}
    #modal.worldcupMode .wcTeamEditorNumber{display:flex;align-items:center;justify-content:center;width:30px;height:30px;border-radius:10px;background:rgba(24,92,173,.34);border:1px solid rgba(92,178,255,.22);font-weight:1000;color:#dcedff;}
    #modal.worldcupMode .wcTeamNameInput{width:100%;min-width:0;min-height:40px;padding:8px 11px;border-radius:11px;font-weight:850;color:#fff;}
    #modal.worldcupMode .wcTeamNameInput[readonly]{background:rgba(1,12,34,.42);border-color:rgba(255,255,255,.1);cursor:default;box-shadow:none;}
    #modal.worldcupMode .wcTeamEditorRow.editing .wcTeamNameInput{background:rgba(4,24,61,.9);border-color:rgba(91,188,255,.72);box-shadow:0 0 0 2px rgba(53,155,255,.11);}
    #modal.worldcupMode .wcTeamActionButton{width:40px;height:40px;display:inline-flex;align-items:center;justify-content:center;padding:0;border-radius:12px;border:1px solid rgba(107,194,255,.42);background:linear-gradient(180deg,rgba(28,111,212,.94),rgba(7,56,133,.96));color:#fff;cursor:pointer;box-shadow:inset 0 1px 0 rgba(255,255,255,.2),0 4px 10px rgba(0,0,0,.22);transition:transform .14s ease,filter .14s ease,border-color .14s ease;}
    #modal.worldcupMode .wcTeamActionButton:hover{transform:translateY(-1px);filter:brightness(1.1);border-color:rgba(151,222,255,.86);}
    #modal.worldcupMode .wcTeamActionButton:active{transform:translateY(0);}
    #modal.worldcupMode .wcTeamActionButton:focus-visible{outline:3px solid rgba(86,186,255,.5);outline-offset:2px;}
    #modal.worldcupMode .wcTeamActionButton .appBtnIcon{width:21px;height:21px;flex:0 0 21px;}
    #modal.worldcupMode .wcTeamEditButton.isConfirm{border-color:rgba(91,255,151,.62);background:linear-gradient(180deg,#27d86b,#0a873d);}
    #modal.worldcupMode .wcTeamDeleteButton{border-color:rgba(255,115,126,.44);background:linear-gradient(180deg,rgba(180,53,70,.96),rgba(103,24,38,.97));}
    @media(max-width:620px){#modal.worldcupMode .wcEventDropdown{width:100%;max-width:none;min-width:0;flex:1 1 100%;}#modal.worldcupMode .wcEventDropdownButton{min-height:46px;border-radius:16px;}#modal.worldcupMode .wcEventDropdownMenu{border-radius:16px;}}
    @media(max-width:620px){
      #modal.worldcupMode .wcTopActionBar{gap:5px;}
      #modal.worldcupMode .wcTopActionBar .wcBtnImg{
        min-height:40px !important;padding:5px 3px !important;font-size:9.5px !important;
      }
      #modal.worldcupMode .wcTopActionBar .wcBtnImg .appBtnIcon{
        width:15px !important;height:15px !important;flex-basis:15px !important;
      }
      #modal.worldcupMode .wcTeamsEditorHeader{align-items:stretch;}
      #modal.worldcupMode .wcTeamAddButton{width:100%;}
      #modal.worldcupMode .wcTeamsEditorList{max-height:300px;padding:6px;}
      #modal.worldcupMode .wcTeamEditorRow{grid-template-columns:30px minmax(0,1fr) 38px 38px;gap:5px;padding:5px 4px;}
      #modal.worldcupMode .wcTeamEditorNumber{width:28px;height:28px;font-size:12px;}
      #modal.worldcupMode .wcTeamNameInput{min-height:38px;padding:7px 8px;font-size:13px;}
      #modal.worldcupMode .wcTeamActionButton{width:36px;height:36px;border-radius:10px;}
      #modal.worldcupMode .wcTeamActionButton .appBtnIcon{width:18px;height:18px;flex-basis:18px;}
    }
    @media (max-width:980px){
      #modal.worldcupMode .wcTopActionBar{
        display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px;
        align-items:stretch;justify-content:stretch;width:100%;
      }
      #modal.worldcupMode .wcTopAdminButtons{display:contents !important;}
      #modal.worldcupMode .wcTopActionBar .wcBtnImg{
        width:100% !important;max-width:none !important;min-width:0 !important;
        min-height:42px !important;padding:6px 5px !important;font-size:10.5px !important;
        white-space:normal !important;text-align:center;justify-content:center;
      }
      #modal.worldcupMode .wcTopActionBar .wcBtnImg .label-pl,
      #modal.worldcupMode .wcTopActionBar .wcBtnImg .label-en{
        white-space:normal !important;line-height:1.02 !important;text-align:center;
      }
      #modal.worldcupMode .wcTopActionBar #wcBackBtn,
      #modal.worldcupMode .wcTopActionBar #wcExitBtn{max-width:none !important;}
      #modal.worldcupMode .wcTopActionBar.playerOnly{
        grid-template-columns:repeat(2,minmax(0,1fr));max-width:300px;margin-left:auto;
      }
      #modal.worldcupMode .wcPlayerSaveBar{min-height:50px;margin-bottom:8px;padding:5px;}
      #modal.worldcupMode .modalCard{width:96vw !important;height:94vh !important;}
      #modal.worldcupMode .modalBody{padding:10px !important;}
      #modal.worldcupMode .wcEventBody{gap:8px !important;}
      #modal.worldcupMode .wcEventBody>.row:first-child{gap:6px !important;}
      #modal.worldcupMode .wcEventBody>.row:first-child .chip{font-size:12px !important;padding:6px 9px !important;}
      #modal.worldcupMode .wcEventGrid{grid-template-columns:1fr;gap:10px;}
      #modal.worldcupMode .wcEventLeft{min-height:0;}
      #modal.worldcupMode .wcPickRow{grid-template-columns:minmax(170px,1fr) 96px 128px !important;gap:7px !important;padding:7px 9px !important;min-height:50px !important;}
      #modal.worldcupMode .wcPickRow .teamName{font-size:14px !important;line-height:1.15 !important;}
      #modal.worldcupMode .wcPickRow .resultPill{font-size:12px !important;padding:5px 7px !important;}
      #modal.worldcupMode .wcPickRow .scoreInput{width:34px !important;height:26px !important;font-size:13px !important;}
      #modal.worldcupMode .wcBottomActions{min-height:52px;padding:6px;gap:6px;}
      #modal.worldcupMode .wcAdminButtons .wcBtnImg img{height:38px !important;max-width:126px !important;}
      #modal.worldcupMode .wcAdminButtons .btn{min-height:32px !important;padding:5px 10px !important;font-size:12px !important;}
    }

    /* v2096: EVENT MŚ mobile/landscape fix - przywrócone przewijanie bez nachodzenia przycisków */
    @media (max-width:980px), (max-height:620px){
      #modal.worldcupMode .modalCard{height:94vh !important;max-height:94vh !important;overflow:hidden !important;}
      #modal.worldcupMode .modalBody{overflow-y:auto !important;overflow-x:hidden !important;-webkit-overflow-scrolling:touch !important;min-height:0 !important;}
      #modal.worldcupMode .wcEventBody{height:auto !important;min-height:100% !important;overflow:visible !important;display:flex !important;flex-direction:column !important;}
      #modal.worldcupMode .wcEventGrid{display:flex !important;flex-direction:column !important;overflow:visible !important;min-height:0 !important;flex:0 0 auto !important;}
      #modal.worldcupMode .wcEventLeft{display:flex !important;flex-direction:column !important;overflow:visible !important;min-height:0 !important;flex:0 0 auto !important;}
      #modal.worldcupMode #wcMatchesList{overflow:visible !important;max-height:none !important;min-height:0 !important;padding-bottom:8px !important;}
      #modal.worldcupMode .wcBottomActions{position:relative !important;z-index:5 !important;flex:0 0 auto !important;margin-top:10px !important;}
      #modal.worldcupMode .wcTopAdminButtons{position:relative !important;z-index:6 !important;}
      #modal.worldcupMode #wcResultsBtn{display:inline-flex !important;visibility:visible !important;}
      #modal.worldcupMode .wcEventGrid > .col{overflow:visible !important;flex:0 0 auto !important;}
      #modal.worldcupMode #wcRankingWrap{max-height:none !important;overflow:visible !important;}
    }
    @media (max-height:520px){
      #modal.worldcupMode .wcEventBody>.row:first-child{flex:0 0 auto !important;}
      #modal.worldcupMode .wcEventBody>.row:first-child .wcBtnImg img{height:36px !important;max-width:130px !important;}
      #modal.worldcupMode .wcEventLeft{padding:10px !important;}
      #modal.worldcupMode #wcMatchesList{overflow:visible !important;}
      #modal.worldcupMode .wcBottomActions{min-height:46px !important;}
      #modal.worldcupMode .wcAdminButtons .wcBtnImg img{height:34px !important;max-width:116px !important;}
    }


    /* v2097: EVENT MŚ - przewijanie całego okna i widoczny pasek przycisków */
    #modal.worldcupMode .modalCard{overflow:hidden !important;}
    #modal.worldcupMode .modalBody{overflow-y:auto !important;overflow-x:hidden !important;-webkit-overflow-scrolling:touch !important;}
    #modal.worldcupMode .wcEventBody,#modal.worldcupMode .wcEventGrid,#modal.worldcupMode .wcEventLeft{overflow:visible !important;height:auto !important;}
    #modal.worldcupMode .wcBottomActions{display:flex !important;visibility:visible !important;position:sticky !important;top:0 !important;z-index:50 !important;}
    #modal.worldcupMode #wcSavePicksBtn,#modal.worldcupMode #wcResultsBtn,#modal.worldcupMode #wcAddRoundBtn,#modal.worldcupMode #wcEndRoundBtn,#modal.worldcupMode #wcEndEventBtn{visibility:visible !important;}
    @media (max-width:980px), (max-height:620px){
      #modal.worldcupMode .modalCard{width:96vw !important;height:94vh !important;max-height:94vh !important;}
      #modal.worldcupMode .modalBody{padding:8px !important;overflow-y:auto !important;}
      #modal.worldcupMode .wcEventGrid{display:flex !important;flex-direction:column !important;}
      #modal.worldcupMode .wcBottomActions{top:0 !important;margin-bottom:8px !important;min-height:46px !important;padding:5px !important;gap:5px !important;}
      #modal.worldcupMode .wcAdminButtons .wcBtnImg img{height:34px !important;max-width:116px !important;}
      #modal.worldcupMode .wcAdminButtons .btn{min-height:30px !important;padding:5px 9px !important;font-size:12px !important;}
    }

    @media (max-height:520px){
      #modal.worldcupMode .modalCard{height:96vh !important;}
      #modal.worldcupMode .modalBody{padding:8px !important;}
      #modal.worldcupMode .wcEventBody{gap:6px !important;}
      #modal.worldcupMode .wcEventGrid{gap:8px;}
      #modal.worldcupMode .wcEventLeft{padding:10px !important;}
      #modal.worldcupMode .wcEventLeft>.title{font-size:18px !important;margin-bottom:6px !important;}
      #modal.worldcupMode .wcDeadlineBox{display:flex !important;min-height:32px !important;margin-top:5px !important;padding:5px 8px !important;font-size:11px !important;}
      #modal.worldcupMode .wcPickRow{min-height:46px !important;padding:6px 8px !important;}
      #modal.worldcupMode .wcBottomActions{min-height:48px;margin-top:6px;}
      #modal.worldcupMode .wcAdminButtons .wcBtnImg img{height:34px !important;max-width:116px !important;}
      #modal.worldcupMode .wcAdminButtons .btn{min-height:30px !important;font-size:12px !important;}
    }


    /* v2101: EVENT MŚ - własna klawiatura cyfr tylko na telefonach, w górnym pasku */
    #modal.worldcupMode .wcMobileKeypad{display:none;}
    @media (hover:none) and (pointer:coarse), (max-width:980px){
      #modal.worldcupMode .modalHead{display:flex !important;align-items:center !important;gap:10px !important;}
      #modal.worldcupMode .wcMobileKeypad{
        margin-left:auto;display:none;align-items:center;justify-content:center;gap:7px;flex-wrap:nowrap;
        width:min(760px,72vw);min-height:48px;padding:6px 12px;border-radius:18px;
        border:2px solid rgba(16,210,95,.82);background:rgba(4,23,55,.76);
        box-shadow:0 0 18px rgba(16,210,95,.22), inset 0 0 0 1px rgba(255,255,255,.06);
        backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);z-index:120;pointer-events:auto;
      }
      #modal.worldcupMode .wcMobileKeypad.show{display:flex !important;}
      #modal.worldcupMode .wcMobileKey{
        min-width:34px;height:34px;padding:0 8px;border-radius:12px;border:1px solid rgba(255,255,255,.18);
        background:rgba(255,255,255,.10);color:#fff;font-weight:1000;font-size:18px;line-height:1;
        box-shadow:inset 0 0 0 1px rgba(255,255,255,.05), 0 5px 12px rgba(0,0,0,.24);
      }
      #modal.worldcupMode .wcMobileKeyBack{min-width:42px;background:rgba(255,180,35,.20);border-color:rgba(255,205,90,.55);}
      #modal.worldcupMode .wcMobileKeyClose{min-width:42px;background:rgba(255,55,80,.22);border-color:rgba(255,95,115,.55);}
      #modal.worldcupMode input.wcMobileNoNativeKeyboard{caret-color:transparent;}
      #modal.worldcupMode input.wcScoreActiveInput{
        border-color:rgba(60,220,120,.92) !important;
        box-shadow:0 0 0 2px rgba(60,220,120,.18), inset 0 0 0 1px rgba(255,255,255,.08) !important;
        background-image:linear-gradient(rgba(255,255,255,.96), rgba(255,255,255,.96));
        background-size:2px 62%;
        background-repeat:no-repeat;
        background-position:calc(100% - 8px) 50%;
        animation:wcScoreCaretBlink 1s steps(2,start) infinite;
      }
      @keyframes wcScoreCaretBlink{50%{background-size:0 62%;}}
    }
    @media (hover:none) and (pointer:coarse) and (max-width:620px){
      #modal.worldcupMode .wcMobileKeypad{width:100%;order:5;margin-left:0;gap:5px;padding:5px 7px;}
      #modal.worldcupMode .wcMobileKey{min-width:28px;height:30px;font-size:16px;border-radius:10px;padding:0 6px;}
      #modal.worldcupMode .wcMobileKeyBack,#modal.worldcupMode .wcMobileKeyClose{min-width:34px;}
    }


    /* v2103: EVENT MŚ - tylko telefon: Ranking MŚ i Gracze MŚ na jednym poziomie */
    @media (hover:none) and (pointer:coarse) and (orientation:landscape), (max-width:980px) and (max-height:620px){
      #modal.worldcupMode .wcEventRight{
        display:grid !important;
        grid-template-columns:1fr 1fr !important;
        gap:10px !important;
        align-items:start !important;
      }
      #modal.worldcupMode .wcEventRight > .panel{
        min-width:0 !important;
        height:auto !important;
        margin:0 !important;
      }
      #modal.worldcupMode .wcEventRight > .panel .title{
        font-size:20px !important;
        margin-bottom:8px !important;
      }
      #modal.worldcupMode #wcPlayersList{
        min-height:0 !important;
        max-height:260px !important;
      }
      #modal.worldcupMode #wcRankingWrap{
        max-height:260px !important;
        overflow:auto !important;
      }
    }
    @media (hover:none) and (pointer:coarse) and (max-width:620px) and (orientation:portrait){
      #modal.worldcupMode .wcEventRight{
        display:flex !important;
        flex-direction:column !important;
      }
    }

    /* v1009: trzy główne panele Eventu — TOP 3 / mecze / gracze */
    #modal.worldcupMode .modalCard{width:min(1500px,97vw) !important;}
    #modal.worldcupMode .wcEventGrid{
      display:grid !important;
      grid-template-columns:minmax(245px,.72fr) minmax(540px,1.55fr) minmax(300px,.88fr) !important;
      gap:14px !important;align-items:stretch !important;
    }
    #modal.worldcupMode .wcEventSummary,
    #modal.worldcupMode .wcEventCenter,
    #modal.worldcupMode .wcEventPlayersPanel{min-width:0;}
    #modal.worldcupMode .wcEventSummary{display:flex;flex-direction:column;gap:14px;}
    #modal.worldcupMode .wcEventCenter{display:flex;flex-direction:column;}
    #modal.worldcupMode .wcEventPlayersPanel{display:flex !important;flex-direction:column !important;padding:16px !important;}
    #modal.worldcupMode .wcEventPlayersPanel #wcPlayersList{flex:1 1 auto;min-height:390px;max-height:570px;overflow:auto;}
    #modal.worldcupMode .wcTop3Card{padding:14px;border-radius:20px;overflow:hidden;}
    #modal.worldcupMode .wcTop3Head{display:flex;align-items:flex-start;justify-content:space-between;gap:10px;margin-bottom:10px;}
    #modal.worldcupMode .wcTop3Title{font-size:19px;line-height:1.08;font-weight:1000;letter-spacing:.2px;}
    #modal.worldcupMode .wcTop3Sub{margin-top:4px;font-size:11px;line-height:1.25;color:rgba(225,238,255,.7);font-weight:800;}
    #modal.worldcupMode .wcTop3Pulse{width:10px;height:10px;flex:0 0 10px;margin-top:4px;border-radius:50%;background:#4de7ff;box-shadow:0 0 0 4px rgba(77,231,255,.11),0 0 14px rgba(77,231,255,.75);}
    #modal.worldcupMode .wcRoundTop3Card .wcTop3Pulse{background:#65ff9a;box-shadow:0 0 0 4px rgba(101,255,154,.10),0 0 14px rgba(101,255,154,.68);}
    #modal.worldcupMode .wcTop3List{display:flex;flex-direction:column;gap:7px;min-height:126px;}
    #modal.worldcupMode .wcTop3Row{display:grid;grid-template-columns:32px minmax(0,1fr) auto;align-items:center;gap:8px;min-height:36px;padding:5px 8px;border-radius:12px;border:1px solid rgba(255,255,255,.09);background:rgba(0,0,0,.16);}
    #modal.worldcupMode .wcTop3Place{width:25px;height:25px;display:flex;align-items:center;justify-content:center;border-radius:9px;font-size:12px;font-weight:1000;background:rgba(73,139,218,.32);border:1px solid rgba(117,191,255,.28);}
    #modal.worldcupMode .wcTop3Row[data-place="1"] .wcTop3Place{color:#1b1400;background:linear-gradient(180deg,#ffe780,#e8ad27);border-color:#fff0a8;box-shadow:0 0 13px rgba(255,202,55,.25);}
    #modal.worldcupMode .wcTop3Row[data-place="2"] .wcTop3Place{color:#17202c;background:linear-gradient(180deg,#eef5ff,#aab8c9);border-color:#f6fbff;}
    #modal.worldcupMode .wcTop3Row[data-place="3"] .wcTop3Place{color:#281306;background:linear-gradient(180deg,#f1b178,#ad6437);border-color:#ffc496;}
    #modal.worldcupMode .wcTop3Nick{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:13px;font-weight:1000;}
    #modal.worldcupMode .wcTop3Points{white-space:nowrap;font-size:12px;font-weight:1000;color:#d9ebff;}
    #modal.worldcupMode .wcTop3Empty{min-height:110px;display:flex;align-items:center;justify-content:center;padding:12px;text-align:center;color:rgba(226,238,255,.68);font-size:12px;font-weight:850;line-height:1.35;}
    #modal.worldcupMode .wcEventTablePanel{padding:12px;display:flex;align-items:center;justify-content:center;}
    #modal.worldcupMode .wcEventTableBtn{width:100% !important;min-height:46px !important;}
    #modal.worldcupMode .wcEventCenter>.title,
    #modal.worldcupMode .wcEventPlayersPanel>.title{font-size:22px !important;}
    #modal.worldcupMode .wcMaxMatchesLabel{font-size:11px;font-weight:850;color:rgba(218,234,255,.66);white-space:nowrap;}
    #modal.worldcupMode #wcMatchesList{max-height:none !important;overflow:visible !important;}
    #modal.worldcupMode .wcEventFullTableWrap{max-height:min(570px,65vh);overflow:auto;border:1px solid rgba(255,255,255,.12);border-radius:18px;background:rgba(0,0,0,.12);}
    #modal.worldcupMode .wcEventFullTable{width:100%;border-collapse:collapse;}
    #modal.worldcupMode .wcEventFullTable th{position:sticky;top:0;z-index:2;background:rgba(8,34,75,.98);}
    #modal.worldcupMode .wcEventFullTable th,#modal.worldcupMode .wcEventFullTable td{padding:12px 14px;text-align:left;border-bottom:1px solid rgba(255,255,255,.09);}
    #modal.worldcupMode .wcEventFullTable td:last-child,#modal.worldcupMode .wcEventFullTable th:last-child{text-align:center;}
    #modal.worldcupMode .wcEventFullTablePlace{font-weight:1000;}
    #modal.worldcupMode .wcEventFullTablePlayer{font-weight:950;}
    #modal.worldcupMode .wcEventFullTablePoints{font-weight:1000;}

    @media (max-width:1180px) and (min-width:981px){
      #modal.worldcupMode .wcEventGrid{grid-template-columns:minmax(220px,.68fr) minmax(470px,1.45fr) minmax(260px,.82fr) !important;gap:10px !important;}
      #modal.worldcupMode .wcTop3Card{padding:11px;}
      #modal.worldcupMode .wcTop3Title{font-size:17px;}
      #modal.worldcupMode .wcTop3Nick{font-size:12px;}
    }
    @media (max-width:980px), (max-height:620px){
      #modal.worldcupMode .wcEventGrid{display:flex !important;flex-direction:column !important;}
      #modal.worldcupMode .wcEventCenter{order:1;}
      #modal.worldcupMode .wcEventSummary{order:2;display:grid !important;grid-template-columns:1fr 1fr !important;gap:10px !important;}
      #modal.worldcupMode .wcEventTablePanel{grid-column:1/-1;}
      #modal.worldcupMode .wcEventPlayersPanel{order:3;display:flex !important;flex-direction:column !important;}
      #modal.worldcupMode .wcEventPlayersPanel #wcPlayersList{min-height:160px;max-height:320px;}
      #modal.worldcupMode .wcTop3List{min-height:104px;}
      #modal.worldcupMode .wcTop3Empty{min-height:90px;}
    }
    @media (max-width:620px){
      #modal.worldcupMode .wcEventSummary{display:flex !important;flex-direction:column !important;}
      #modal.worldcupMode .wcEventTablePanel{width:100%;}
      #modal.worldcupMode .wcEventCenter>.title,#modal.worldcupMode .wcEventPlayersPanel>.title{font-size:19px !important;}
    }

    /* v1012: stały dół panelu meczów oraz przestrzeń zaprojektowana pod maksymalnie 10 spotkań. */
    #modal.worldcupMode .wcEventCenter{
      overflow:hidden !important;
    }
    #modal.worldcupMode .wcEventCenter .wcMatchesHeader{
      flex:0 0 auto !important;
    }
    #modal.worldcupMode .wcEventCenter #wcMatchesList{
      flex:1 1 auto !important;
      min-height:0 !important;
      max-height:none !important;
      overflow-y:auto !important;
      overflow-x:hidden !important;
      gap:5px !important;
      padding-right:5px !important;
      padding-bottom:5px !important;
      scrollbar-width:thin;
      scrollbar-color:rgba(79,169,255,.72) rgba(0,0,0,.16);
    }
    #modal.worldcupMode .wcEventFooter{
      flex:0 0 auto !important;
      margin-top:auto !important;
    }
    #modal.worldcupMode .wcEventFooter .wcDeadlineBox{
      margin-top:8px !important;
    }
    #modal.worldcupMode .wcEventFooter .wcPlayerSaveBar{
      display:flex !important;
      min-height:58px !important;
      margin-top:8px !important;
      margin-bottom:0 !important;
    }
    #modal.worldcupMode .wcEventFooter #wcSavePicksBtn{
      transition:opacity .16s ease,visibility .16s ease,filter .16s ease !important;
    }
    @media (min-width:981px) and (min-height:621px){
      #modal.worldcupMode .wcEventGrid{
        height:clamp(500px,calc(94vh - 238px),575px) !important;
        min-height:500px !important;
      }
      #modal.worldcupMode .wcEventSummary,
      #modal.worldcupMode .wcEventCenter,
      #modal.worldcupMode .wcEventPlayersPanel{
        height:100% !important;
        min-height:0 !important;
      }
      #modal.worldcupMode .wcEventPlayersPanel #wcPlayersList{
        min-height:0 !important;
        max-height:none !important;
      }
      #modal.worldcupMode .wcEventSummary .wcEventTablePanel{
        margin-top:auto !important;
      }
      #modal.worldcupMode .wcPickRow{
        min-height:30px !important;
        padding:2px 6px !important;
        gap:4px !important;
        grid-template-columns:minmax(180px,1fr) 100px 146px !important;
      }
      #modal.worldcupMode .wcPickRow .teamName{
        font-size:12.5px !important;
        line-height:1.05 !important;
      }
      #modal.worldcupMode .wcPickRow .scoreInput{
        width:32px !important;
        height:25px !important;
        font-size:12px !important;
      }
      #modal.worldcupMode .wcPickRow .resultPill{
        padding:3px 5px !important;
        font-size:10.5px !important;
      }
    }
    @media (max-width:980px), (max-height:620px){
      #modal.worldcupMode .wcEventCenter{
        height:580px !important;
        min-height:580px !important;
        overflow:hidden !important;
      }
      #modal.worldcupMode .wcEventCenter #wcMatchesList{
        overflow-y:auto !important;
        overflow-x:hidden !important;
        max-height:none !important;
      }
      #modal.worldcupMode .wcEventFooter{
        margin-top:auto !important;
      }
    }


    /* v1016: układ paneli dopasowany wizualnie do głównego Typera. */
    #modal.worldcupMode .modalCard{
      width:min(1540px,98vw) !important;
      height:min(830px,96vh) !important;
      max-height:96vh !important;
      border-radius:26px !important;
      background:linear-gradient(180deg,rgba(5,20,48,.985),rgba(3,13,34,.985)) !important;
      box-shadow:0 24px 70px rgba(0,0,0,.62),inset 0 1px 0 rgba(255,255,255,.07) !important;
    }
    #modal.worldcupMode .modalBody{
      padding:9px 12px 12px !important;
    }
    #modal.worldcupMode .wcEventBody{
      gap:8px !important;
    }
    #modal.worldcupMode .wcEventStatusBar{
      width:100%;min-width:0;
      display:grid !important;
      grid-template-columns:minmax(300px,1.45fr) auto minmax(205px,.9fr) minmax(170px,.72fr) minmax(105px,.42fr) minmax(105px,.42fr);
      align-items:center !important;
      gap:8px !important;
      padding:9px 12px !important;
      border-radius:18px !important;
      border:1px solid rgba(91,154,229,.28) !important;
      background:linear-gradient(180deg,rgba(11,37,80,.92),rgba(5,23,55,.9)) !important;
      box-shadow:inset 0 1px 0 rgba(255,255,255,.045),0 8px 18px rgba(0,0,0,.16) !important;
    }
    #modal.worldcupMode .wcEventStatusBar>.chip{
      min-width:0 !important;
      min-height:46px !important;
      padding:8px 13px !important;
      justify-content:center !important;
      white-space:nowrap !important;
      border-radius:16px !important;
      background:rgba(3,17,43,.52) !important;
    }
    #modal.worldcupMode .wcEventStatusBar .wcEventDropdown{
      width:100% !important;
      min-width:0 !important;
      max-width:none !important;
      flex:none !important;
    }
    #modal.worldcupMode .wcEventStatusBar .wcQuickToggle,
    #modal.worldcupMode .wcEventStatusBar .wcEventStatusChip{
      min-height:46px !important;
      margin:0 !important;
    }
    #modal.worldcupMode .wcTopActionBar{
      margin:0 !important;
      padding:7px !important;
      gap:7px !important;
      border-radius:18px !important;
      border:1px solid rgba(91,154,229,.25) !important;
      background:linear-gradient(180deg,rgba(10,35,76,.88),rgba(4,20,49,.9)) !important;
      box-shadow:inset 0 1px 0 rgba(255,255,255,.04),0 7px 16px rgba(0,0,0,.14) !important;
    }
    #modal.worldcupMode .wcTopActionBar .wcBtnImg{
      min-height:42px !important;
      border-radius:13px !important;
    }
    #modal.worldcupMode .wcEventGrid{
      grid-template-columns:minmax(310px,.9fr) minmax(560px,1.72fr) minmax(325px,.96fr) !important;
      gap:10px !important;
      align-items:stretch !important;
    }
    #modal.worldcupMode .wcEventSummary,
    #modal.worldcupMode .wcEventCenter,
    #modal.worldcupMode .wcEventPlayersPanel{
      border-radius:20px !important;
      border:1px solid rgba(91,154,229,.28) !important;
      background:linear-gradient(180deg,rgba(9,31,70,.93),rgba(4,20,49,.94)) !important;
      box-shadow:inset 0 1px 0 rgba(255,255,255,.045),0 12px 26px rgba(0,0,0,.18) !important;
    }
    #modal.worldcupMode .wcEventSummary{
      display:grid !important;
      grid-template-rows:minmax(0,1fr) minmax(0,1fr) auto !important;
      gap:0 !important;
      padding:8px 10px 10px !important;
      overflow:hidden !important;
    }
    #modal.worldcupMode .wcEventSummary .wcTop3Card{
      min-height:0 !important;
      padding:11px 5px 10px !important;
      border:0 !important;
      border-radius:0 !important;
      background:transparent !important;
      box-shadow:none !important;
      overflow:hidden !important;
      display:flex !important;
      flex-direction:column !important;
    }
    #modal.worldcupMode .wcEventSummary .wcRoundTop3Card{
      border-top:1px solid rgba(125,176,235,.18) !important;
    }
    #modal.worldcupMode .wcEventSummary .wcTop3Head{
      margin-bottom:8px !important;
      padding:0 3px 7px !important;
      border-bottom:1px solid rgba(125,176,235,.12);
    }
    #modal.worldcupMode .wcEventSummary .wcTop3Title{
      font-size:15px !important;
      letter-spacing:.25px !important;
    }
    #modal.worldcupMode .wcEventSummary .wcTop3Sub{
      font-size:9.5px !important;
    }
    #modal.worldcupMode .wcEventSummary .wcTop3List{
      flex:1 1 auto !important;
      min-height:0 !important;
      gap:6px !important;
    }
    #modal.worldcupMode .wcEventSummary .wcTop3Row{
      min-height:38px !important;
      border-radius:11px !important;
      background:rgba(2,15,38,.48) !important;
      border-color:rgba(118,169,226,.16) !important;
    }
    #modal.worldcupMode .wcEventSummary .wcTop3Empty{
      min-height:0 !important;
      height:100% !important;
    }
    #modal.worldcupMode .wcEventTablePanel{
      margin-top:0 !important;
      padding:10px 2px 0 !important;
      border-top:1px solid rgba(125,176,235,.18) !important;
      background:transparent !important;
    }
    #modal.worldcupMode .wcEventTableBtn{
      min-height:48px !important;
      border-radius:14px !important;
    }
    #modal.worldcupMode .wcEventCenter{
      padding:0 !important;
      overflow:hidden !important;
    }
    #modal.worldcupMode .wcEventCenter .wcMatchesHeader{
      min-height:54px !important;
      margin:0 !important;
      padding:12px 14px !important;
      border-bottom:1px solid rgba(125,176,235,.18) !important;
      background:rgba(9,36,79,.44) !important;
    }
    #modal.worldcupMode .wcEventCenter .wcMatchesHeader .title{
      font-size:20px !important;
    }
    #modal.worldcupMode .wcEventCenter #wcMatchesList{
      margin:8px 8px 0 !important;
      padding:0 4px 5px 0 !important;
      gap:5px !important;
    }
    #modal.worldcupMode .wcEventCenter .wcPickRow{
      border-radius:11px !important;
      border-color:rgba(112,164,224,.17) !important;
      background:rgba(2,15,38,.46) !important;
    }
    #modal.worldcupMode .wcEventFooter{
      padding:0 8px 8px !important;
      background:linear-gradient(180deg,rgba(4,20,49,0),rgba(4,20,49,.88) 34%) !important;
    }
    #modal.worldcupMode .wcEventFooter .wcDeadlineBox{
      min-height:48px !important;
      margin-top:7px !important;
      border-radius:14px !important;
      border-color:rgba(87,155,232,.27) !important;
      background:rgba(6,31,69,.82) !important;
      color:#fff !important;
    }
    #modal.worldcupMode .wcEventFooter .wcPlayerSaveBar{
      min-height:58px !important;
      margin-top:7px !important;
      padding:6px !important;
      border-radius:14px !important;
      border-color:rgba(87,155,232,.24) !important;
      background:rgba(2,15,38,.62) !important;
    }
    #modal.worldcupMode .wcEventPlayersPanel{
      padding:0 !important;
      overflow:hidden !important;
    }
    #modal.worldcupMode .wcPlayersHeader{
      min-height:54px;
      display:flex;
      align-items:center;
      padding:12px 14px;
      border-bottom:1px solid rgba(125,176,235,.18);
      background:rgba(9,36,79,.44);
    }
    #modal.worldcupMode .wcPlayersHeader .title{
      font-size:20px !important;
    }
    #modal.worldcupMode .wcEventPlayersPanel #wcPlayersList{
      min-height:0 !important;
      max-height:none !important;
      padding:8px !important;
      gap:6px !important;
      overflow-y:auto !important;
    }
    #modal.worldcupMode .wcEventPlayersPanel #wcPlayersList>*{
      border-radius:12px !important;
      background:rgba(2,15,38,.46) !important;
      border-color:rgba(112,164,224,.17) !important;
    }
    @media (min-width:981px) and (min-height:621px){
      #modal.worldcupMode .wcEventGrid{
        height:clamp(510px,calc(96vh - 220px),590px) !important;
        min-height:510px !important;
      }
    }
    @media (max-width:1260px) and (min-width:981px){
      #modal.worldcupMode .wcEventStatusBar{
        grid-template-columns:minmax(270px,1.25fr) auto minmax(185px,.85fr) minmax(150px,.7fr) 96px 96px;
        gap:6px !important;
        padding:8px !important;
      }
      #modal.worldcupMode .wcEventGrid{
        grid-template-columns:minmax(270px,.82fr) minmax(500px,1.55fr) minmax(285px,.88fr) !important;
        gap:8px !important;
      }
    }
    @media (max-width:980px), (max-height:620px){
      #modal.worldcupMode .wcEventStatusBar{
        display:flex !important;
        flex-wrap:wrap !important;
      }
      #modal.worldcupMode .wcEventStatusBar .wcEventDropdown{
        flex:1 1 100% !important;
      }
      #modal.worldcupMode .wcEventGrid{
        display:flex !important;
        flex-direction:column !important;
      }
      #modal.worldcupMode .wcEventCenter{order:1 !important;}
      #modal.worldcupMode .wcEventSummary{order:2 !important;display:grid !important;grid-template-columns:1fr 1fr !important;grid-template-rows:auto auto !important;gap:8px !important;}
      #modal.worldcupMode .wcEventSummary .wcRoundTop3Card{border-top:0 !important;border-left:1px solid rgba(125,176,235,.18) !important;}
      #modal.worldcupMode .wcEventTablePanel{grid-column:1/-1 !important;}
      #modal.worldcupMode .wcEventPlayersPanel{order:3 !important;min-height:260px !important;}
    }
    @media (max-width:620px){
      #modal.worldcupMode .modalBody{padding:6px !important;}
      #modal.worldcupMode .wcEventSummary{display:flex !important;flex-direction:column !important;}
      #modal.worldcupMode .wcEventSummary .wcRoundTop3Card{border-left:0 !important;border-top:1px solid rgba(125,176,235,.18) !important;}
      #modal.worldcupMode .wcEventCenter .wcMatchesHeader .title,
      #modal.worldcupMode .wcPlayersHeader .title{font-size:17px !important;}
    }

    /* v1017: wyłącznie telefon — kompaktowe panele Eventów bez pustych przestrzeni.
       Całe okno przewija się pionowo; poprawny układ komputerowy pozostaje bez zmian. */
    @media (max-width:980px){
      #modal.worldcupMode .modalCard{
        width:100vw !important;
        height:100dvh !important;
        max-height:100dvh !important;
        border-radius:0 !important;
        overflow:hidden !important;
      }
      #modal.worldcupMode .modalHead{
        min-height:42px !important;
        padding:5px 8px !important;
      }
      #modal.worldcupMode .modalBody{
        padding:5px !important;
        overflow-y:auto !important;
        overflow-x:hidden !important;
        overscroll-behavior-y:contain !important;
        -webkit-overflow-scrolling:touch !important;
      }
      #modal.worldcupMode .wcEventBody{
        height:auto !important;
        min-height:0 !important;
        gap:5px !important;
        overflow:visible !important;
      }
      #modal.worldcupMode .wcEventStatusBar{
        display:grid !important;
        grid-template-columns:repeat(2,minmax(0,1fr)) !important;
        gap:5px !important;
        padding:5px !important;
        border-radius:14px !important;
      }
      #modal.worldcupMode .wcEventStatusBar .wcEventDropdown{
        grid-column:1 / -1 !important;
        width:100% !important;
      }
      #modal.worldcupMode .wcEventStatusBar>.chip,
      #modal.worldcupMode .wcEventStatusBar .wcQuickToggle,
      #modal.worldcupMode .wcEventStatusBar .wcEventStatusChip{
        min-height:36px !important;
        height:auto !important;
        padding:5px 8px !important;
        border-radius:12px !important;
        font-size:11px !important;
      }
      #modal.worldcupMode .wcEventDropdownButton{
        min-height:40px !important;
        padding:5px 7px 5px 11px !important;
        border-radius:13px !important;
      }
      #modal.worldcupMode .wcTopActionBar{
        grid-template-columns:repeat(4,minmax(0,1fr)) !important;
        gap:4px !important;
        padding:4px !important;
        border-radius:14px !important;
      }
      #modal.worldcupMode .wcTopActionBar .wcBtnImg{
        min-height:36px !important;
        padding:4px 3px !important;
        border-radius:10px !important;
        font-size:9.5px !important;
        line-height:1 !important;
      }
      #modal.worldcupMode .wcEventGrid{
        display:flex !important;
        flex-direction:column !important;
        height:auto !important;
        min-height:0 !important;
        gap:5px !important;
        overflow:visible !important;
      }
      #modal.worldcupMode .wcEventCenter{
        order:1 !important;
        height:auto !important;
        min-height:0 !important;
        max-height:none !important;
        overflow:hidden !important;
      }
      #modal.worldcupMode .wcEventCenter .wcMatchesHeader{
        min-height:42px !important;
        padding:8px 9px !important;
      }
      #modal.worldcupMode .wcEventCenter .wcMatchesHeader .title{
        font-size:16px !important;
      }
      #modal.worldcupMode .wcEventCenter #wcMatchesList{
        height:auto !important;
        min-height:0 !important;
        max-height:none !important;
        margin:4px 4px 0 !important;
        padding:0 2px 2px 0 !important;
        gap:4px !important;
        overflow:visible !important;
      }
      #modal.worldcupMode .wcEventCenter .wcPickRow{
        min-height:40px !important;
        padding:4px 5px !important;
        gap:4px !important;
        grid-template-columns:minmax(0,1fr) 82px minmax(0,1fr) !important;
      }
      #modal.worldcupMode .wcEventCenter .wcPickRow .teamName{
        font-size:11.5px !important;
        line-height:1.05 !important;
        white-space:nowrap !important;
        overflow:hidden !important;
        text-overflow:ellipsis !important;
      }
      #modal.worldcupMode .wcEventCenter .wcPickRow .scoreInput{
        width:29px !important;
        height:24px !important;
        font-size:11px !important;
      }
      #modal.worldcupMode .wcEventCenter .wcPickRow .resultPill{
        padding:3px 4px !important;
        font-size:9.5px !important;
      }
      #modal.worldcupMode .wcEventFooter{
        margin-top:0 !important;
        padding:0 4px 4px !important;
        background:transparent !important;
      }
      #modal.worldcupMode .wcEventFooter .wcDeadlineBox{
        min-height:38px !important;
        margin-top:4px !important;
        padding:5px 8px !important;
        border-radius:11px !important;
        font-size:11px !important;
      }
      #modal.worldcupMode .wcEventFooter .wcPlayerSaveBar{
        min-height:44px !important;
        margin-top:4px !important;
        padding:4px !important;
        border-radius:11px !important;
      }
      #modal.worldcupMode .wcEventSummary{
        order:2 !important;
        height:auto !important;
        min-height:0 !important;
        max-height:none !important;
        display:grid !important;
        grid-template-columns:repeat(2,minmax(0,1fr)) !important;
        grid-template-rows:auto auto !important;
        gap:5px !important;
        padding:5px !important;
        overflow:visible !important;
      }
      #modal.worldcupMode .wcEventSummary .wcTop3Card{
        min-height:0 !important;
        height:auto !important;
        padding:6px !important;
        border:1px solid rgba(125,176,235,.15) !important;
        border-radius:12px !important;
      }
      #modal.worldcupMode .wcEventSummary .wcRoundTop3Card{
        border-top:1px solid rgba(125,176,235,.15) !important;
        border-left:1px solid rgba(125,176,235,.15) !important;
      }
      #modal.worldcupMode .wcEventSummary .wcTop3Head{
        margin-bottom:5px !important;
        padding:0 1px 4px !important;
      }
      #modal.worldcupMode .wcEventSummary .wcTop3Title{
        font-size:13px !important;
      }
      #modal.worldcupMode .wcEventSummary .wcTop3Sub{
        font-size:8.5px !important;
      }
      #modal.worldcupMode .wcEventSummary .wcTop3List{
        flex:none !important;
        height:auto !important;
        min-height:0 !important;
        gap:4px !important;
      }
      #modal.worldcupMode .wcEventSummary .wcTop3Row{
        min-height:32px !important;
        padding:4px 6px !important;
        border-radius:9px !important;
      }
      #modal.worldcupMode .wcEventSummary .wcTop3Empty{
        height:auto !important;
        min-height:44px !important;
        padding:8px 4px !important;
      }
      #modal.worldcupMode .wcEventTablePanel{
        grid-column:1 / -1 !important;
        margin:0 !important;
        padding:5px 0 0 !important;
      }
      #modal.worldcupMode .wcEventTableBtn{
        min-height:40px !important;
        border-radius:11px !important;
      }
      #modal.worldcupMode .wcEventPlayersPanel{
        order:3 !important;
        height:auto !important;
        min-height:0 !important;
        max-height:none !important;
        overflow:hidden !important;
      }
      #modal.worldcupMode .wcPlayersHeader{
        min-height:42px !important;
        padding:8px 9px !important;
      }
      #modal.worldcupMode .wcPlayersHeader .title{
        font-size:16px !important;
      }
      #modal.worldcupMode .wcEventPlayersPanel #wcPlayersList{
        height:auto !important;
        min-height:0 !important;
        max-height:260px !important;
        padding:5px !important;
        gap:4px !important;
        overflow-y:auto !important;
        overflow-x:hidden !important;
        -webkit-overflow-scrolling:touch !important;
      }
    }
    @media (max-width:620px){
      #modal.worldcupMode .wcTopActionBar{
        grid-template-columns:repeat(2,minmax(0,1fr)) !important;
      }
      #modal.worldcupMode .wcEventSummary{
        display:flex !important;
        flex-direction:column !important;
      }
      #modal.worldcupMode .wcEventSummary .wcRoundTop3Card{
        border-left:1px solid rgba(125,176,235,.15) !important;
      }
      #modal.worldcupMode .wcEventCenter .wcPickRow{
        grid-template-columns:minmax(0,1fr) 74px minmax(0,1fr) !important;
      }
      #modal.worldcupMode .wcEventPlayersPanel #wcPlayersList{
        max-height:300px !important;
      }
    }
    @media (max-width:980px) and (orientation:landscape){
      #modal.worldcupMode .wcEventStatusBar{
        grid-template-columns:minmax(220px,1.35fr) auto repeat(4,minmax(86px,.55fr)) !important;
      }
      #modal.worldcupMode .wcEventStatusBar .wcEventDropdown{
        grid-column:auto !important;
      }
      #modal.worldcupMode .wcEventPlayersPanel #wcPlayersList{
        max-height:220px !important;
      }
    }

    /* v1018: telefon — strefa typowania 60% oraz gracze pokoju 40% obok meczów. */
    @media (max-width:980px){
      #modal.worldcupMode .wcEventGrid{
        display:grid !important;
        grid-template-columns:minmax(0,3fr) minmax(128px,2fr) !important;
        grid-template-rows:auto auto !important;
        gap:5px !important;
        align-items:stretch !important;
      }
      #modal.worldcupMode .wcEventCenter{
        grid-column:1 !important;
        grid-row:1 !important;
        order:initial !important;
        min-width:0 !important;
        align-self:stretch !important;
      }
      #modal.worldcupMode .wcEventPlayersPanel{
        grid-column:2 !important;
        grid-row:1 !important;
        order:initial !important;
        min-width:0 !important;
        min-height:0 !important;
        height:auto !important;
        max-height:none !important;
        align-self:stretch !important;
        contain:size layout !important;
      }
      #modal.worldcupMode .wcEventSummary{
        grid-column:1 / -1 !important;
        grid-row:2 !important;
        order:initial !important;
      }
      #modal.worldcupMode .wcMatchesTitleEvent,
      #modal.worldcupMode .wcPlayersTitleEvent{
        display:none !important;
      }
      #modal.worldcupMode .wcEventPlayersPanel #wcPlayersList{
        flex:1 1 auto !important;
        min-height:0 !important;
        height:auto !important;
        max-height:none !important;
        overflow-y:auto !important;
        overflow-x:hidden !important;
      }
      #modal.worldcupMode .wcEventPlayersPanel .playerRow{
        min-width:0 !important;
        padding:5px 6px !important;
        gap:5px !important;
        font-size:11px !important;
      }
      #modal.worldcupMode .wcEventPlayersPanel .playerRow > div:first-child{
        gap:5px !important;
        min-width:0 !important;
      }
      #modal.worldcupMode .wcEventPlayersPanel .playerRow > .row{
        gap:3px !important;
        flex:0 0 auto !important;
      }
      #modal.worldcupMode .wcEventPlayersPanel .eyeBtn{
        width:27px !important;
        height:24px !important;
        border-radius:8px !important;
        font-size:11px !important;
      }
      #modal.worldcupMode .wcEventPlayersPanel .badge{
        padding:3px 5px !important;
        border-radius:8px !important;
        font-size:8px !important;
      }
    }
    @media (max-width:620px){
      #modal.worldcupMode .wcEventGrid{
        grid-template-columns:minmax(0,3fr) minmax(112px,2fr) !important;
        gap:4px !important;
      }
      #modal.worldcupMode .wcMaxMatchesLabel{
        display:none !important;
      }
      #modal.worldcupMode .wcEventCenter .wcMatchesHeader,
      #modal.worldcupMode .wcPlayersHeader{
        min-height:38px !important;
        padding:6px !important;
      }
      #modal.worldcupMode .wcEventCenter .wcMatchesHeader .title,
      #modal.worldcupMode .wcPlayersHeader .title{
        font-size:13px !important;
      }
      #modal.worldcupMode .wcEventCenter .wcPickRow{
        grid-template-columns:minmax(0,1fr) 62px minmax(54px,.78fr) !important;
        padding:4px !important;
      }
      #modal.worldcupMode .wcEventCenter .wcPickRow .teamName{
        font-size:10px !important;
      }
      #modal.worldcupMode .wcEventCenter .wcPickRow .scoreInput{
        width:24px !important;
        height:23px !important;
        padding:2px !important;
      }
      #modal.worldcupMode .wcEventCenter .wcPickRow .resultPill{
        margin-left:0 !important;
        padding:3px !important;
        font-size:8px !important;
        overflow:hidden !important;
        text-overflow:ellipsis !important;
      }
      #modal.worldcupMode .wcEventPlayersPanel #wcPlayersList{
        padding:4px !important;
        gap:3px !important;
      }
      #modal.worldcupMode .wcEventPlayersPanel .playerRow{
        padding:4px !important;
        gap:3px !important;
        font-size:9px !important;
      }
      #modal.worldcupMode .wcEventPlayersPanel .playerRow > .row{
        gap:2px !important;
      }
      #modal.worldcupMode .wcEventPlayersPanel .eyeBtn{
        width:23px !important;
        height:21px !important;
        font-size:9px !important;
      }
      #modal.worldcupMode .wcEventPlayersPanel .badge{
        display:none !important;
      }
    }

    /* v1021: fixed viewport, compact match cards and mobile tabs.
       Only the main Event shell is affected; editor/results dialogs keep their own layout. */
    #modal.worldcupMode:has(.wcEventBody) .modalCard {
      width:100%!important;height:100%!important;max-height:100%!important;min-height:0!important;
    }
    #app:has(#modal.active.worldcupMode .wcEventBody) {position:fixed!important;inset:0!important;width:100%!important;height:100dvh!important;min-height:0!important;padding:0!important;overflow:hidden!important;}
    #app:has(#modal.active.worldcupMode .wcEventBody) .frame {width:100%!important;height:100%!important;max-width:none!important;max-height:none!important;min-height:0!important;border-radius:0!important;}
    #modal.worldcupMode:has(.wcEventBody) {inset:0!important;}
    #modal.worldcupMode:has(.wcEventBody) .modalHead {flex:0 0 auto!important;min-height:34px!important;padding:4px 10px!important;flex-wrap:wrap!important;gap:4px!important;}
    #modal.worldcupMode:has(.wcEventBody) #modalTitle {font-size:14px!important;padding:4px 8px!important;max-width:100%!important;white-space:normal!important;}
    #modal.worldcupMode:has(.wcEventBody) .modalBody {overflow:hidden!important;padding:5px!important;flex:1 1 0!important;min-height:0!important;}
    #modal.worldcupMode .wcEventBody[data-event-tab] {height:100%!important;min-height:0!important;max-height:100%!important;gap:4px!important;overflow:hidden!important;}
    #modal.worldcupMode .wcEventBody .wcEventStatusBar {display:grid!important;grid-template-columns:minmax(0,1.8fr) minmax(0,.9fr) repeat(4,minmax(0,1fr))!important;gap:4px!important;padding:4px!important;flex:0 0 auto!important;overflow:visible!important;}
    #modal.worldcupMode .wcEventBody .wcEventStatusBar > .chip {min-height:31px!important;padding:4px 6px!important;font-size:12px!important;overflow:hidden!important;text-overflow:ellipsis!important;display:block!important;text-align:center!important;}
    #modal.worldcupMode .wcEventBody .wcEventDropdown {grid-column:auto!important;}
    #modal.worldcupMode .wcEventBody .wcEventDropdownButton {min-height:34px!important;padding:4px 6px!important;gap:5px!important;font-size:13px!important;border-radius:10px!important;}
    #modal.worldcupMode .wcEventBody .wcEventDropdownChevron {height:23px;width:23px;}
    #modal.worldcupMode .wcEventBody .wcQuickToggle {position:relative;display:flex;align-items:center;justify-content:center;gap:5px;min-width:0;min-height:34px!important;padding:3px 5px!important;border:1px solid #326498;border-radius:10px!important;background:#102b4b;cursor:pointer;font-size:10px!important;font-weight:900;color:#fff;}
    #modal.worldcupMode .wcEventBody .wcQuickToggleInput {position:absolute;inset:0;opacity:0;width:100%;height:100%;margin:0;cursor:pointer;z-index:1;}
    #modal.worldcupMode .wcEventBody .wcQuickToggleTrack {display:block;position:relative;width:30px;height:17px;border-radius:12px;background:#546478;flex:0 0 30px;}
    #modal.worldcupMode .wcEventBody .wcQuickToggleKnob {position:absolute;left:2px;top:2px;width:13px;height:13px;background:#fff;border-radius:50%;transition:transform .15s;}
    #modal.worldcupMode .wcEventBody .wcQuickToggleInput:checked + .wcQuickToggleTrack {background:#149b51;}
    #modal.worldcupMode .wcEventBody .wcQuickToggleInput:checked + .wcQuickToggleTrack .wcQuickToggleKnob {transform:translateX(13px);}
    #modal.worldcupMode .wcEventBody .wcQuickToggleInput:focus-visible + .wcQuickToggleTrack {outline:2px solid #a8d7ff;}
    #modal.worldcupMode .wcEventBody .wcTopActionBar {display:flex!important;flex-wrap:wrap!important;gap:4px!important;padding:4px!important;max-width:none!important;margin:0!important;flex:0 0 auto!important;}
    #modal.worldcupMode .wcEventBody .wcTopActionBar.playerOnly .wcTopAdminButtons {display:none!important;}
    #modal.worldcupMode .wcEventBody .wcTopActionBar .wcBtnImg {flex:1 1 0!important;width:auto!important;min-width:0!important;max-width:none!important;min-height:32px!important;padding:3px 4px!important;font-size:clamp(10px,1vw,13px)!important;white-space:normal!important;gap:3px!important;}
    #modal.worldcupMode .wcEventBody .wcTopActionBar .wcBtnImg[style*="display: none"], #modal.worldcupMode .wcEventBody .wcTopActionBar .wcBtnImg[style*="display:none"] {display:none!important;}
    #modal.worldcupMode .wcEventBody #wcSavePicksBtn:disabled {visibility:hidden!important;pointer-events:none!important;}
    #modal.worldcupMode .wcEventTabs {display:none;}
    #modal.worldcupMode .wcEventBody .wcEventGrid {display:grid!important;grid-template-columns:minmax(0,23fr) minmax(0,52fr) minmax(0,25fr)!important;grid-template-rows:minmax(0,1fr)!important;flex:1 1 0!important;min-height:0!important;height:auto!important;max-height:none!important;gap:5px!important;overflow:hidden!important;align-items:stretch!important;}
    #modal.worldcupMode .wcEventBody .wcEventGrid > * {width:auto!important;height:100%!important;min-height:0!important;max-height:100%!important;min-width:0!important;contain:none!important;margin:0!important;order:initial!important;grid-row:1!important;box-sizing:border-box;}
    #modal.worldcupMode .wcEventBody .wcEventSummary {grid-column:1!important;display:flex!important;flex-direction:column!important;gap:5px!important;overflow:auto!important;padding:6px!important;}
    #modal.worldcupMode .wcEventBody .wcEventSummary .wcTop3Card {flex:0 0 auto!important;min-height:0!important;height:auto!important;overflow:visible!important;padding:6px!important;}
    #modal.worldcupMode .wcEventBody .wcEventSummary .wcTop3List {flex:0 0 auto!important;min-height:0!important;height:auto!important;}
    #modal.worldcupMode .wcEventBody .wcEventSummary .wcTop3Empty {min-height:32px!important;height:auto!important;}
    #modal.worldcupMode .wcEventBody .wcEventCenter {grid-column:2!important;display:flex!important;flex-direction:column!important;overflow:hidden!important;}
    #modal.worldcupMode .wcEventBody .wcEventPlayersPanel {grid-column:3!important;display:flex!important;flex-direction:column!important;overflow:hidden!important;}
    #modal.worldcupMode .wcEventBody .wcMatchesHeader,#modal.worldcupMode .wcEventBody .wcPlayersHeader {min-height:32px!important;padding:5px 8px!important;flex:0 0 auto!important;}
    #modal.worldcupMode .wcEventBody .wcMatchesHeader .title,#modal.worldcupMode .wcEventBody .wcPlayersHeader .title {font-size:15px!important;}
    #modal.worldcupMode .wcEventBody .wcMatchesTitleEvent,#modal.worldcupMode .wcEventBody .wcPlayersTitleEvent {display:none!important;}
    #modal.worldcupMode .wcEventBody .wcEventCenter #wcMatchesList {display:flex!important;flex-direction:column!important;flex:1 1 0!important;height:auto!important;min-height:0!important;max-height:none!important;overflow-y:auto!important;overflow-x:hidden!important;overscroll-behavior:contain;touch-action:pan-y;gap:3px!important;margin:4px!important;padding:0 2px 2px!important;}
    #modal.worldcupMode .wcEventBody #wcMatchesList > * {flex:0 0 auto!important;}
    #modal.worldcupMode .wcEventBody .wcEventCenter .wcPickRow {grid-template-columns:20px minmax(0,1fr) 76px minmax(0,1fr) minmax(88px,auto)!important;gap:3px!important;min-height:40px!important;padding:3px 5px!important;align-items:center!important;}
    #modal.worldcupMode .wcEventBody .wcMatchNo {color:#a8d7ff;text-align:center;font-size:11px;font-weight:900;}
    #modal.worldcupMode .wcEventBody .wcPickRow .teamName {white-space:normal!important;overflow-wrap:anywhere!important;overflow:visible!important;text-overflow:clip!important;font-size:13px!important;line-height:1.12!important;min-width:0!important;}
    #modal.worldcupMode .wcEventBody .wcPickRow .wcHomeTeam {text-align:right;justify-content:flex-end;}
    #modal.worldcupMode .wcEventBody .wcPickRow .wcAwayTeam {text-align:left;justify-content:flex-start;}
    #modal.worldcupMode .wcEventBody .wcPickRow .scoreBox {display:flex!important;justify-content:center!important;gap:3px!important;min-width:0!important;}
    #modal.worldcupMode .wcEventBody .wcEventCenter .wcPickRow .scoreInput {box-sizing:border-box;width:32px!important;min-width:0!important;height:29px!important;padding:0!important;font-size:16px!important;background:#f4f8ff!important;color:#07192e!important;border-radius:6px!important;}
    #modal.worldcupMode .wcEventBody .wcPickRow .scoreInput:disabled {background:#a1b3c9!important;}
    #modal.worldcupMode .wcEventBody .wcEventCenter .wcPickRow .resultPill {min-width:0!important;font-size:10px!important;line-height:1.12!important;padding:3px!important;margin:0!important;text-align:center!important;white-space:normal!important;gap:3px!important;justify-content:center!important;overflow-wrap:anywhere!important;}
    #modal.worldcupMode .wcEventBody .wcPickRow .resultPill .dot {width:9px!important;height:9px!important;min-width:9px!important;min-height:9px!important;flex-basis:9px!important;}
    #modal.worldcupMode .wcEventBody .wcEventFooter {padding:2px 5px 5px!important;margin:0!important;flex:0 0 auto!important;}
    #modal.worldcupMode .wcEventBody .wcEventFooter .wcDeadlineBox {min-height:29px!important;margin:2px 0!important;padding:3px!important;font-size:12px!important;border-radius:8px!important;}
    #modal.worldcupMode .wcEventBody .wcEventFooter .wcPlayerSaveBar {min-height:34px!important;margin:2px 0 0!important;padding:0!important;background:transparent!important;border:0!important;}
    #modal.worldcupMode .wcEventBody .wcEventFooter .wcDeadlineBox[style*="display: none"], #modal.worldcupMode .wcEventBody .wcEventFooter .wcPlayerSaveBar[style*="display: none"] {display:none!important;}
    #modal.worldcupMode .wcEventBody #wcSavePicksBtn {min-height:32px!important;max-height:36px!important;padding:3px 10px!important;font-size:13px!important;}
    #modal.worldcupMode .wcEventBody .wcEventPlayersPanel #wcPlayersList {flex:1 1 0!important;min-height:0!important;height:auto!important;max-height:none!important;overflow:auto!important;padding:5px!important;gap:4px!important;}
    #modal.worldcupMode .wcEventBody .wcEventPlayersPanel .playerRow {flex:0 0 auto!important;min-height:34px!important;font-size:13px!important;padding:5px!important;}
    @media (max-width:980px), (max-height:620px) {
      #modal.worldcupMode:has(.wcEventBody) .modalCard {width:100vw!important;height:100dvh!important;max-width:100vw!important;max-height:100dvh!important;border-radius:0!important;}
      #modal.worldcupMode .wcEventBody .wcEventStatusBar {grid-template-columns:repeat(4,minmax(0,1fr))!important;}
      #modal.worldcupMode .wcEventBody .wcEventDropdown {grid-column:1/4!important;}
      #modal.worldcupMode .wcEventBody .wcEventStatusBar > .chip {font-size:10px!important;min-height:26px!important;padding:3px!important;}
      #modal.worldcupMode .wcEventBody .wcEventStatusBar > .wcEventStatusChip {min-height:34px!important;display:flex!important;align-items:center!important;justify-content:center!important;}
      #modal.worldcupMode .wcEventBody .wcQuickToggle {flex-wrap:wrap;gap:2px;}
      #modal.worldcupMode .wcEventBody .wcQuickToggleLabel {font-size:9px;white-space:nowrap;}
      #modal.worldcupMode .wcEventBody .wcTopActionBar .wcBtnImg {font-size:clamp(10px,2.7vw,12px)!important;min-height:32px!important;flex:1 1 21%!important;}
      #modal.worldcupMode .wcEventBody .wcEventTabs {display:grid!important;grid-template-columns:repeat(3,minmax(0,1fr));gap:4px;flex:0 0 auto;}
      #modal.worldcupMode .wcEventTabs button {min-width:0;min-height:32px;padding:4px;border:1px solid #326498;border-radius:8px;background:#102b4b;color:#e6f4ff;font-size:13px;font-weight:900;}
      #modal.worldcupMode .wcEventTabs button[aria-pressed=true] {background:linear-gradient(#087ce0,#03458e);border-color:#65c7ff;color:white;}
      #modal.worldcupMode .wcEventBody .wcEventGrid {grid-template-columns:minmax(0,1fr)!important;}
      #modal.worldcupMode .wcEventBody .wcEventGrid > * {grid-column:1!important;grid-row:1!important;}
      #modal.worldcupMode .wcEventBody[data-event-tab=typing] .wcEventGrid > :not(.wcEventCenter),
      #modal.worldcupMode .wcEventBody[data-event-tab=players] .wcEventGrid > :not(.wcEventPlayersPanel),
      #modal.worldcupMode .wcEventBody[data-event-tab=ranking] .wcEventGrid > :not(.wcEventSummary) {display:none!important;}
      #modal.worldcupMode .wcEventBody .wcEventSummary .wcTop3Card {border:1px solid rgba(125,176,235,.16)!important;border-radius:10px!important;}
      #modal.worldcupMode .wcEventBody .wcEventCenter .wcPickRow {grid-template-columns:16px minmax(0,1fr) 72px minmax(0,1fr)!important;grid-template-rows:auto auto;gap:1px 3px!important;min-height:43px!important;padding:3px!important;}
      #modal.worldcupMode .wcEventBody .wcMatchNo {grid-row:1/3;}
      #modal.worldcupMode .wcEventBody .wcEventCenter .wcPickRow .resultPill {grid-column:2/-1;grid-row:2;justify-self:center;padding:0 3px!important;min-height:0!important;border:0;background:transparent;line-height:1.05!important;}
      #modal.worldcupMode .wcEventBody .wcPickRow .teamName {font-size:clamp(12px,3.4vw,16px)!important;}
      #modal.worldcupMode .wcEventBody .wcEventPlayersPanel .badge {display:inline-flex!important;}
      #modal.worldcupMode .wcEventBody .wcEventPlayersPanel .eyeBtn {width:32px!important;height:29px!important;font-size:14px!important;}
      #modal.worldcupMode:has(.wcEventBody) .wcMobileKeypad {width:100%!important;min-width:0!important;max-width:100%!important;min-height:0!important;order:5;gap:2px!important;padding:3px!important;flex-wrap:nowrap!important;}
      #modal.worldcupMode:has(.wcEventBody) .wcMobileKeypad .wcMobileKey {flex:1 1 0!important;min-width:0!important;width:0!important;padding:0!important;height:30px!important;font-size:15px!important;}
    }
    @media (orientation:landscape) and (max-width:980px) {
      #modal.worldcupMode .wcEventBody .wcEventStatusBar {grid-template-columns:minmax(0,1.7fr) minmax(0,.9fr) repeat(4,minmax(0,1fr))!important;}
      #modal.worldcupMode .wcEventBody .wcEventDropdown {grid-column:auto!important;}
      #modal.worldcupMode .wcEventBody .wcTopActionBar .wcBtnImg {flex:1 1 0!important;}
      #modal.worldcupMode .wcEventBody .wcEventCenter .wcPickRow {grid-template-columns:20px minmax(0,1fr) 76px minmax(0,1fr) minmax(90px,auto)!important;grid-template-rows:auto!important;}
      #modal.worldcupMode .wcEventBody .wcMatchNo {grid-row:1;}
      #modal.worldcupMode .wcEventBody .wcEventCenter .wcPickRow .resultPill {grid-column:5;grid-row:1;}
    }
    @media (max-width:420px) {
      #modal.worldcupMode .wcEventBody .wcTopActionBar .wcBtnImg .appBtnIcon {display:none!important;}
      #modal.worldcupMode .wcEventBody .wcQuickToggleTrack {width:26px;flex-basis:26px;}
      #modal.worldcupMode .wcEventBody .wcQuickToggleInput:checked + .wcQuickToggleTrack .wcQuickToggleKnob {transform:translateX(9px);}
    }

  `;
  document.head.appendChild(st);
}
function wcMakeImgButton(btnName, id, title, onClick){
  const b = makeSysImgButton(btnName, {cls:'sysBtn small wcBtnImg', alt:title||'', title:title||'', onClick:onClick||null});
  if(id) b.id = id;
  return b;
}
function wcMakeTextButton(id, label, onClick){
  const b = document.createElement('button');
  b.type = 'button';
  b.id = id;
  b.className = 'modernAppBtn sysModernBtn sysModernBtn--danger sysModernBtn--small sysModernBtn--wide wcBtnImg';
  const pl = id === 'wcEndEventBtn' ? 'Zakończ Event' : label;
  const en = id === 'wcEndEventBtn' ? 'End Event' : label;
  b.innerHTML = `<span class="appBtnIcon ico-no" aria-hidden="true"></span><span class="label-pl">${pl}</span><span class="label-en">${en}</span>`;
  b.setAttribute('aria-label', label);
  b.title = label;
  if(onClick) b.onclick = onClick;
  return b;
}

function wcIsMobileScoreKeyboardDevice(){
  try{
    return !!(window.matchMedia && (window.matchMedia('(hover:none) and (pointer:coarse)').matches || window.matchMedia('(max-width:980px)').matches));
  }catch(e){ return window.innerWidth <= 980; }
}
let wcActiveMobileScoreInput = null;
function wcEnsureMobileScoreKeyboard(){
  if(!wcIsMobileScoreKeyboardDevice()) return null;
  const modal = document.getElementById('modal');
  if(!modal || !modal.classList.contains('worldcupMode')) return null;
  let pad = document.getElementById('wcMobileScoreKeyboard');
  if(pad) return pad;
  pad = document.createElement('div');
  pad.id = 'wcMobileScoreKeyboard';
  pad.className = 'wcMobileKeypad';
  pad.setAttribute('aria-label', 'Klawiatura wyników');
  const addKey = (txt, cls, fn)=>{
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'wcMobileKey' + (cls ? ' ' + cls : '');
    b.textContent = txt;
    const run = (e)=>{
      if(e){ e.preventDefault(); e.stopPropagation(); }
      const now = Date.now();
      if(b.dataset.wcLastTap && now - Number(b.dataset.wcLastTap) < 220) return;
      b.dataset.wcLastTap = String(now);
      fn();
    };
    b.addEventListener('pointerup', run);
    b.addEventListener('touchend', run, {passive:false});
    b.addEventListener('click', run);
    pad.appendChild(b);
  };
  ['0','1','2','3','4','5','6','7','8','9'].forEach(n=>addKey(n, '', ()=>wcMobileScoreKey(n)));
  addKey('⌫', 'wcMobileKeyBack', ()=>wcMobileScoreBackspace());
  addKey('×', 'wcMobileKeyClose', ()=>wcHideMobileScoreKeyboard());
  const head = modal.querySelector('.modalHead') || modal.querySelector('.modalCard') || modal;
  head.appendChild(pad);
  return pad;
}
function wcShowMobileScoreKeyboard(input){
  if(!wcIsMobileScoreKeyboardDevice() || !input || input.disabled) return;
  if(wcActiveMobileScoreInput && wcActiveMobileScoreInput !== input){
    wcActiveMobileScoreInput.classList.remove('wcScoreActiveInput');
  }
  wcActiveMobileScoreInput = input;
  input.classList.add('wcMobileNoNativeKeyboard');
  input.classList.add('wcScoreActiveInput');
  input.readOnly = true;
  input.dataset.wcFreshFocus = '1';
  const pad = wcEnsureMobileScoreKeyboard();
  if(pad) pad.classList.add('show');
  try{ input.focus({preventScroll:true}); }catch(e){ try{ input.focus(); }catch(_){} }
}
function wcHideMobileScoreKeyboard(){
  const pad = document.getElementById('wcMobileScoreKeyboard');
  if(pad) pad.classList.remove('show');
  if(wcActiveMobileScoreInput) wcActiveMobileScoreInput.classList.remove('wcScoreActiveInput');
  wcActiveMobileScoreInput = null;
}
function wcMobileScoreKey(n){
  const input = wcActiveMobileScoreInput;
  if(!input || input.disabled) return;
  const current = String(input.value || '').replace(/\D/g,'').slice(0,2);
  let next;
  if(input.dataset.wcFreshFocus === '1'){
    next = n;
    input.dataset.wcFreshFocus = '0';
  }else{
    next = (current + n).slice(-2);
  }
  input.value = next;
  input.dispatchEvent(new Event('input', {bubbles:true}));
}
function wcMobileScoreBackspace(){
  const input = wcActiveMobileScoreInput;
  if(!input || input.disabled) return;
  const current = String(input.value || '').replace(/\D/g,'').slice(0,2);
  input.value = current.slice(0, -1);
  input.dataset.wcFreshFocus = '0';
  input.dispatchEvent(new Event('input', {bubbles:true}));
}
function wcAttachMobileScoreKeyboard(root){
  if(!wcIsMobileScoreKeyboardDevice()) return;
  const host = root || document;
  host.querySelectorAll('.scoreInput').forEach(inp=>{
    const insideWcModal = !!(inp.closest && inp.closest('#modal.worldcupMode'));
    const isEventScoreInput = inp.classList.contains('wcPickHome') || inp.classList.contains('wcPickAway') || insideWcModal;
    if(!isEventScoreInput) return;
    if(inp.dataset.wcMobileKeypadAttached === '1') return;
    inp.dataset.wcMobileKeypadAttached = '1';
    inp.setAttribute('inputmode','none');
    inp.setAttribute('autocomplete','off');
    const openPad = (e)=>{
      if(e && e.cancelable) e.preventDefault();
      if(e) e.stopPropagation();
      wcShowMobileScoreKeyboard(inp);
    };
    inp.addEventListener('focus', openPad);
    inp.addEventListener('click', openPad);
    inp.addEventListener('pointerdown', openPad);
    inp.addEventListener('touchstart', openPad, {passive:false});
  });
}



// v3003: główny TYPER - mobilny pasek cyfr u góry ekranu dla typów i wyników
function mainIsMobileScoreKeyboardDevice(){
  try{
    return !!(window.matchMedia && (window.matchMedia('(hover:none) and (pointer:coarse)').matches || window.matchMedia('(max-width:980px)').matches));
  }catch(e){ return window.innerWidth <= 980; }
}
let mainActiveMobileScoreInput = null;
function mainEnsureMobileScoreKeyboardStyles(){
  if(document.getElementById('mainMobileScoreKeyboardStyles')) return;
  const st=document.createElement('style');
  st.id='mainMobileScoreKeyboardStyles';
  st.textContent=`
    #mainMobileScoreKeyboard{display:none;}
    @media (hover:none) and (pointer:coarse), (max-width:980px){
      #mainMobileScoreKeyboard{
        position:fixed;left:50%;top:calc(env(safe-area-inset-top, 0px) + 6px);transform:translateX(-50%);
        z-index:100000;align-items:center;justify-content:center;gap:7px;flex-wrap:nowrap;
        width:min(760px,94vw);min-height:48px;padding:6px 12px;border-radius:18px;
        border:2px solid rgba(16,210,95,.82);background:rgba(4,23,55,.94);
        box-shadow:0 0 18px rgba(16,210,95,.22), inset 0 0 0 1px rgba(255,255,255,.06);
        backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);pointer-events:auto;
      }
      #mainMobileScoreKeyboard.show{display:flex !important;}
      #mainMobileScoreKeyboard .mainMobileKey{
        min-width:34px;height:34px;padding:0 8px;border-radius:12px;border:1px solid rgba(255,255,255,.18);
        background:rgba(255,255,255,.10);color:#fff;font-weight:1000;font-size:18px;line-height:1;
        box-shadow:inset 0 0 0 1px rgba(255,255,255,.05), 0 5px 12px rgba(0,0,0,.24);
      }
      #mainMobileScoreKeyboard .mainMobileKeyBack{min-width:42px;background:rgba(255,180,35,.20);border-color:rgba(255,205,90,.55);}
      #mainMobileScoreKeyboard .mainMobileKeyClose{min-width:42px;background:rgba(255,55,80,.22);border-color:rgba(255,95,115,.55);}
      input.mainMobileNoNativeKeyboard{caret-color:transparent;}
      input.mainScoreActiveInput{
        border-color:rgba(60,220,120,.92) !important;
        box-shadow:0 0 0 2px rgba(60,220,120,.18), inset 0 0 0 1px rgba(255,255,255,.08) !important;
        background-image:linear-gradient(rgba(255,255,255,.96), rgba(255,255,255,.96));
        background-size:2px 62%;background-repeat:no-repeat;background-position:calc(100% - 8px) 50%;
        animation:mainScoreCaretBlink 1s steps(2,start) infinite;
      }
      @keyframes mainScoreCaretBlink{50%{background-size:0 62%;}}
    }
    @media (hover:none) and (pointer:coarse) and (max-width:620px){
      #mainMobileScoreKeyboard{gap:5px;padding:5px 7px;width:96vw;}
      #mainMobileScoreKeyboard .mainMobileKey{min-width:28px;height:30px;font-size:16px;border-radius:10px;padding:0 6px;}
      #mainMobileScoreKeyboard .mainMobileKeyBack,#mainMobileScoreKeyboard .mainMobileKeyClose{min-width:34px;}
    }
  `;
  document.head.appendChild(st);
}
function mainEnsureMobileScoreKeyboard(){
  if(!mainIsMobileScoreKeyboardDevice()) return null;
  mainEnsureMobileScoreKeyboardStyles();
  let pad=document.getElementById('mainMobileScoreKeyboard');
  if(pad) return pad;
  pad=document.createElement('div');
  pad.id='mainMobileScoreKeyboard';
  pad.setAttribute('aria-label','Klawiatura typów i wyników');
  const addKey=(txt,cls,fn)=>{
    const b=document.createElement('button');
    b.type='button'; b.className='mainMobileKey'+(cls?' '+cls:''); b.textContent=txt;
    const run=(e)=>{
      if(e){e.preventDefault();e.stopPropagation();}
      const now=Date.now();
      if(b.dataset.lastTap && now-Number(b.dataset.lastTap)<220) return;
      b.dataset.lastTap=String(now); fn();
    };
    b.addEventListener('pointerup',run);
    b.addEventListener('touchend',run,{passive:false});
    b.addEventListener('click',run);
    pad.appendChild(b);
  };
  ['0','1','2','3','4','5','6','7','8','9'].forEach(n=>addKey(n,'',()=>mainMobileScoreKey(n)));
  addKey('⌫','mainMobileKeyBack',()=>mainMobileScoreBackspace());
  addKey('×','mainMobileKeyClose',()=>mainHideMobileScoreKeyboard());
  document.body.appendChild(pad);
  return pad;
}
function mainShowMobileScoreKeyboard(input){
  if(!mainIsMobileScoreKeyboardDevice() || !input || input.disabled) return;
  if(input.closest && input.closest('#modal.worldcupMode')) return;
  if(mainActiveMobileScoreInput && mainActiveMobileScoreInput!==input) mainActiveMobileScoreInput.classList.remove('mainScoreActiveInput');
  mainActiveMobileScoreInput=input;
  input.classList.add('mainMobileNoNativeKeyboard','mainScoreActiveInput');
  input.readOnly=true;
  input.dataset.mainFreshFocus='1';
  const pad=mainEnsureMobileScoreKeyboard();
  if(pad) pad.classList.add('show');
  try{input.focus({preventScroll:true});}catch(e){try{input.focus();}catch(_){}}
}
function mainHideMobileScoreKeyboard(){
  const pad=document.getElementById('mainMobileScoreKeyboard');
  if(pad) pad.classList.remove('show');
  if(mainActiveMobileScoreInput) mainActiveMobileScoreInput.classList.remove('mainScoreActiveInput');
  mainActiveMobileScoreInput=null;
}
function mainMobileScoreKey(n){
  const input=mainActiveMobileScoreInput;
  if(!input || input.disabled) return;
  const current=String(input.value||'').replace(/\D/g,'').slice(0,2);
  let next;
  if(input.dataset.mainFreshFocus==='1'){next=n;input.dataset.mainFreshFocus='0';}
  else next=(current+n).slice(-2);
  input.value=next;
  input.dispatchEvent(new Event('input',{bubbles:true}));
}
function mainMobileScoreBackspace(){
  const input=mainActiveMobileScoreInput;
  if(!input || input.disabled) return;
  const current=String(input.value||'').replace(/\D/g,'').slice(0,2);
  input.value=current.slice(0,-1);
  input.dataset.mainFreshFocus='0';
  input.dispatchEvent(new Event('input',{bubbles:true}));
}
function mainAttachMobileScoreKeyboard(root){
  if(!mainIsMobileScoreKeyboardDevice()) return;
  const host=root||document;
  host.querySelectorAll('.scoreInput').forEach(inp=>{
    if(inp.closest && inp.closest('#modal.worldcupMode')) return;
    if(inp.dataset.mainMobileKeypadAttached==='1') return;
    inp.dataset.mainMobileKeypadAttached='1';
    inp.setAttribute('inputmode','none');
    inp.setAttribute('autocomplete','off');
    const openPad=(e)=>{
      if(e && e.cancelable) e.preventDefault();
      if(e) e.stopPropagation();
      mainShowMobileScoreKeyboard(inp);
    };
    inp.addEventListener('focus',openPad);
    inp.addEventListener('click',openPad);
    inp.addEventListener('pointerdown',openPad);
    inp.addEventListener('touchstart',openPad,{passive:false});
  });
}

function wcLocalPickLockKey(roundId){
  return `typer_wc_picks_saved_v2_${currentRoomCode||'room'}_${wcCurrentEventId()}_${roundId||'round'}_${getPlayerNo()||userUid||'player'}`;
}
function wcMarkPicksSavedLocal(roundId){ try{ localStorage.setItem(wcLocalPickLockKey(roundId), '1'); }catch{} }
function wcArePicksSavedLocal(roundId){ try{ return localStorage.getItem(wcLocalPickLockKey(roundId)) === '1'; }catch{return false;} }
function wcParseMs(raw){
  if(raw==null) return null;
  if(typeof raw === 'number' && isFinite(raw)) return raw;
  if(typeof raw === 'string'){ const ms = Date.parse(raw); return isFinite(ms) ? ms : null; }
  if(raw && typeof raw === 'object'){
    if(typeof raw.seconds === 'number') return raw.seconds * 1000;
    if(typeof raw._seconds === 'number') return raw._seconds * 1000;
    if(typeof raw.toMillis === 'function'){ try{ return raw.toMillis(); }catch{} }
  }
  return null;
}
function wcDefaultDeadlineMs(){
  const d = new Date(Date.now() + 2*60*60*1000);
  d.setSeconds(0,0);
  const mm = d.getMinutes();
  d.setMinutes(mm - (mm % 5));
  return d.getTime();
}
function wcRenderDeadline(deadlineMs, forceZero=false){
  const box = document.getElementById('wcDeadlineBox');
  if(window.__wcDeadlineTimer){ clearInterval(window.__wcDeadlineTimer); window.__wcDeadlineTimer = null; }
  if(!box) return;
  const renderZero = ()=>{
    box.textContent = (getLang()==='en' ? 'Time left for typing: ' : 'Do końca typowania pozostało: ') + '00:00:00';
    box.classList.add('wcDeadlineClosed');
    document.querySelectorAll('.wcPickHome,.wcPickAway').forEach(inp=>{ inp.disabled = true; inp.classList.add('wcPickLocked'); });
    const btn = document.getElementById('wcSavePicksBtn');
    const actions = document.getElementById('wcPlayerActions');
    if(btn){ btn.disabled = true; btn.style.display = 'none'; btn.classList.add('wcBtnDisabled'); }
    if(actions) actions.style.display = 'none';
  };
  box.classList.remove('wcDeadlineClosed');
  if(forceZero){ renderZero(); return; }
  if(!deadlineMs){
    box.textContent = getLang()==='en' ? 'Typing deadline: not set' : 'Koniec typowania: nie ustawiono';
    return;
  }
  const tick = ()=>{
    const left = deadlineMs - Date.now();
    if(left <= 0){
      renderZero();
      if(window.__wcDeadlineTimer){ clearInterval(window.__wcDeadlineTimer); window.__wcDeadlineTimer = null; }
      return;
    }
    box.textContent = (getLang()==='en' ? 'Time left for typing: ' : 'Do końca typowania pozostało: ') + formatCountdown(left);
  };
  tick();
  if(!forceZero && deadlineMs > Date.now()) window.__wcDeadlineTimer = setInterval(tick, 1000);
}
function wcIsTypingClosed(roundMeta){
  const ms = wcParseMs(roundMeta?.typingDeadlineMs ?? roundMeta?.typingDeadline ?? null);
  return !!(ms && Date.now() >= ms);
}

// v2117: podgląd typów w Evencie MŚ jest dostępny dopiero po upływie czasu typowania danej kolejki.
function wcCanPreviewRoundPicks(roundMeta, matches){
  const deadlinePassed = wcIsTypingClosed(roundMeta);
  const resultsReady = Array.isArray(matches) && matches.length && matches.every(m=>
    m.resultHome!==undefined && m.resultHome!==null &&
    m.resultAway!==undefined && m.resultAway!==null
  );
  return !!(deadlinePassed || resultsReady);
}

const WC_EVENT_CATALOG_URL = './events/event-types.json';
const WC_DEFAULT_EVENT_ID = 'world-cup';
let wcEventCatalogData = null;
let wcEventCatalogPromise = null;

function wcSafeEventId(value){
  const id = String(value || '').trim().toLowerCase().replace(/[^a-z0-9_-]/g, '');
  return id || WC_DEFAULT_EVENT_ID;
}
function wcSelectedEventStorageKey(){
  return `typer_special_event_selected_v1_${String(currentRoomCode || 'room').toUpperCase()}`;
}
function wcCurrentEventId(){
  if(window.__wcSelectedEventId) return wcSafeEventId(window.__wcSelectedEventId);
  try{
    const stored = localStorage.getItem(wcSelectedEventStorageKey());
    if(stored) return wcSafeEventId(stored);
  }catch{}
  return WC_DEFAULT_EVENT_ID;
}
function wcSetCurrentEventId(eventId){
  const id = wcSafeEventId(eventId);
  window.__wcSelectedEventId = id;
  window.__wcEventConfig = null;
  window.__wcState = null;
  try{ localStorage.setItem(wcSelectedEventStorageKey(), id); }catch{}
  return id;
}
function wcFallbackEventCatalog(){
  return {
    defaultEvent: WC_DEFAULT_EVENT_ID,
    events: [{
      id: WC_DEFAULT_EVENT_ID,
      label: {pl:'Event Mistrzostwa Świata', en:'World Cup Event'},
      defaultName: {pl:'Mistrzostwa Świata 2026', en:'World Cup 2026'},
      defaultEnabled: true,
      legacyStorage: true,
      teams: [...WORLD_CUP_TEAMS]
    }]
  };
}
async function wcLoadEventCatalogData(){
  if(wcEventCatalogData) return wcEventCatalogData;
  if(wcEventCatalogPromise) return wcEventCatalogPromise;
  wcEventCatalogPromise = (async()=>{
    let catalog = wcFallbackEventCatalog();
    try{
      const response = await fetch(`${WC_EVENT_CATALOG_URL}?v=${BUILD}`, {cache:'no-store'});
      if(!response.ok) throw new Error(`HTTP ${response.status}`);
      const parsed = await response.json();
      if(Array.isArray(parsed?.events) && parsed.events.length) catalog = parsed;
    }catch(error){
      console.warn('Nie udało się wczytać katalogu rodzajów Eventów.', error);
    }
    const events = [];
    for(const raw of (catalog.events || [])){
      const def = {...raw, id:wcSafeEventId(raw?.id)};
      let teams = Array.isArray(raw?.teams) ? raw.teams : [];
      if(raw?.teamsFile){
        try{
          const separator = String(raw.teamsFile).includes('?') ? '&' : '?';
          const response = await fetch(`${raw.teamsFile}${separator}v=${BUILD}`, {cache:'no-store'});
          if(!response.ok) throw new Error(`HTTP ${response.status}`);
          const teamData = await response.json();
          if(Array.isArray(teamData?.teams)) teams = teamData.teams;
        }catch(error){
          console.warn(`Nie udało się wczytać listy drużyn: ${raw?.teamsFile}`, error);
        }
      }
      const seen = new Set();
      def.teams = teams.map(v=>String(v||'').trim()).filter(team=>{
        const key = team.toLocaleLowerCase('pl');
        if(!team || seen.has(key)) return false;
        seen.add(key); return true;
      });
      events.push(def);
    }
    if(!events.length) events.push(...wcFallbackEventCatalog().events);
    wcEventCatalogData = {
      ...catalog,
      defaultEvent: wcSafeEventId(catalog.defaultEvent || WC_DEFAULT_EVENT_ID),
      events
    };
    const available = new Set(events.map(item=>item.id));
    if(!available.has(wcCurrentEventId())) wcSetCurrentEventId(wcEventCatalogData.defaultEvent);
    return wcEventCatalogData;
  })().finally(()=>{ wcEventCatalogPromise = null; });
  return wcEventCatalogPromise;
}
function wcGetEventDefinitions(){
  return wcEventCatalogData?.events || wcFallbackEventCatalog().events;
}
function wcGetEventDefinition(eventId=wcCurrentEventId()){
  const id = wcSafeEventId(eventId);
  return wcGetEventDefinitions().find(item=>item.id===id) || wcGetEventDefinitions()[0] || wcFallbackEventCatalog().events[0];
}
function wcEventLabel(eventId=wcCurrentEventId()){
  const def = wcGetEventDefinition(eventId);
  return String(def?.label?.[getLang()] || def?.label?.pl || def?.defaultName?.[getLang()] || def?.defaultName?.pl || def?.id || 'Event');
}
function wcDefaultEventName(eventId=wcCurrentEventId()){
  const def = wcGetEventDefinition(eventId);
  return String(def?.defaultName?.pl || def?.defaultName?.en || def?.label?.pl || def?.id || 'Event');
}
function wcDefaultEventTeams(eventId=wcCurrentEventId()){
  const def = wcGetEventDefinition(eventId);
  return Array.isArray(def?.teams) && def.teams.length >= 2 ? [...def.teams] : [...WORLD_CUP_TEAMS];
}
function wcUsesLegacyStorage(eventId=wcCurrentEventId()){
  const def = wcGetEventDefinition(eventId);
  return def?.legacyStorage === true || wcSafeEventId(eventId) === WC_DEFAULT_EVENT_ID;
}
function wcEventStateRef(){
  const eventId = wcCurrentEventId();
  if(wcUsesLegacyStorage(eventId)) return boot.doc(db, 'rooms', currentRoomCode, 'worldcup_event', 'state');
  return boot.doc(db, 'rooms', currentRoomCode, 'special_events', eventId);
}
function wcRoundRef(roundId){
  const eventId = wcCurrentEventId();
  if(wcUsesLegacyStorage(eventId)) return boot.doc(db, 'rooms', currentRoomCode, 'worldcup_rounds', roundId);
  return boot.doc(db, 'rooms', currentRoomCode, 'special_events', eventId, 'rounds', roundId);
}
function wcRoundsCol(){
  const eventId = wcCurrentEventId();
  if(wcUsesLegacyStorage(eventId)) return boot.collection(db, 'rooms', currentRoomCode, 'worldcup_rounds');
  return boot.collection(db, 'rooms', currentRoomCode, 'special_events', eventId, 'rounds');
}

// MŚ zachowuje sprawdzone ścieżki z v3105. Pozostałe Eventy otrzymują osobne dane.
function wcNormalizeEventConfig(raw={}, eventId=wcCurrentEventId()){
  const id = wcSafeEventId(eventId);
  const def = wcGetEventDefinition(id);
  const defaultName = wcDefaultEventName(id);
  const nameValue = (raw?.name && typeof raw.name === 'object') ? (raw.name.pl || raw.name.en) : raw?.name;
  const name = String(nameValue || defaultName).trim().slice(0, 80) || defaultName;
  const defaultTeams = wcDefaultEventTeams(id);
  const sourceTeams = Array.isArray(raw?.teams) ? raw.teams : defaultTeams;
  const seen = new Set();
  const teams = [];
  sourceTeams.forEach(value=>{
    const team = String(value || '').trim().slice(0, 80);
    const key = team.toLocaleLowerCase('pl');
    if(team && !seen.has(key)){ seen.add(key); teams.push(team); }
  });
  const enabledDefault = def?.defaultEnabled !== false;
  return {
    eventId:id,
    enabled: raw?.enabled === undefined ? enabledDefault : raw.enabled !== false,
    name,
    teams: teams.length >= 2 ? teams : defaultTeams
  };
}
function wcEventConfigRef(eventId=wcCurrentEventId()){
  const id = wcSafeEventId(eventId);
  // Zachowanie istniejących ustawień sprawdzonego Eventu MŚ z v1000.
  if(wcUsesLegacyStorage(id)) return boot.doc(db, 'rooms', currentRoomCode, 'special_event', 'config');
  return boot.doc(db, 'rooms', currentRoomCode, 'special_event', id);
}
function wcCurrentEventConfig(){
  return wcNormalizeEventConfig(window.__wcEventConfig || {}, wcCurrentEventId());
}
async function wcGetEventConfig(eventId=wcCurrentEventId()){
  await wcLoadEventCatalogData();
  const id = wcSafeEventId(eventId);
  if(!currentRoomCode){
    const config = wcNormalizeEventConfig({}, id);
    if(id === wcCurrentEventId()) window.__wcEventConfig = config;
    return config;
  }
  try{
    const snap = await boot.getDoc(wcEventConfigRef(id));
    const config = wcNormalizeEventConfig(snap.exists() ? snap.data() : {}, id);
    if(id === wcCurrentEventId()) window.__wcEventConfig = config;
    return config;
  }catch(error){
    console.warn(`Nie udało się pobrać ustawień Eventu: ${id}.`, error);
    const config = wcNormalizeEventConfig({}, id);
    if(id === wcCurrentEventId()) window.__wcEventConfig = config;
    return config;
  }
}
function wcRequireRoomAdminForEvent(){
  if(isAdmin()) return true;
  showToast(getLang()==='en' ? 'Only the room admin can change Event settings' : 'Tylko administrator pokoju może zmieniać ustawienia Eventu');
  return false;
}
async function wcSetEventConfig(patch, eventId=wcCurrentEventId()){
  if(!wcRequireRoomAdminForEvent()) throw new Error('EVENT_ADMIN_ONLY');
  if(!currentRoomCode) throw new Error('Brak pokoju');
  await wcLoadEventCatalogData();
  const id = wcSafeEventId(eventId);
  const base = id === wcCurrentEventId() ? wcCurrentEventConfig() : await wcGetEventConfig(id);
  const next = wcNormalizeEventConfig({...base, ...(patch || {})}, id);
  await boot.setDoc(wcEventConfigRef(id), {
    ...next,
    updatedAt: boot.serverTimestamp(),
    updatedBy: userUid || ''
  }, {merge:true});
  if(id === wcCurrentEventId()) window.__wcEventConfig = next;
  return next;
}
function wcEventName(){ return wcCurrentEventConfig().name; }
function wcEventIsEnabled(){ return wcCurrentEventConfig().enabled !== false; }
function wcRequireEventActive(){
  if(wcEventIsEnabled()) return true;
  showToast(getLang()==='en' ? 'The Event is inactive.' : 'Event jest nieaktywny.');
  return false;
}
async function updateRoomEventButtonState(){
  const btn = el('btnSubstitute');
  if(!btn || !currentRoomCode) return;
  await wcLoadEventCatalogData();
  const admin = isAdmin();
  const configs = await Promise.all(wcGetEventDefinitions().map(def=>wcGetEventConfig(def.id).catch(()=>wcNormalizeEventConfig({}, def.id))));
  const anyActive = configs.some(config=>config.enabled !== false);
  btn.hidden = false;
  btn.style.display = '';
  btn.disabled = !anyActive && !admin;
  btn.classList.toggle('eventInactive', !anyActive);
  btn.dataset.eventEnabled = anyActive ? '1' : '0';
  const pl = anyActive ? 'SPECJALNE EVENTY TYPERA' : 'EVENTY NIEAKTYWNE';
  const en = anyActive ? 'SPECIAL TIPSTER EVENTS' : 'EVENTS INACTIVE';
  const labelPl = btn.querySelector('.label-pl');
  const labelEn = btn.querySelector('.label-en');
  if(labelPl) labelPl.textContent = pl;
  if(labelEn) labelEn.textContent = en;
  const title = anyActive
    ? (getLang()==='en' ? 'Open Special Events' : 'Otwórz Specjalne Eventy')
    : (admin ? 'Eventy nieaktywne — administrator może je skonfigurować' : 'Eventy nieaktywne');
  btn.title = title;
  btn.setAttribute('aria-label', title);
  reportEmbeddedEventsStatus(anyActive);
}

function wcMatchesCol(roundId){
  const eventId = wcCurrentEventId();
  if(wcUsesLegacyStorage(eventId)) return boot.collection(db, 'rooms', currentRoomCode, 'worldcup_rounds', roundId, 'matches');
  return boot.collection(db, 'rooms', currentRoomCode, 'special_events', eventId, 'rounds', roundId, 'matches');
}
function wcPicksCol(roundId){
  const eventId = wcCurrentEventId();
  if(wcUsesLegacyStorage(eventId)) return boot.collection(db, 'rooms', currentRoomCode, 'worldcup_rounds', roundId, 'picks');
  return boot.collection(db, 'rooms', currentRoomCode, 'special_events', eventId, 'rounds', roundId, 'picks');
}
function wcPicksRef(roundId, uid=userUid){
  return boot.doc(wcPicksCol(roundId), uid);
}
async function wcGetState(){
  if(!currentRoomCode) return {activeRoundId:null, currentRoundNo:1, nextRoundNo:1, ended:false};
  try{
    const snap = await boot.getDoc(wcEventStateRef());
    if(snap.exists()) return Object.assign({activeRoundId:null, currentRoundNo:1, nextRoundNo:1, ended:false}, snap.data()||{});
  }catch{}
  return {activeRoundId:null, currentRoundNo:1, nextRoundNo:1, ended:false};
}
async function wcSetState(patch){
  await boot.setDoc(wcEventStateRef(), patch, {merge:true});
}
function wcOutcome(a,b){ if(a===b) return 0; return a>b ? 1 : -1; }
function wcPointsForPick(ph,pa,rh,ra){
  if([ph,pa,rh,ra].some(v=>v===null || v===undefined || Number.isNaN(Number(v)))) return null;
  ph=Number(ph); pa=Number(pa); rh=Number(rh); ra=Number(ra);
  if(ph===rh && pa===ra) return 3;
  return wcOutcome(ph,pa)===wcOutcome(rh,ra) ? 1 : 0;
}
async function wcFetchRoundMatches(roundId){
  if(!roundId) return [];
  try{
    const qs = await boot.getDocs(boot.query(wcMatchesCol(roundId), boot.orderBy("order","asc")));
    return qs.docs.map(d=>({id:d.id, ...(d.data()||{})}));
  }catch{return [];}
}
async function wcFetchRoundMeta(roundId){
  if(!roundId) return {};
  try{
    const snap = await boot.getDoc(wcRoundRef(roundId));
    return snap.exists() ? (snap.data() || {}) : {};
  }catch{return {};}
}
async function wcFetchMyPicks(roundId){
  if(!roundId || !userUid) return {};
  try{
    const snap = await boot.getDoc(wcPicksRef(roundId));
    return snap.exists() ? (snap.data()?.picks || {}) : {};
  }catch{return {};}
}
async function wcFetchMyPicksDoc(roundId){
  if(!roundId || !userUid) return {exists:false, picks:{}, locked:false};
  const playerNo = getPlayerNo();
  try{
    const snap = await boot.getDoc(wcPicksRef(roundId));
    if(snap.exists()){
      const data = snap.data() || {};
      return {exists:true, picks:(data.picks || {}), locked:data.locked === true, savedAt:data.savedAt || null, docId:snap.id};
    }
  }catch{}
  if(playerNo){
    try{
      const qs = await boot.getDocs(boot.query(
        wcPicksCol(roundId),
        boot.where('playerNo','==', playerNo)
      ));
      if(qs && qs.docs && qs.docs.length){
        const d = qs.docs[0];
        const data = d.data() || {};
        return {exists:true, picks:(data.picks || {}), locked:data.locked === true, savedAt:data.savedAt || null, docId:d.id};
      }
    }catch{}
  }
  return {exists:false, picks:{}, locked:false};
}
async function wcFetchAllPicks(roundId){
  if(!roundId) return {};
  const out = {};
  try{
    const qs = await boot.getDocs(wcPicksCol(roundId));
    qs.forEach(d=>{
      const data = d.data() || {};
      out[d.id] = Object.assign({uid:d.id}, data, {picks:(data.picks || {})});
    });
  }catch{}
  return out;
}
function wcHasCompletePicksForMatches(picks, matches){
  const arr = Array.isArray(matches) ? matches : [];
  const obj = picks || {};
  if(!arr.length) return false;
  return arr.every(m=>{
    const p = obj[m.id] || {};
    return p.home !== undefined && p.home !== null && String(p.home).trim() !== '' &&
           p.away !== undefined && p.away !== null && String(p.away).trim() !== '';
  });
}
function wcPlayerRoundPoints(picks, matches){
  let pts = 0;
  (matches || []).forEach(m=>{
    if(m.resultHome===undefined || m.resultHome===null || m.resultAway===undefined || m.resultAway===null) return;
    const p = (picks || {})[m.id] || {};
    const val = wcPointsForPick(p.home, p.away, m.resultHome, m.resultAway);
    if(val != null) pts += val;
  });
  return pts;
}
function wcResolvePlayerUid(player){
  return player?.uid || player?.id || player?.playerUid || player?.playerId || '';
}
async function wcFetchRoundPicksForPlayer(roundId, player){
  if(!roundId || !player) return {};
  const uid = wcResolvePlayerUid(player);
  const playerNo = player?.playerNo ? String(player.playerNo).trim().toUpperCase() : '';
  try{
    if(uid){
      const snap = await boot.getDoc(wcPicksRef(roundId, uid));
      if(snap.exists()) return snap.data()?.picks || {};
    }
  }catch{}
  if(playerNo){
    try{
      const qs = await boot.getDocs(boot.query(
        wcPicksCol(roundId),
        boot.where('playerNo','==', playerNo)
      ));
      if(qs && qs.docs && qs.docs.length) return qs.docs[0].data()?.picks || {};
    }catch{}
  }
  return {};
}
async function openWorldCupPlayerProfile(player){
  const nick = player?.nick || '—';
  const playerNo = player?.playerNo ? String(player.playerNo).trim().toUpperCase() : '';
  const host = document.getElementById('modal') || document.body;
  const overlay = document.createElement('div');
  overlay.style.position = 'absolute';
  overlay.style.inset = '0';
  overlay.style.zIndex = '1000';
  overlay.style.display = 'flex';
  overlay.style.alignItems = 'center';
  overlay.style.justifyContent = 'center';
  overlay.style.background = 'rgba(0,0,0,.58)';
  overlay.style.backdropFilter = 'blur(6px)';
  overlay.style.webkitBackdropFilter = 'blur(6px)';

  const card = document.createElement('div');
  card.className = 'panel';
  card.style.width = 'min(980px, 94vw)';
  card.style.maxHeight = '88vh';
  card.style.overflow = 'auto';
  card.style.padding = '18px';
  card.style.borderRadius = '22px';

  const wrap = document.createElement('div');
  wrap.className = 'col';
  wrap.style.gap = '12px';
  card.appendChild(wrap);
  overlay.appendChild(card);
  overlay.addEventListener('click', (e)=>{ if(e.target === overlay){ try{ overlay.remove(); }catch{} } });
  host.appendChild(overlay);

  const top = document.createElement('div');
  top.className = 'row';
  top.style.flexWrap = 'wrap';
  top.style.justifyContent = 'space-between';
  top.style.gap = '10px';
  const chips = document.createElement('div');
  chips.className = 'row';
  chips.style.flexWrap = 'wrap';
  chips.style.gap = '10px';
  const titleChip = document.createElement('div');
  titleChip.className = 'chip';
  titleChip.textContent = (getLang()==='en') ? `Player results: ${nick}` : `Profil wyników: ${nick}`;
  chips.appendChild(titleChip);
  if(playerNo){
    const noChip = document.createElement('div');
    noChip.className = 'chip';
    noChip.textContent = `ID: ${playerNo}`;
    chips.appendChild(noChip);
  }
  const closeBtn = wcMakeImgButton('btn_cofnij.png', null, getLang()==='en'?'Back':'Cofnij', ()=>{ try{ overlay.remove(); }catch{} });
  top.append(chips, closeBtn);
  wrap.appendChild(top);

  const loading = document.createElement('div');
  loading.className = 'sub';
  loading.textContent = getLang()==='en' ? 'Loading player rounds…' : 'Wczytuję punktację gracza…';
  wrap.appendChild(loading);

  try{
    const roundsQs = await boot.getDocs(boot.query(wcRoundsCol(), boot.orderBy('roundNo','asc')));
    const rows = [];
    for(const rdoc of roundsQs.docs){
      const meta = rdoc.data() || {};
      const matches = await wcFetchRoundMatches(rdoc.id);
      if(!matches.length) continue;
      const picks = await wcFetchRoundPicksForPlayer(rdoc.id, player);
      const hasPicks = wcHasCompletePicksForMatches(picks, matches);
      const resultsReady = matches.every(m=>m.resultHome!==undefined && m.resultHome!==null && m.resultAway!==undefined && m.resultAway!==null);
      const previewAllowed = wcCanPreviewRoundPicks(meta, matches);
      const pts = (hasPicks && resultsReady) ? wcPlayerRoundPoints(picks, matches) : null;
      rows.push({roundId: rdoc.id, roundNo: meta.roundNo || rows.length+1, matches, picks, hasPicks, resultsReady, previewAllowed, pts});
    }
    loading.remove();
    const total = rows.reduce((sum,r)=> sum + (r.pts || 0), 0);
    const totalChip = document.createElement('div');
    totalChip.className = 'chip';
    totalChip.textContent = (getLang()==='en') ? `Total points: ${total}` : `Punkty razem: ${total}`;
    chips.appendChild(totalChip);

    if(!rows.length){
      const empty = document.createElement('div');
      empty.className = 'sub';
      empty.textContent = getLang()==='en' ? 'No Event rounds to display.' : 'Brak kolejek Eventu do wyświetlenia.';
      wrap.appendChild(empty);
      return;
    }

    const tableWrap = document.createElement('div');
    tableWrap.style.overflow = 'auto';
    tableWrap.style.borderRadius = '18px';
    tableWrap.style.border = '1px solid rgba(255,255,255,.10)';
    const table = document.createElement('table');
    table.style.width = '100%';
    table.innerHTML = `<thead><tr><th style="width:95px">Kolejka</th><th style="width:95px">Mecze</th><th style="width:95px">Punkty</th><th>Status</th><th style="width:105px">Szczegóły</th></tr></thead><tbody></tbody>`;
    const tb = table.querySelector('tbody');
    rows.forEach(r=>{
      const tr = document.createElement('tr');
      const status = r.hasPicks
        ? (r.resultsReady ? (getLang()==='en' ? 'Counted' : 'Policzona') : (getLang()==='en' ? 'Awaiting results' : 'Czeka na wyniki'))
        : (getLang()==='en' ? 'No picks' : 'Brak typów');
      tr.innerHTML = `<td>${r.roundNo}</td><td>${r.matches.length}</td><td>${r.pts === null ? '—' : r.pts}</td><td>${status}</td><td></td>`;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'eyeBtn';
      btn.textContent = '👁';
      btn.title = !r.hasPicks
        ? (getLang()==='en' ? 'No saved picks' : 'Brak zapisanych typów')
        : (r.previewAllowed
          ? (getLang()==='en' ? 'Show picks and points' : 'Pokaż typy i punkty')
          : (getLang()==='en' ? 'Preview available after typing time ends' : 'Podgląd dostępny po zakończeniu czasu typowania'));
      btn.disabled = !(r.hasPicks && r.previewAllowed);
      btn.onclick = ()=> openWorldCupPicksPreview(player, r.matches, r.picks, r.previewAllowed);
      tr.lastChild.appendChild(btn);
      tb.appendChild(tr);
    });
    tableWrap.appendChild(table);
    wrap.appendChild(tableWrap);
  }catch(err){
    console.error('openWorldCupPlayerProfile failed', err);
    loading.textContent = getLang()==='en' ? 'Could not load player profile.' : 'Nie udało się wczytać profilu gracza.';
  }
}
function openWorldCupPicksPreview(player, matches, picksObj, canPreview=true){
  const nick = player?.nick || '—';
  const hasPicks = wcHasCompletePicksForMatches(picksObj, matches);
  const host = document.getElementById('modal') || document.body;
  const overlay = document.createElement('div');
  overlay.style.position = 'absolute';
  overlay.style.inset = '0';
  overlay.style.zIndex = '1000';
  overlay.style.display = 'flex';
  overlay.style.alignItems = 'center';
  overlay.style.justifyContent = 'center';
  overlay.style.background = 'rgba(0,0,0,.58)';
  overlay.style.backdropFilter = 'blur(6px)';
  overlay.style.webkitBackdropFilter = 'blur(6px)';

  const card = document.createElement('div');
  card.className = 'panel';
  card.style.width = 'min(980px, 94vw)';
  card.style.maxHeight = '88vh';
  card.style.overflow = 'auto';
  card.style.padding = '18px';
  card.style.borderRadius = '22px';

  const wrap = document.createElement('div');
  wrap.className = 'col';
  wrap.style.gap = '10px';

  const top = document.createElement('div');
  top.className = 'row';
  top.style.flexWrap = 'wrap';
  top.style.justifyContent = 'space-between';

  const left = document.createElement('div');
  left.className = 'row';
  left.style.flexWrap = 'wrap';
  left.style.gap = '10px';

  const titleChip = document.createElement('div');
  titleChip.className = 'chip';
  titleChip.textContent = (getLang()==='en') ? `Player: ${nick}` : `Gracz: ${nick}`;

  const matchesChip = document.createElement('div');
  matchesChip.className = 'chip';
  matchesChip.textContent = (getLang()==='en') ? `Matches: ${(matches||[]).length}` : `Mecze: ${(matches||[]).length}`;

  const ptsChip = document.createElement('div');
  ptsChip.className = 'chip';
  const allResultsReady = (matches||[]).length && (matches||[]).every(m=>m.resultHome!==undefined && m.resultHome!==null && m.resultAway!==undefined && m.resultAway!==null);
  ptsChip.textContent = allResultsReady && hasPicks
    ? ((getLang()==='en') ? `POINTS: ${wcPlayerRoundPoints(picksObj, matches)}` : `PUNKTY: ${wcPlayerRoundPoints(picksObj, matches)}`)
    : ((getLang()==='en') ? 'POINTS: —' : 'PUNKTY: —');

  left.append(titleChip, matchesChip, ptsChip);
  const closeBtn = wcMakeImgButton('btn_cofnij.png', null, getLang()==='en'?'Back':'Cofnij', ()=>{ try{ overlay.remove(); }catch{} });
  top.append(left, closeBtn);
  wrap.appendChild(top);

  if(!canPreview){
    const info = document.createElement('div');
    info.className = 'sub';
    info.textContent = (getLang()==='en')
      ? 'Picks preview will be available after the typing time for this round ends.'
      : 'Podgląd typów będzie dostępny dopiero po zakończeniu czasu typowania tej kolejki.';
    wrap.appendChild(info);
    card.appendChild(wrap); overlay.appendChild(card); host.appendChild(overlay);
    return;
  }

  if(!hasPicks){
    const info = document.createElement('div');
    info.className = 'sub';
    info.textContent = (getLang()==='en')
      ? 'This player has not saved picks for this round.'
      : 'Ten gracz nie oddał jeszcze typów w tej kolejce.';
    wrap.appendChild(info);
    card.appendChild(wrap); overlay.appendChild(card); host.appendChild(overlay);
    return;
  }

  (matches || []).forEach((m, idx)=>{
    const row = document.createElement('div');
    row.className = 'matchCard';

    const leftTeam = document.createElement('div');
    leftTeam.className = 'team';
    const ln = document.createElement('div');
    ln.className = 'teamName';
    ln.textContent = `${idx+1}. ${m.home || '—'}`;
    leftTeam.appendChild(ln);

    const center = document.createElement('div');
    center.className = 'scoreBox';
    center.style.flexWrap = 'wrap';
    center.style.justifyContent = 'center';
    const p = (picksObj || {})[m.id] || {};

    const pickPill = document.createElement('div');
    pickPill.className = 'resultPill';
    pickPill.textContent = (getLang()==='en') ? `Pick: ${p.home ?? '—'}:${p.away ?? '—'}` : `Typ: ${p.home ?? '—'}:${p.away ?? '—'}`;
    center.appendChild(pickPill);

    if(m.resultHome!==undefined && m.resultHome!==null && m.resultAway!==undefined && m.resultAway!==null){
      const dot = document.createElement('span');
      const pts = wcPointsForPick(p.home, p.away, m.resultHome, m.resultAway);
      dot.className = 'dot ' + (pts === 3 ? 'green' : (pts === 1 ? 'yellow' : (pts === 0 ? 'red' : 'gray')));
      const resPill = document.createElement('div');
      resPill.className = 'resultPill';
      resPill.textContent = (getLang()==='en') ? `Result: ${m.resultHome}:${m.resultAway}` : `Wynik: ${m.resultHome}:${m.resultAway}`;
      const ptsPill = document.createElement('div');
      ptsPill.className = 'resultPill';
      ptsPill.textContent = (getLang()==='en') ? `pts: ${pts ?? '—'}` : `pkt: ${pts ?? '—'}`;
      center.append(dot, resPill, ptsPill);
    }

    const rightTeam = document.createElement('div');
    rightTeam.className = 'team';
    rightTeam.style.justifyContent = 'flex-end';
    const rn = document.createElement('div');
    rn.className = 'teamName';
    rn.style.textAlign = 'right';
    rn.textContent = m.away || '—';
    rightTeam.appendChild(rn);

    row.append(leftTeam, center, rightTeam);
    wrap.appendChild(row);
  });

  card.appendChild(wrap);
  overlay.appendChild(card);
  overlay.addEventListener('click', (e)=>{ if(e.target === overlay){ try{ overlay.remove(); }catch{} } });
  host.appendChild(overlay);
}
async function wcOpenEventSettingsModal(){
  if(!wcRequireRoomAdminForEvent()) return;
  await wcLoadEventCatalogData();
  const config = await wcGetEventConfig();
  const eventDefinition = wcGetEventDefinition();
  const body = document.createElement('div');
  body.className = 'col wcSettingsBody';
  body.style.gap = '14px';

  const eventInfo = document.createElement('div');
  eventInfo.className = 'chip';
  eventInfo.style.alignSelf = 'flex-start';
  eventInfo.textContent = `${getLang()==='en' ? 'Editing' : 'Edytujesz'}: ${wcEventLabel(eventDefinition.id)}`;

  const nameWrap = document.createElement('label');
  nameWrap.className = 'col';
  nameWrap.style.gap = '6px';
  const nameLabel = document.createElement('div');
  nameLabel.className = 'sub';
  nameLabel.textContent = getLang()==='en' ? 'Event name' : 'Nazwa Eventu';
  const nameInput = document.createElement('input');
  nameInput.className = 'input';
  nameInput.maxLength = 80;
  nameInput.value = config.name;
  nameWrap.append(nameLabel, nameInput);

  const activityNote = document.createElement('div');
  activityNote.className = 'sub wcActivitySettingsNote';
  activityNote.textContent = getLang()==='en'
    ? 'Only the room admin can activate Events, add Events, rename them, and add, edit or delete teams. Use the ACTIVE / INACTIVE switch in the top bar.'
    : 'Tylko administrator pokoju może aktywować Eventy, dodawać Eventy, zmieniać ich nazwy oraz dodawać, edytować i usuwać drużyny. Aktywność zmieniasz przełącznikiem AKTYWNY / NIEAKTYWNY w górnym pasku.';

  const teamsWrap = document.createElement('div');
  teamsWrap.className = 'col wcTeamsEditorSection';
  teamsWrap.style.gap = '8px';

  const teamsHeader = document.createElement('div');
  teamsHeader.className = 'wcTeamsEditorHeader';
  const teamsLabel = document.createElement('div');
  teamsLabel.className = 'sub wcTeamsEditorLabel';
  const addTeamBtn = document.createElement('button');
  addTeamBtn.type = 'button';
  addTeamBtn.className = 'modernAppBtn sysModernBtn sysModernBtn--blue sysModernBtn--small wcTeamAddButton';
  addTeamBtn.innerHTML = '<span class="appBtnIcon ico-create2" aria-hidden="true"></span><span class="label-pl">Dodaj drużynę</span><span class="label-en">Add team</span>';
  addTeamBtn.setAttribute('aria-label', getLang()==='en' ? 'Add team' : 'Dodaj drużynę');
  addTeamBtn.title = getLang()==='en' ? 'Add a new team' : 'Dodaj nową drużynę';
  teamsHeader.append(teamsLabel, addTeamBtn);

  const teamsList = document.createElement('div');
  teamsList.className = 'wcTeamsEditorList';

  const getTeamRows = ()=>Array.from(teamsList.querySelectorAll('.wcTeamEditorRow'));
  const setTeamEditButtonMode = (button, editing)=>{
    if(!button) return;
    button.classList.toggle('isConfirm', !!editing);
    button.innerHTML = `<span class="appBtnIcon ${editing ? 'ico-check' : 'ico-manual2'}" aria-hidden="true"></span>`;
    const label = editing
      ? (getLang()==='en' ? 'Confirm team name' : 'Zatwierdź nazwę drużyny')
      : (getLang()==='en' ? 'Edit team' : 'Edytuj drużynę');
    button.setAttribute('aria-label', label);
    button.title = label;
  };
  const refreshTeamsLabel = ()=>{
    const rows = getTeamRows();
    teamsLabel.textContent = getLang()==='en'
      ? `Teams (${rows.length}) — use the pencil to edit`
      : `Drużyny (${rows.length}) — kliknij ołówek, aby edytować`;
    rows.forEach((row, index)=>{
      const number = row.querySelector('.wcTeamEditorNumber');
      if(number) number.textContent = String(index + 1);
    });
  };
  const startTeamEdit = (row)=>{
    if(!wcRequireRoomAdminForEvent()) return;
    if(!row) return;
    const input = row.querySelector('.wcTeamNameInput');
    const editButton = row.querySelector('.wcTeamEditButton');
    if(!input || !editButton) return;
    row.dataset.originalName = String(input.value || '').trim();
    row.classList.add('editing');
    input.readOnly = false;
    setTeamEditButtonMode(editButton, true);
    window.setTimeout(()=>{ input.focus(); input.select(); }, 0);
  };
  const finishTeamEdit = (row, revert=false)=>{
    if(!row) return false;
    const input = row.querySelector('.wcTeamNameInput');
    const editButton = row.querySelector('.wcTeamEditButton');
    if(!input || !editButton) return false;
    const original = String(row.dataset.originalName || '').trim();
    if(revert){
      if(!original){
        row.remove();
        refreshTeamsLabel();
        return true;
      }
      input.value = original;
    }
    const value = String(input.value || '').trim();
    if(!value){
      showToast(getLang()==='en' ? 'Enter the team name' : 'Wpisz nazwę drużyny');
      input.focus();
      return false;
    }
    const duplicate = getTeamRows().some(other=>{
      if(other === row) return false;
      const otherValue = String(other.querySelector('.wcTeamNameInput')?.value || '').trim();
      return otherValue.localeCompare(value, undefined, {sensitivity:'accent'}) === 0;
    });
    if(duplicate){
      showToast(getLang()==='en' ? 'This team is already on the list' : 'Ta drużyna jest już na liście');
      input.focus();
      return false;
    }
    input.value = value;
    row.dataset.originalName = value;
    input.readOnly = true;
    row.classList.remove('editing');
    setTeamEditButtonMode(editButton, false);
    return true;
  };
  const addTeamRow = (teamName='', editImmediately=false)=>{
    const row = document.createElement('div');
    row.className = 'wcTeamEditorRow';
    const number = document.createElement('div');
    number.className = 'wcTeamEditorNumber';
    const input = document.createElement('input');
    input.type = 'text';
    input.className = 'input wcTeamNameInput';
    input.maxLength = 70;
    input.value = String(teamName || '').trim();
    input.readOnly = !editImmediately;
    input.autocomplete = 'off';
    input.spellcheck = true;

    const editButton = document.createElement('button');
    editButton.type = 'button';
    editButton.className = 'wcTeamActionButton wcTeamEditButton';
    setTeamEditButtonMode(editButton, editImmediately);

    const deleteButton = document.createElement('button');
    deleteButton.type = 'button';
    deleteButton.className = 'wcTeamActionButton wcTeamDeleteButton';
    deleteButton.innerHTML = '<span class="appBtnIcon ico-trash2" aria-hidden="true"></span>';
    deleteButton.setAttribute('aria-label', getLang()==='en' ? 'Delete team' : 'Usuń drużynę');
    deleteButton.title = getLang()==='en' ? 'Delete team' : 'Usuń drużynę';

    editButton.addEventListener('click', ()=>{
      if(row.classList.contains('editing')) finishTeamEdit(row, false);
      else startTeamEdit(row);
    });
    deleteButton.addEventListener('click', ()=>{
      if(!wcRequireRoomAdminForEvent()) return;
      if(getTeamRows().length <= 2){
        showToast(getLang()==='en' ? 'The Event must contain at least two teams' : 'Event musi zawierać co najmniej dwie drużyny');
        return;
      }
      row.remove();
      refreshTeamsLabel();
    });
    input.addEventListener('keydown', event=>{
      if(event.key === 'Enter'){
        event.preventDefault();
        finishTeamEdit(row, false);
      }else if(event.key === 'Escape'){
        event.preventDefault();
        finishTeamEdit(row, true);
      }
    });
    input.addEventListener('dblclick', ()=>{
      if(input.readOnly) startTeamEdit(row);
    });

    row.append(number, input, editButton, deleteButton);
    teamsList.appendChild(row);
    refreshTeamsLabel();
    if(editImmediately){
      row.classList.add('editing');
      row.dataset.originalName = '';
      window.setTimeout(()=>input.focus(), 0);
    }
    return row;
  };

  (Array.isArray(config.teams) ? config.teams : []).forEach(team=>addTeamRow(team, false));
  addTeamBtn.addEventListener('click', ()=>{
    if(!wcRequireRoomAdminForEvent()) return;
    const row = addTeamRow('', true);
    window.setTimeout(()=>row.scrollIntoView({block:'nearest', behavior:'smooth'}), 20);
  });
  teamsWrap.append(teamsHeader, teamsList);

  const note = document.createElement('div');
  note.className = 'sub';
  note.textContent = getLang()==='en'
    ? 'Changing the team list affects new rounds only. Existing matches, picks, results and ranking are not changed.'
    : 'Zmiana listy drużyn dotyczy tylko nowych kolejek. Istniejące mecze, typy, wyniki i ranking nie zostaną zmienione.';

  const actions = document.createElement('div');
  actions.className = 'row';
  actions.style.justifyContent = 'center';
  actions.style.flexWrap = 'wrap';
  actions.style.gap = '12px';
  const save = document.createElement('button');
  save.type = 'button';
  save.id = 'wcSaveEventSettingsBtn';
  save.className = 'modernAppBtn sysModernBtn sysModernBtn--blue sysModernBtn--small sysModernBtn--wide wcBtnImg';
  save.innerHTML = '<span class="appBtnIcon ico-save2" aria-hidden="true"></span><span class="label-pl">Zapisz zmiany</span><span class="label-en">Save changes</span>';
  save.setAttribute('aria-label', getLang()==='en' ? 'Save changes' : 'Zapisz zmiany');
  save.title = getLang()==='en' ? 'Save Event changes' : 'Zapisz zmiany Eventu';
  const back = wcMakeImgButton('btn_cofnij.png', 'wcSettingsBackBtn', getLang()==='en' ? 'Back' : 'Cofnij', ()=>{ modalClose(); openWorldCupEvent(); });
  actions.append(save, back);

  save.onclick = async ()=>{
    if(!wcRequireRoomAdminForEvent()) return;
    const name = String(nameInput.value || '').trim();
    const rawTeams = getTeamRows().map(row=>String(row.querySelector('.wcTeamNameInput')?.value || '').trim());
    if(name.length < 3){ showToast(getLang()==='en' ? 'Enter the Event name' : 'Wpisz nazwę Eventu'); return; }
    if(rawTeams.some(team=>!team)){
      showToast(getLang()==='en' ? 'Complete or delete the empty team row' : 'Uzupełnij albo usuń pusty wiersz drużyny');
      const emptyInput = getTeamRows().map(row=>row.querySelector('.wcTeamNameInput')).find(input=>!String(input?.value || '').trim());
      if(emptyInput){ startTeamEdit(emptyInput.closest('.wcTeamEditorRow')); }
      return;
    }
    const teams = rawTeams;
    if(teams.length < 2){ showToast(getLang()==='en' ? 'Enter at least two teams' : 'Wpisz co najmniej dwie drużyny'); return; }
    const uniqueTeams = new Set(teams.map(team=>team.toLocaleLowerCase()));
    if(uniqueTeams.size !== teams.length){
      showToast(getLang()==='en' ? 'Team names cannot be duplicated' : 'Nazwy drużyn nie mogą się powtarzać');
      return;
    }
    try{
      save.disabled = true;
      save.classList.add('wcBtnDisabled');
      await wcSetEventConfig({name, teams});
      await updateRoomEventButtonState();
      showToast(getLang()==='en' ? 'Event settings saved' : 'Zapisano ustawienia Eventu');
      modalClose();
      await openWorldCupEvent();
    }catch(error){
      console.error('wcOpenEventSettingsModal save failed', error);
      showToast(getLang()==='en' ? 'Could not save settings' : 'Nie udało się zapisać ustawień');
      save.disabled = false;
      save.classList.remove('wcBtnDisabled');
    }
  };

  body.append(eventInfo, nameWrap, activityNote, teamsWrap, note, actions);
  modalOpen(getLang()==='en' ? 'Event settings' : 'Ustawienia Eventu', body);
  const wcModal = el('modal');
  if(wcModal) wcModal.classList.add('worldcupMode');

}
function wcBuildShell(config=wcCurrentEventConfig()){
  wcEnsureEventStyles();
  const eventConfig = config || wcCurrentEventConfig();
  const eventNameSafe = escapeHtml(eventConfig.name || wcEventName());
  const body=document.createElement('div'); body.className='wcEventBody col'; body.dataset.eventTab='typing'; body.style.gap='12px';
  const top=document.createElement('div'); top.className='panel wcEventStatusBar'; top.style.flexWrap='wrap'; top.style.gap='10px'; top.style.alignItems='center';
  const eventDefinitions = wcGetEventDefinitions();
  const selectedEventId = wcCurrentEventId();
  const eventOptions = eventDefinitions.map(def=>{
    const label = escapeHtml(String(def?.label?.[getLang()] || def?.label?.pl || def?.defaultName?.pl || def?.id || 'Event'));
    return `<option value="${escapeHtml(def.id)}" ${def.id===selectedEventId?'selected':''}>${label}</option>`;
  }).join('');
  const selectedEventDefinition = eventDefinitions.find(def=>def.id === selectedEventId) || eventDefinitions[0] || {};
  const selectedEventLabel = escapeHtml(String(selectedEventDefinition?.label?.[getLang()] || selectedEventDefinition?.label?.pl || selectedEventDefinition?.defaultName?.pl || selectedEventDefinition?.id || 'Event'));
  const eventMenuItems = eventDefinitions.map(def=>{
    const label = escapeHtml(String(def?.label?.[getLang()] || def?.label?.pl || def?.defaultName?.pl || def?.id || 'Event'));
    const selected = def.id === selectedEventId;
    return `<button type="button" class="wcEventDropdownItem${selected ? ' selected' : ''}" role="option" aria-selected="${selected ? 'true' : 'false'}" data-event-id="${escapeHtml(def.id)}">
      <span class="wcEventDropdownItemMark" aria-hidden="true"></span>
      <span class="wcEventDropdownItemText">${label}</span>
      <span class="wcEventDropdownItemCheck" aria-hidden="true">✓</span>
    </button>`;
  }).join('');
  const eventIsActive = eventConfig.enabled !== false;
  const eventStatus = eventIsActive
    ? (getLang()==='en' ? 'ACTIVE' : 'AKTYWNY')
    : (getLang()==='en' ? 'INACTIVE' : 'NIEAKTYWNY');
  const activityControl = isAdmin()
    ? `<label id="wcEventActiveControl" class="wcQuickToggle ${eventIsActive ? 'active' : 'inactive'}" title="${getLang()==='en' ? 'Activate or deactivate this Event' : 'Aktywuj lub wyłącz ten Event'}">
        <input id="wcEventActiveToggle" class="wcQuickToggleInput" type="checkbox" ${eventIsActive ? 'checked' : ''} aria-label="${getLang()==='en' ? 'Event activity' : 'Aktywność Eventu'}">
        <span class="wcQuickToggleTrack" aria-hidden="true"><span class="wcQuickToggleKnob"></span></span>
        <span id="wcEventActiveLabel" class="wcQuickToggleLabel">${eventStatus}</span>
      </label>`
    : `<div class="chip wcEventStatusChip ${eventIsActive ? 'active' : 'inactive'}">${eventStatus}</div>`;
  top.innerHTML = `
    <div id="wcEventDropdown" class="wcEventDropdown">
      <button id="wcEventDropdownButton" class="wcEventDropdownButton" type="button" aria-haspopup="listbox" aria-expanded="false" aria-controls="wcEventDropdownMenu">
        <span class="wcEventDropdownGlow" aria-hidden="true"></span>
        <span id="wcEventDropdownLabel" class="wcEventDropdownLabel">${selectedEventLabel}</span>
        <span class="wcEventDropdownChevron" aria-hidden="true"></span>
      </button>
      <div id="wcEventDropdownMenu" class="wcEventDropdownMenu" role="listbox" aria-label="${getLang()==='en' ? 'Select Event' : 'Wybierz Event'}">
        ${eventMenuItems}
      </div>
      <select id="wcEventSelect" class="wcEventSelectNative" aria-hidden="true" tabindex="-1">${eventOptions}</select>
    </div>
    ${activityControl}
    <div class="chip">Pokój: <span id="wcRoomName">—</span></div>
    <div class="chip">Gracz: <span id="wcNick">—</span></div>
    <div class="chip">Mecze: <span id="wcMatchesCount">0</span></div>
    <div class="chip">Punkty: <span id="wcMyPoints">0</span></div>`;
  const topActions = document.createElement('div');
  topActions.id = 'wcTopActionBar';
  topActions.className = 'panel wcTopActionBar' + (isAdmin() ? '' : ' playerOnly');
  const adminBtns = document.createElement('div');
  adminBtns.className = 'wcAdminButtons wcTopAdminButtons';
  const wcSaveRoundButton = wcMakeImgButton('btn_zapisz_kolejke.png', 'wcSaveRoundBtn', getLang()==='en'?'Save round':'Zapisz kolejkę');
  adminBtns.append(
    wcMakeImgButton('btn_settings.png', 'wcSettingsBtn', getLang()==='en'?'Event settings':'Ustawienia Eventu'),
    wcMakeImgButton('btn_dodaj_kolejke.png', 'wcAddRoundBtn', getLang()==='en'?'Add round':'Dodaj kolejkę'),
    wcSaveRoundButton,
    wcMakeImgButton('btn_dodaj_wyniki.png', 'wcResultsBtn', getLang()==='en'?'Enter results':'Wpisz wyniki'),
    wcMakeImgButton('btn_zakoncz_kolejke.png', 'wcEndRoundBtn', getLang()==='en'?'End round':'Zakończ kolejkę'),
    wcMakeTextButton('wcEndEventBtn', getLang()==='en'?'End Event':'Zakończ Event')
  );
  const back = wcMakeImgButton('btn_cofnij.png', 'wcBackBtn', getLang()==='en'?'Back':'Cofnij', ()=>{ if(!closeEmbeddedEventsHost()) modalClose(); });
  const exit = wcMakeImgButton('btn_wyjscie.png', 'wcExitBtn', getLang()==='en'?'Exit':'Wyjście', ()=>{ if(!closeEmbeddedEventsHost()){ modalClose(); showScreen('room'); } });
  topActions.append(adminBtns, back, exit);
  const tabs = document.createElement('nav');
  tabs.className = 'wcEventTabs';
  tabs.setAttribute('aria-label', getLang()==='en' ? 'Event sections' : 'Sekcje Eventu');
  const sections = [['typing','Typowanie','Picks'],['players','Gracze','Players'],['ranking','Ranking','Ranking']];
  sections.forEach(([key,pl,en])=>{
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.eventTab = key;
    button.textContent = getLang()==='en' ? en : pl;
    button.setAttribute('aria-pressed', String(key==='typing'));
    button.addEventListener('click', ()=>{
      wcHideMobileScoreKeyboard();
      body.dataset.eventTab = key;
      tabs.querySelectorAll('button').forEach(tab=>tab.setAttribute('aria-pressed', String(tab===button)));
    });
    tabs.appendChild(button);
  });
  body.append(top, topActions, tabs);

  const grid = document.createElement('div');
  grid.className='wcEventGrid';

  const summary = document.createElement('div');
  summary.className='panel wcEventSummary';
  summary.innerHTML = `
    <div class="wcSideSection wcTop3Card wcEventTop3Card">
      <div class="wcTop3Head">
        <div><div class="wcTop3Title">${getLang()==='en' ? 'EVENT • TOP 3' : 'EVENT • TOP 3'}</div><div id="wcEventTop3Sub" class="wcTop3Sub">${getLang()==='en' ? 'Overall Event ranking' : 'Klasyfikacja całego Eventu'}</div></div>
        <div class="wcTop3Pulse" aria-hidden="true"></div>
      </div>
      <div id="wcEventTop3List" class="wcTop3List"></div>
    </div>
    <div class="wcSideSection wcTop3Card wcRoundTop3Card">
      <div class="wcTop3Head">
        <div><div id="wcRoundTop3Title" class="wcTop3Title">${getLang()==='en' ? 'ROUND • TOP 3' : 'KOLEJKA • TOP 3'}</div><div id="wcRoundTop3Sub" class="wcTop3Sub">${getLang()==='en' ? 'Ranking appears after results are saved' : 'Ranking pojawi się po wpisaniu wyników'}</div></div>
        <div class="wcTop3Pulse" aria-hidden="true"></div>
      </div>
      <div id="wcRoundTop3List" class="wcTop3List"></div>
    </div>
    <div class="wcEventTablePanel"><div id="wcEventTableButtonHost" style="width:100%"></div></div>`;
  const tableBtn = document.createElement('button');
  tableBtn.type = 'button';
  tableBtn.id = 'wcEventTableBtn';
  tableBtn.className = 'modernAppBtn sysModernBtn sysModernBtn--blue sysModernBtn--small sysModernBtn--wide wcEventTableBtn';
  tableBtn.innerHTML = `<span class="appBtnIcon ico-table" aria-hidden="true"></span><span class="label-pl">Tabela Eventu</span><span class="label-en">Event table</span>`;
  tableBtn.setAttribute('aria-label', getLang()==='en' ? 'Event table' : 'Tabela Eventu');
  tableBtn.title = getLang()==='en' ? 'Show all Event places' : 'Pokaż wszystkie miejsca Eventu';
  summary.querySelector('#wcEventTableButtonHost')?.appendChild(tableBtn);

  const center = document.createElement('div');
  center.className='panel wcEventLeft wcEventCenter';
  center.style.padding='16px';
  center.innerHTML = `<div class="row wcMatchesHeader" style="align-items:center;justify-content:space-between;gap:10px;margin:0 0 10px 0"><div class="title" style="margin:0"><span>${getLang()==='en' ? 'Matches' : 'Mecze'}</span><span class="wcMatchesTitleEvent"> — ${eventNameSafe}</span></div><div class="wcMaxMatchesLabel">${getLang()==='en' ? 'maximum 10' : 'maksymalnie 10'}</div></div><div id="wcMatchesList" class="col" style="gap:10px"></div><div class="wcEventFooter"><div id="wcDeadlineBox" class="wcDeadlineBox"></div><div id="wcPlayerActions" class="row wcPlayerActions wcPlayerSaveBar" style="display:flex;flex-wrap:wrap;justify-content:center;gap:10px"></div></div>`;
  const wcSavePicksButton = wcMakeImgButton('btn_zapisz_typy.png', 'wcSavePicksBtn', getLang()==='en'?'Save picks':'Zapisz typy');
  center.querySelector('.wcPlayerActions')?.append(wcSavePicksButton);

  const players = document.createElement('div');
  players.className='panel wcEventRight wcEventPlayersPanel';
  players.innerHTML = `<div class="wcPlayersHeader"><div class="title" style="margin:0"><span>${getLang()==='en' ? 'Players' : 'Gracze'}</span><span class="wcPlayersTitleEvent"> — ${eventNameSafe}</span></div></div><div id="wcPlayersList" class="playersList" style="overflow:auto;display:flex;flex-direction:column;gap:6px"></div>`;

  grid.append(summary,center,players);
  body.appendChild(grid);
  body._els = {
    eventSelect: ()=> body.querySelector('#wcEventSelect'),
    eventDropdown: ()=> body.querySelector('#wcEventDropdown'),
    eventDropdownButton: ()=> body.querySelector('#wcEventDropdownButton'),
    eventDropdownMenu: ()=> body.querySelector('#wcEventDropdownMenu'),
    eventDropdownItems: ()=> Array.from(body.querySelectorAll('.wcEventDropdownItem')),
    activeControl: ()=> body.querySelector('#wcEventActiveControl'),
    activeToggle: ()=> body.querySelector('#wcEventActiveToggle'),
    activeLabel: ()=> body.querySelector('#wcEventActiveLabel'),
    roomName: ()=> body.querySelector('#wcRoomName'),
    nick: ()=> body.querySelector('#wcNick'),
    matchesCount: ()=> body.querySelector('#wcMatchesCount'),
    myPoints: ()=> body.querySelector('#wcMyPoints'),
    matchesList: ()=> body.querySelector('#wcMatchesList'),
    savePicksBtn: ()=> body.querySelector('#wcSavePicksBtn'),
    saveRoundBtn: ()=> body.querySelector('#wcSaveRoundBtn'),
    adminPanel: ()=> body.querySelector('.wcAdminButtons'),
    playerActions: ()=> body.querySelector('#wcPlayerActions'),
    topActionBar: ()=> body.querySelector('#wcTopActionBar'),
    settingsBtn: ()=> body.querySelector('#wcSettingsBtn'),
    addRoundBtn: ()=> body.querySelector('#wcAddRoundBtn'),
    resultsBtn: ()=> body.querySelector('#wcResultsBtn'),
    endRoundBtn: ()=> body.querySelector('#wcEndRoundBtn'),
    endEventBtn: ()=> body.querySelector('#wcEndEventBtn'),
    eventTop3List: ()=> body.querySelector('#wcEventTop3List'),
    eventTop3Sub: ()=> body.querySelector('#wcEventTop3Sub'),
    roundTop3List: ()=> body.querySelector('#wcRoundTop3List'),
    roundTop3Title: ()=> body.querySelector('#wcRoundTop3Title'),
    roundTop3Sub: ()=> body.querySelector('#wcRoundTop3Sub'),
    eventTableBtn: ()=> body.querySelector('#wcEventTableBtn'),
    playersList: ()=> body.querySelector('#wcPlayersList')
  };
  return body;
}
async function wcComputeRanking(){
  const ranking = {};
  (lastPlayers||[]).forEach(p=>{ const uid = p.uid||p.id||p.playerUid||p.playerId; if(uid) ranking[uid] = {uid, nick:p.nick||'—', playerNo:p.playerNo||'', points:0}; });
  try{
    const roundsQs = await boot.getDocs(boot.query(wcRoundsCol(), boot.orderBy('roundNo','asc')));
    for(const rdoc of roundsQs.docs){
      const rd = rdoc.data()||{}; if(!rd.closedAt) continue;
      const matches = await wcFetchRoundMatches(rdoc.id);
      const picksQs = await boot.getDocs(wcPicksCol(rdoc.id));
      picksQs.forEach(pd=>{
        const data = pd.data() || {}; const uid = pd.id; const picks = data.picks || {};
        let pts = 0;
        matches.forEach(m=>{ const p = picks[m.id]||{}; const val = wcPointsForPick(p.home,p.away,m.resultHome,m.resultAway); if(val!=null) pts += val; });
        if(!ranking[uid]) ranking[uid] = {uid, nick: data.nick || uid, playerNo:data.playerNo || '', points:0};
        if(data.nick && (!ranking[uid].nick || ranking[uid].nick === uid)) ranking[uid].nick = data.nick;
        if(data.playerNo && !ranking[uid].playerNo) ranking[uid].playerNo = data.playerNo;
        ranking[uid].points += pts;
      });
    }
  }catch{}
  return Object.values(ranking).sort((a,b)=> b.points-a.points || String(a.nick).localeCompare(String(b.nick),'pl'));
}

function wcAssignPlaces(rows, tieKeyFn=(row)=>String(Number(row?.points||0))){
  let lastKey = null;
  let place = 0;
  return (rows || []).map((row,index)=>{
    const key = tieKeyFn(row);
    if(index === 0 || key !== lastKey) place = index + 1;
    lastKey = key;
    return {...row, place};
  });
}

function wcRenderTop3List(list, rows, emptyText){
  if(!list) return;
  list.innerHTML = '';
  const ranked = (rows || []).slice(0,3);
  if(!ranked.length){
    const empty = document.createElement('div');
    empty.className = 'wcTop3Empty';
    empty.textContent = emptyText;
    list.appendChild(empty);
    return;
  }
  ranked.forEach((row,index)=>{
    const placeNo = Number(row.place || index + 1);
    const item = document.createElement('div');
    item.className = 'wcTop3Row';
    item.dataset.place = String(Math.min(3, placeNo || index + 1));
    const place = document.createElement('div');
    place.className = 'wcTop3Place';
    place.textContent = String(placeNo || index + 1);
    const nick = document.createElement('div');
    nick.className = 'wcTop3Nick';
    nick.textContent = String(row.nick || '—');
    const points = document.createElement('div');
    points.className = 'wcTop3Points';
    points.textContent = getLang()==='en' ? `${Number(row.points||0)} pts` : `${Number(row.points||0)} pkt`;
    item.append(place,nick,points);
    list.appendChild(item);
  });
}

async function wcComputeRoundRanking(roundId){
  if(!roundId) return [];
  const matches = await wcFetchRoundMatches(roundId);
  const settled = matches.filter(m=>m.resultHome!==undefined && m.resultAway!==undefined && m.resultHome!==null && m.resultAway!==null);
  if(!settled.length) return [];
  const playerLookup = new Map();
  (lastPlayers || []).forEach(p=>{
    const uid = String(p?.uid || p?.id || p?.playerUid || p?.playerId || '');
    if(uid) playerLookup.set(uid, p);
  });
  const rows = [];
  try{
    const picksQs = await boot.getDocs(wcPicksCol(roundId));
    picksQs.forEach(pd=>{
      const data = pd.data() || {};
      const uid = pd.id;
      const picks = data.picks || {};
      let points = 0;
      let exactCount = 0;
      let outcomeCount = 0;
      settled.forEach(m=>{
        const pick = picks[m.id] || {};
        const value = wcPointsForPick(pick.home,pick.away,m.resultHome,m.resultAway);
        if(value === 3) exactCount += 1;
        else if(value === 1) outcomeCount += 1;
        if(value != null) points += value;
      });
      const roomPlayer = playerLookup.get(uid) || {};
      rows.push({
        uid,
        nick: data.nick || roomPlayer.nick || uid,
        playerNo: data.playerNo || roomPlayer.playerNo || '',
        points,
        exactCount,
        outcomeCount
      });
    });
  }catch(error){
    console.warn('wcComputeRoundRanking failed', error);
  }
  rows.sort((a,b)=>{
    if(b.points !== a.points) return b.points - a.points;
    if(b.exactCount !== a.exactCount) return b.exactCount - a.exactCount;
    if(b.outcomeCount !== a.outcomeCount) return b.outcomeCount - a.outcomeCount;
    return String(a.nick).localeCompare(String(b.nick),'pl');
  });
  return wcAssignPlaces(rows,row=>`${row.points}|${row.exactCount}|${row.outcomeCount}`);
}

async function wcResolveRoundTop3(state, activeMatches=[]){
  if(state?.activeRoundId){
    const rows = await wcComputeRoundRanking(state.activeRoundId);
    const resolvedCount = (activeMatches || []).filter(m=>m.resultHome!==undefined && m.resultAway!==undefined && m.resultHome!==null && m.resultAway!==null).length;
    return {
      roundId: state.activeRoundId,
      roundNo: Number(state.currentRoundNo || 1),
      rows,
      totalCount: activeMatches.length,
      resolvedCount,
      isActive: true
    };
  }
  try{
    const qs = await boot.getDocs(boot.query(wcRoundsCol(), boot.orderBy('roundNo','asc')));
    const closed = qs.docs.map(doc=>({id:doc.id,...(doc.data()||{})})).filter(r=>r.closedAt);
    const last = closed[closed.length-1];
    if(!last) return null;
    const matches = await wcFetchRoundMatches(last.id);
    const rows = await wcComputeRoundRanking(last.id);
    return {
      roundId:last.id,
      roundNo:Number(last.roundNo || closed.length || 1),
      rows,
      totalCount:matches.length,
      resolvedCount:matches.filter(m=>m.resultHome!==undefined && m.resultAway!==undefined && m.resultHome!==null && m.resultAway!==null).length,
      isActive:false
    };
  }catch(error){
    console.warn('wcResolveRoundTop3 failed', error);
    return null;
  }
}

async function openWorldCupEventTable(){
  const eventConfig = await wcGetEventConfig();
  const ranking = wcAssignPlaces(await wcComputeRanking(), row=>String(Number(row.points||0)));
  const body = document.createElement('div');
  body.className = 'col';
  body.style.gap = '14px';
  const info = document.createElement('div');
  info.className = 'sub';
  info.textContent = getLang()==='en' ? 'Complete Event standings.' : 'Pełna klasyfikacja Eventu.';
  const wrap = document.createElement('div');
  wrap.className = 'wcEventFullTableWrap';
  const table = document.createElement('table');
  table.className = 'wcEventFullTable';
  table.innerHTML = `<thead><tr><th style="width:80px">#</th><th>${getLang()==='en'?'Player':'Gracz'}</th><th style="width:130px">${getLang()==='en'?'Points':'Punkty'}</th></tr></thead>`;
  const tbody = document.createElement('tbody');
  if(!ranking.length){
    const tr = document.createElement('tr');
    const td = document.createElement('td');
    td.colSpan = 3;
    td.textContent = getLang()==='en' ? 'No ranking data.' : 'Brak danych rankingu.';
    td.style.textAlign = 'center';
    td.style.opacity = '.72';
    tr.appendChild(td);
    tbody.appendChild(tr);
  }else{
    ranking.forEach(row=>{
      const tr = document.createElement('tr');
      const place = document.createElement('td');
      place.className = 'wcEventFullTablePlace';
      place.textContent = String(row.place);
      const player = document.createElement('td');
      player.className = 'wcEventFullTablePlayer';
      player.textContent = String(row.nick || '—');
      const points = document.createElement('td');
      points.className = 'wcEventFullTablePoints';
      points.textContent = String(Number(row.points || 0));
      tr.append(place,player,points);
      tbody.appendChild(tr);
    });
  }
  table.appendChild(tbody);
  wrap.appendChild(table);
  const actions = document.createElement('div');
  actions.className = 'row';
  actions.style.justifyContent = 'center';
  const back = wcMakeImgButton('btn_cofnij.png','wcEventTableBackBtn',getLang()==='en'?'Back':'Cofnij',async()=>{
    modalClose();
    await openWorldCupEvent();
  });
  actions.appendChild(back);
  body.append(info,wrap,actions);
  modalOpen(`${getLang()==='en'?'Event table':'Tabela Eventu'} — ${eventConfig.name}`,body);
  const wcModal = el('modal');
  if(wcModal) wcModal.classList.add('worldcupMode');
  const closeBtn = el('modalClose');
  if(closeBtn){
    closeBtn.style.setProperty('display','none','important');
    closeBtn.style.setProperty('visibility','hidden','important');
    closeBtn.style.setProperty('pointer-events','none','important');
  }
}

async function saveWorldCupPicks(){
  if(!wcRequireEventActive()) return;
  const roundId = window.__wcState?.activeRoundId;
  if(!roundId){ showToast(getLang()==='en' ? 'No active round' : 'Brak aktywnej kolejki'); return; }
  const saveBtn = document.getElementById('wcSavePicksBtn');
  const roundMeta = await wcFetchRoundMeta(roundId);
  if(!(roundMeta.savedAt || roundMeta.status === 'saved')){ showToast(getLang()==='en' ? 'Round is not saved yet' : 'Kolejka nie jest jeszcze zapisana'); return; }
  if(wcIsTypingClosed(roundMeta)){ showToast(getLang()==='en' ? 'Typing is closed' : 'Typowanie jest zakończone'); return; }
  const matches = await wcFetchRoundMatches(roundId);
  const previous = await wcFetchMyPicksDoc(roundId);
  const previousComplete = previous.exists && wcHasCompletePicksForMatches(previous.picks, matches);
  if(previous.locked || previousComplete || wcArePicksSavedLocal(roundId)){
    showToast(getLang()==='en' ? 'Picks have already been saved and cannot be changed' : 'Typy zostały już zapisane i nie można ich poprawić');
    return;
  }
  const picks = {};
  document.querySelectorAll('.wcPickRow').forEach(row=>{
    const id = row.dataset.matchId;
    const home = clampInt(row.querySelector('.wcPickHome')?.value,0,99);
    const away = clampInt(row.querySelector('.wcPickAway')?.value,0,99);
    if(home!==null && away!==null) picks[id] = {home, away};
  });
  if(!matches.length || !wcHasCompletePicksForMatches(picks, matches)){
    showToast(getLang()==='en' ? 'Fill in all picks' : 'Uzupełnij wszystkie typy');
    return;
  }
  await boot.setDoc(wcPicksRef(roundId), {uid:userUid, playerNo:getPlayerNo(), nick:getNick(), picks, locked:true, savedAt: boot.serverTimestamp(), updatedAt: boot.serverTimestamp()}, {merge:true});
  wcMarkPicksSavedLocal(roundId);
  if(saveBtn){ saveBtn.disabled = true; saveBtn.style.display = 'none'; saveBtn.classList.add('wcPickLocked','wcBtnDisabled'); saveBtn.title = getLang()==='en' ? 'Picks saved' : 'Typy zapisane'; }
  const actions = document.getElementById('wcPlayerActions');
  if(actions) actions.style.display = 'none';
  document.querySelectorAll('.wcPickHome,.wcPickAway').forEach(inp=>{ inp.disabled = true; inp.classList.add('wcPickLocked'); });
  wcRenderDeadline(0, true);
  showToast(getLang()==='en' ? 'Picks saved. They cannot be changed.' : 'Zapisano typy. Nie można ich już poprawić.');
  await openWorldCupEvent();
}
async function saveWorldCupRound(){
  if(!wcRequireEventActive()) return;
  if(!isAdmin()){ showToast(getLang()==='en'?'Only admin can do this':'Tylko admin może to wykonać'); return; }
  const btn = document.getElementById('wcSaveRoundBtn');
  try{
    if(btn){ btn.disabled = true; btn.classList.add('wcBtnDisabled'); }
    const state = await wcGetState();
    if(!state.activeRoundId){ showToast(getLang()==='en'?'No active round':'Brak aktywnej kolejki'); return; }
    const roundMeta = await wcFetchRoundMeta(state.activeRoundId);
    if(wcIsTypingClosed(roundMeta)){ showToast(getLang()==='en'?'Typing is closed':'Typowanie jest zakończone'); return; }
    const matches = await wcFetchRoundMatches(state.activeRoundId);
    if(!matches.length){ showToast(getLang()==='en'?'No matches':'Brak meczów'); return; }

    // v2098: ten przycisk zapisuje kolejkę eventu, a nie typy admina.
    // Nie wymaga wpisywania typów w meczach — ma tylko zatwierdzić kolejkę,
    // żeby można było przejść dalej do „Wpisz wyniki”.
    await boot.setDoc(wcRoundRef(state.activeRoundId), {
      savedAt: boot.serverTimestamp(),
      status:'saved',
      updatedAt: boot.serverTimestamp()
    }, {merge:true});
    showToast(getLang()==='en'?'Round saved':'Zapisano kolejkę');
    await openWorldCupEvent();
  }catch(err){
    console.error('saveWorldCupRound failed', err);
    showToast(getLang()==='en'?'Could not save round':'Nie udało się zapisać kolejki');
  }finally{
    if(btn){ btn.disabled = false; btn.classList.remove('wcBtnDisabled'); }
  }
}
function wcAskTypingDeadlineMs(defaultMs){
  return new Promise(resolve=>{
    const host = document.getElementById('modal') || document.body;
    const overlay = document.createElement('div');
    overlay.style.position = 'absolute';
    overlay.style.inset = '0';
    overlay.style.zIndex = '999';
    overlay.style.display = 'flex';
    overlay.style.alignItems = 'center';
    overlay.style.justifyContent = 'center';
    overlay.style.background = 'rgba(0,0,0,.58)';
    overlay.style.backdropFilter = 'blur(6px)';
    overlay.style.webkitBackdropFilter = 'blur(6px)';
    const card = document.createElement('div');
    card.className = 'panel col';
    card.style.width = 'min(520px, 92vw)';
    card.style.padding = '18px';
    card.style.gap = '14px';
    card.style.borderRadius = '22px';
    card.style.boxShadow = '0 18px 60px rgba(0,0,0,.55)';
    const title = document.createElement('div');
    title.className = 'title';
    title.style.margin = '0';
    title.textContent = getLang()==='en' ? 'Set typing deadline' : 'Ustaw koniec typowania';
    const info = document.createElement('div');
    info.className = 'sub';
    info.textContent = getLang()==='en' ? `Choose date and time before saving the round: ${wcEventName()}.` : `Wybierz datę i godzinę przed zapisaniem kolejki: ${wcEventName()}.`;
    const input = document.createElement('input');
    input.type = 'datetime-local';
    input.className = 'input';
    input.value = toDateTimeLocal(defaultMs || wcDefaultDeadlineMs());
    const row = document.createElement('div');
    row.className = 'row';
    row.style.justifyContent = 'center';
    row.style.gap = '12px';
    row.style.flexWrap = 'wrap';
    const ok = document.createElement('button');
    ok.className = 'btn';
    ok.textContent = getLang()==='en' ? 'Save' : 'Zapisz';
    const cancel = document.createElement('button');
    cancel.className = 'btn';
    cancel.textContent = getLang()==='en' ? 'Back' : 'Cofnij';
    const close = (val)=>{ try{ overlay.remove(); }catch{} resolve(val); };
    ok.onclick = ()=>{
      const ms = Date.parse(input.value || '');
      if(!isFinite(ms)){ showToast(getLang()==='en'?'Set typing deadline':'Ustaw czas końca typowania'); return; }
      close(ms);
    };
    cancel.onclick = ()=> close(null);
    row.append(ok,cancel);
    card.append(title,info,input,row);
    overlay.appendChild(card);
    host.appendChild(overlay);
    setTimeout(()=>input.focus(),50);
  });
}

async function openWorldCupAddRoundModal(){
  if(!isAdmin()){ showToast(getLang()==='en'?'Only admin can do this':'Tylko admin może to wykonać'); return; }
  const eventState = await wcGetState();
  if(eventState.ended){ showToast(getLang()==='en' ? 'Event is ended' : 'EVENT ZAKOŃCZONY'); return; }
  if(!wcRequireEventActive()) return;
  const eventConfig = await wcGetEventConfig();
  const eventTeams = eventConfig.teams;
  const pending = [];
  const body = document.createElement('div'); body.className='col'; body.style.gap='12px';
  const row = document.createElement('div'); row.className='row'; row.style.flexWrap='wrap'; row.style.alignItems='end';
  const mk = (label)=>{ const wrap=document.createElement('div'); wrap.className='col'; wrap.style.flex='1'; wrap.style.minWidth='240px'; const l=document.createElement('div'); l.className='sub'; l.textContent=label; const s=document.createElement('select'); s.className='mqClubSelect'; eventTeams.forEach(t=>{ const o=document.createElement('option'); o.value=t; o.textContent=t; s.appendChild(o);}); wrap.append(l,s); return [wrap,s]; };
  const [hw,hs] = mk(getLang()==='en'?'Home':'Gospodarz'); const [aw,as] = mk(getLang()==='en'?'Away':'Gość');
  const add = document.createElement('button'); add.id='wcAddMatchBtn'; add.type='button'; add.className='btn'; add.textContent = getLang()==='en' ? '+ Add match' : '+ Dodaj mecz'; add.style.borderRadius='14px'; add.style.padding='8px 14px'; add.style.minHeight='38px'; add.style.fontWeight='900'; add.style.whiteSpace='nowrap'; add.style.background='rgba(34,52,94,.78)'; add.style.border='1px solid rgba(255,255,255,.16)'; add.style.color='#fff'; add.style.boxShadow='inset 0 0 0 1px rgba(255,255,255,.04)';
  row.append(hw,aw,add); body.appendChild(row);
  const list = document.createElement('div'); list.className='panel'; list.style.padding='12px'; list.style.maxHeight='34vh'; list.style.overflow='auto'; body.appendChild(list);
  const render=()=>{
    list.innerHTML='';
    add.disabled = pending.length >= 10;
    add.classList.toggle('wcBtnDisabled', pending.length >= 10);
    add.textContent = getLang()==='en' ? `+ Add match (${pending.length}/10)` : `+ Dodaj mecz (${pending.length}/10)`;
    if(!pending.length){ const e=document.createElement('div'); e.className='sub'; e.textContent=getLang()==='en'?'No matches added yet. Maximum: 10.':'Nie dodano jeszcze meczów. Maksymalnie: 10.'; list.appendChild(e); return;}
    pending.forEach((m,idx)=>{ const r=document.createElement('div'); r.className='row'; r.style.justifyContent='space-between'; r.style.alignItems='center'; r.style.padding='8px 10px'; r.style.border='1px solid rgba(255,255,255,.10)'; r.style.borderRadius='12px'; r.style.background='rgba(0,0,0,.14)'; const txt=document.createElement('div'); txt.style.fontWeight='900'; txt.textContent=`${idx+1}. ${m.home} — ${m.away}`; const del=makeSysImgButton('btn_delete.png',{cls:'sysBtn small', alt:getLang()==='en'?'Delete':'Usuń', title:getLang()==='en'?'Delete':'Usuń', onClick:()=>{ pending.splice(idx,1); render(); }}); r.append(txt,del); list.appendChild(r);});
  }; render();
  add.onclick=()=>{
    if(pending.length >= 10){ showToast(getLang()==='en'?'Maximum 10 matches':'Maksymalnie 10 meczów'); return; }
    if(!hs.value || !as.value || hs.value===as.value){ showToast(getLang()==='en'?'Choose two different teams':'Wybierz dwie różne drużyny'); return; }
    pending.push({home:hs.value, away:as.value}); render();
  };
  const footer = document.createElement('div'); footer.className='row'; footer.style.justifyContent='center'; footer.style.flexWrap='wrap'; footer.style.gap='12px';
  const save=wcMakeImgButton('btn_zapisz_kolejke.png', 'wcModalSaveRoundBtn', getLang()==='en'?'Save round':'Zapisz kolejkę');
  const back=wcMakeImgButton('btn_cofnij.png', 'wcModalBackBtn', getLang()==='en'?'Back':'Cofnij', ()=>{ modalClose(); openWorldCupEvent(); });
  footer.append(save,back); body.appendChild(footer);
  save.onclick = async ()=>{
    if(!pending.length){ showToast(getLang()==='en'?'Add at least one match':'Dodaj przynajmniej jeden mecz'); return; }
    if(pending.length > 10){ showToast(getLang()==='en'?'Maximum 10 matches':'Maksymalnie 10 meczów'); return; }
    const deadlineMs = await wcAskTypingDeadlineMs(wcDefaultDeadlineMs());
    if(!deadlineMs) return;
    try{
      save.disabled = true;
      save.classList.add('wcBtnDisabled');
      const state = await wcGetState();
      const roundId = state.activeRoundId || `round_${Date.now()}`;
      const roundNo = state.activeRoundId ? (state.currentRoundNo || state.nextRoundNo || 1) : (state.nextRoundNo || 1);
      await boot.setDoc(wcRoundRef(roundId), {roundNo, typingDeadlineMs: deadlineMs, createdAt: boot.serverTimestamp(), updatedAt: boot.serverTimestamp(), savedAt: boot.serverTimestamp(), status:'saved', closedAt: null}, {merge:true});
      const existing = await wcFetchRoundMatches(roundId);
      let order = existing.length + 1;
      for(const m of pending){ await boot.addDoc(wcMatchesCol(roundId), {home:m.home, away:m.away, order:order++, createdAt: boot.serverTimestamp()}); }
      await wcSetState({activeRoundId: roundId, currentRoundNo: roundNo, nextRoundNo: Math.max(roundNo+1, state.nextRoundNo||1), ended:false});
      showToast(getLang()==='en' ? 'Round saved' : 'Zapisano kolejkę');
      modalClose();
      await openWorldCupEvent();
    }catch(err){
      console.error('openWorldCupAddRoundModal save failed', err);
      showToast(getLang()==='en' ? 'Could not save round' : 'Nie udało się zapisać kolejki');
      save.disabled = false;
      save.classList.remove('wcBtnDisabled');
    }
  };
  modalOpen(`${getLang()==='en' ? 'Round' : 'Kolejka'} — ${eventConfig.name}`, body);
}
async function openWorldCupResultsModal(){
  if(!wcRequireEventActive()) return;
  if(!isAdmin()){ showToast(getLang()==='en'?'Only admin can do this':'Tylko admin może to wykonać'); return; }
  const state = await wcGetState();
  if(!state.activeRoundId){ showToast(getLang()==='en' ? 'No active round' : 'Brak aktywnej kolejki'); return; }
  const roundMeta = await wcFetchRoundMeta(state.activeRoundId);
  if(!roundMeta.savedAt && roundMeta.status !== 'saved'){ showToast(getLang()==='en'?'Save round first':'Najpierw zapisz kolejkę'); return; }
  // v2111: admin może otworzyć wpisywanie wyników po zapisaniu kolejki.
  // Typowanie graczy pozostaje bez zmian; zapis wyników nadal tylko dla admina.
  const matches = await wcFetchRoundMatches(state.activeRoundId);
  const body = document.createElement('div'); body.className='col'; body.style.gap='10px';
  matches.forEach(m=>{
    const row = document.createElement('div'); row.className='matchCard'; row.style.gridTemplateColumns='1fr 120px 1fr';
    const t1 = document.createElement('div'); t1.className='team'; t1.textContent=m.home;
    const mid = document.createElement('div'); mid.className='scoreBox';
    const i1=document.createElement('input'); i1.type='text'; i1.inputMode='numeric'; i1.pattern='[0-9]*'; i1.maxLength=2; i1.className='scoreInput'; i1.value=m.resultHome ?? ''; i1.oninput=()=>{ i1.value=String(i1.value||'').replace(/\D/g,'').slice(0,2); };
    const sep=document.createElement('span'); sep.className='sep'; sep.textContent=':';
    const i2=document.createElement('input'); i2.type='text'; i2.inputMode='numeric'; i2.pattern='[0-9]*'; i2.maxLength=2; i2.className='scoreInput'; i2.value=m.resultAway ?? ''; i2.oninput=()=>{ i2.value=String(i2.value||'').replace(/\D/g,'').slice(0,2); };
    mid.append(i1,sep,i2);
    const t2 = document.createElement('div'); t2.className='team'; t2.style.justifyContent='flex-end'; t2.textContent=m.away;
    row.append(t1,mid,t2); row.dataset.matchId=m.id; row._home=i1; row._away=i2; body.appendChild(row);
  });
  const footer=document.createElement('div'); footer.className='row'; footer.style.justifyContent='center'; footer.style.flexWrap='wrap'; footer.style.gap='12px';
  const save=wcMakeImgButton('btn_zapisz_wyniki.png', 'wcSaveResultsBtn', getLang()==='en'?'Save results':'Zapisz wyniki');
  const back=wcMakeImgButton('btn_cofnij.png', 'wcResultsBackBtn', getLang()==='en'?'Back':'Cofnij', ()=>{ modalClose(); openWorldCupEvent(); });
  footer.append(save,back); body.appendChild(footer);
  save.onclick = async ()=>{
    const originalById = new Map(matches.map(m=>[String(m.id), m]));
    const changed = [];
    for(const row of body.querySelectorAll('.matchCard')){
      const rh = clampInt(row._home.value,0,99); const ra = clampInt(row._away.value,0,99);
      if(rh===null || ra===null){ showToast(getLang()==='en'?'Fill all results':'Uzupełnij wszystkie wyniki'); return; }
      const prev = originalById.get(String(row.dataset.matchId));
      if(!prev || prev.resultHome !== rh || prev.resultAway !== ra){
        changed.push({id:row.dataset.matchId, rh, ra});
      }
    }
    if(!changed.length){
      showToast(getLang()==='en'?'No result changes to save':'Brak zmian wyników do zapisania');
      return;
    }
    for(const item of changed){
      await boot.updateDoc(boot.doc(wcMatchesCol(state.activeRoundId), item.id), {resultHome: item.rh, resultAway: item.ra, updatedAt: boot.serverTimestamp()});
    }
    await boot.setDoc(wcRoundRef(state.activeRoundId), {
      typingDeadlineMs: Date.now(),
      typingClosedAt: boot.serverTimestamp(),
      updatedAt: boot.serverTimestamp()
    }, {merge:true});
    showToast(getLang()==='en'?'Results saved. Admin can correct them later.':'Wyniki zapisane. Administrator może je później poprawić.');
    modalClose();
    await openWorldCupEvent();
  };
  modalOpen(`${getLang()==='en' ? 'Results' : 'Wyniki'} — ${wcEventName()}`, body);
  const wcModal = el('modal');
  if(wcModal) wcModal.classList.add('worldcupMode');
  wcAttachMobileScoreKeyboard(body);
}
async function endWorldCupRound(){
  if(!wcRequireEventActive()) return;
  if(!isAdmin()){ showToast(getLang()==='en'?'Only admin can do this':'Tylko admin może to wykonać'); return; }
  const state = await wcGetState();
  if(!state.activeRoundId){ showToast(getLang()==='en'?'No active round':'Brak aktywnej kolejki'); return; }
  const matches = await wcFetchRoundMatches(state.activeRoundId);
  if(!matches.length){ showToast(getLang()==='en'?'No matches':'Brak meczów'); return; }
  if(matches.some(m=>m.resultHome===undefined || m.resultAway===undefined || m.resultHome===null || m.resultAway===null)){
    showToast(getLang()==='en'?'Enter all results first':'Najpierw wpisz wszystkie wyniki'); return;
  }
  await boot.setDoc(wcRoundRef(state.activeRoundId), {closedAt: boot.serverTimestamp()}, {merge:true});
  await wcSetState({activeRoundId:null, currentRoundNo:(state.nextRoundNo||((state.currentRoundNo||1)+1))});
  showToast(getLang()==='en'?'Round ended':'Zakończono kolejkę');
  await openWorldCupEvent();
}
async function wcConfirmEndEvent(){
  return new Promise(resolve=>{
    const host = document.getElementById('modal') || document.body;
    const overlay = document.createElement('div');
    overlay.style.position = 'absolute';
    overlay.style.inset = '0';
    overlay.style.zIndex = '1000';
    overlay.style.display = 'flex';
    overlay.style.alignItems = 'center';
    overlay.style.justifyContent = 'center';
    overlay.style.background = 'rgba(0,0,0,.58)';
    overlay.style.backdropFilter = 'blur(6px)';
    overlay.style.webkitBackdropFilter = 'blur(6px)';

    const card = document.createElement('div');
    card.className = 'panel col';
    card.style.width = 'min(620px, 92vw)';
    card.style.padding = '22px';
    card.style.gap = '18px';
    card.style.borderRadius = '22px';
    card.style.boxShadow = '0 18px 60px rgba(0,0,0,.55)';
    card.style.textAlign = 'center';

    const title = document.createElement('div');
    title.className = 'title';
    title.style.margin = '0';
    title.textContent = getLang()==='en' ? 'End the whole Event?' : 'Czy zakończyć cały Event?';

    const info = document.createElement('div');
    info.className = 'sub';
    info.textContent = getLang()==='en'
      ? 'After confirmation, the final winners screen will be shown for 10 seconds.'
      : 'Po potwierdzeniu pojawi się na 10 sekund ekran zwycięzców i klasyfikacji końcowej.';

    const row = document.createElement('div');
    row.className = 'row';
    row.style.justifyContent = 'center';
    row.style.gap = '18px';
    row.style.flexWrap = 'wrap';

    const yes = makeSysImgButton('btn_tak.png', {cls:'sysBtn', alt:getLang()==='en'?'YES, END EVENT':'TAK, ZAKOŃCZ EVENT', title:getLang()==='en'?'YES, END EVENT':'TAK, ZAKOŃCZ EVENT'});
    const no = makeSysImgButton('btn_nie.png', {cls:'sysBtn', alt:getLang()==='en'?'NO / CANCEL':'NIE / ANULUJ', title:getLang()==='en'?'NO / CANCEL':'NIE / ANULUJ'});

    const finish = (val)=>{ try{ overlay.remove(); }catch{} resolve(val); };
    yes.onclick = ()=> finish(true);
    no.onclick = ()=> finish(false);

    row.append(yes, no);
    card.append(title, info, row);
    overlay.appendChild(card);
    overlay.addEventListener('click', e=>{ if(e.target === overlay) finish(false); });
    host.appendChild(overlay);
  });
}
function wcShowFinalWinnersForFiveSeconds(ranking){
  return new Promise(resolve=>{
    const isEn = getLang && getLang()==='en';
    const rows = Array.isArray(ranking) ? ranking.slice() : [];
    const top = [rows[0], rows[1], rows[2]];
    const restLeft = rows.slice(3,8);
    const restRight = rows.slice(8,12);
    const ptsLabel = (n)=> isEn ? `${Number(n||0)} pts` : `${Number(n||0)} pkt`;
    const safe = (v)=> String(v ?? '—');

    const screen = document.createElement('div');
    screen.className = 'wcFinalScreen';
    screen.style.cssText = [
      'position:relative',
      'width:min(1680px,96vw)',
      'min-height:min(820px,86vh)',
      'overflow:hidden',
      'border-radius:26px',
      'border:1px solid rgba(0,188,255,.75)',
      'background:radial-gradient(circle at 50% 28%, rgba(14,82,150,.52), rgba(3,16,38,.96) 58%, rgba(0,7,18,.98) 100%)',
      'box-shadow:0 22px 80px rgba(0,0,0,.68), inset 0 0 80px rgba(0,170,255,.16)',
      'color:#fff',
      'font-family:inherit',
      'padding:28px 34px 22px',
      'display:flex',
      'flex-direction:column',
      'gap:14px'
    ].join(';');

    const confetti = document.createElement('div');
    confetti.style.cssText = 'position:absolute;inset:0;pointer-events:none;opacity:.85;background:radial-gradient(circle at 15% 12%, rgba(255,205,60,.45) 0 2px, transparent 3px),radial-gradient(circle at 32% 8%, rgba(42,185,255,.5) 0 2px, transparent 3px),radial-gradient(circle at 74% 11%, rgba(255,202,45,.55) 0 2px, transparent 3px),radial-gradient(circle at 88% 20%, rgba(65,170,255,.45) 0 2px, transparent 3px),radial-gradient(circle at 52% 15%, rgba(255,255,255,.35) 0 1px, transparent 3px);';
    screen.appendChild(confetti);

    const topBar = document.createElement('div');
    topBar.style.cssText = 'position:relative;z-index:2;display:grid;grid-template-columns:180px 1fr 180px;align-items:start;gap:14px;';
    const logo = document.createElement('div');
    logo.style.cssText = 'font-size:42px;font-weight:1000;line-height:.85;color:#36c8ff;text-shadow:0 0 20px rgba(0,198,255,.75);letter-spacing:-2px;';
    logo.innerHTML = 'RN<br>APP';
    const titleWrap = document.createElement('div');
    titleWrap.style.cssText = 'text-align:center;text-transform:uppercase;';
    const eventSmall = document.createElement('div');
    eventSmall.style.cssText = 'font-size:24px;letter-spacing:12px;color:#ffd36d;font-weight:900;margin-bottom:2px;';
    eventSmall.textContent = 'EVENT';
    const title = document.createElement('div');
    title.style.cssText = 'font-size:clamp(38px,5.2vw,78px);line-height:.95;font-weight:1000;letter-spacing:1px;text-shadow:0 5px 16px rgba(0,0,0,.8);';
    title.innerHTML = `<span style="color:#f8fbff">${escapeHtml(wcEventName())}</span> <span style="color:#ffd35a">${isEn ? 'FINISHED' : 'ZAKOŃCZONY'}</span>`;
    const sub = document.createElement('div');
    sub.style.cssText = 'margin-top:8px;font-size:clamp(16px,1.6vw,26px);font-weight:900;letter-spacing:1px;color:#f5f8ff;';
    sub.textContent = isEn ? 'THANK YOU ALL FOR PARTICIPATING!' : 'DZIĘKUJEMY WSZYSTKIM ZA UDZIAŁ!';
    titleWrap.append(eventSmall,title,sub);
    const badge = document.createElement('div');
    badge.style.cssText = 'justify-self:end;text-align:center;border:1px solid rgba(255,211,90,.65);border-radius:0 0 18px 18px;padding:10px 12px;background:rgba(0,13,33,.7);box-shadow:inset 0 0 28px rgba(255,210,80,.08);font-weight:1000;';
    badge.innerHTML = `<div style="font-size:34px">🏆</div><div>TYPER</div><div style="font-size:12px;color:#dbe8ff">${escapeHtml(wcEventName())}</div>`;
    topBar.append(logo,titleWrap,badge);
    screen.appendChild(topBar);

    const main = document.createElement('div');
    main.style.cssText = 'position:relative;z-index:2;display:grid;grid-template-columns:minmax(250px,360px) 1fr minmax(250px,360px);gap:22px;align-items:end;flex:1;min-height:360px;';

    const makeList = (items, startNo)=>{
      const box = document.createElement('div');
      box.style.cssText = 'align-self:center;border:1px solid rgba(0,190,255,.55);border-radius:18px;background:linear-gradient(180deg,rgba(4,20,49,.82),rgba(1,10,26,.7));box-shadow:inset 0 0 30px rgba(0,195,255,.09);padding:18px 20px;min-height:230px;';
      const h = document.createElement('div');
      h.style.cssText = 'font-size:22px;font-weight:1000;text-align:center;margin-bottom:12px;letter-spacing:.5px;';
      h.textContent = isEn ? 'FINAL STANDINGS' : 'KLASYFIKACJA KOŃCOWA';
      box.appendChild(h);
      if(!items.length){
        const empty = document.createElement('div');
        empty.style.cssText = 'opacity:.7;text-align:center;padding:28px 0;font-weight:800;';
        empty.textContent = '—';
        box.appendChild(empty);
        return box;
      }
      items.forEach((r,i)=>{
        const row = document.createElement('div');
        row.style.cssText = 'display:grid;grid-template-columns:44px 1fr auto;gap:10px;align-items:center;padding:9px 0;border-top:1px solid rgba(54,196,255,.18);font-size:20px;';
        row.innerHTML = `<div style="color:#22c7ff;font-weight:1000">${startNo+i}.</div><div style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${safe(r?.nick)}</div><div style="color:#22c7ff;font-weight:1000">${ptsLabel(r?.points)}</div>`;
        box.appendChild(row);
      });
      if(rows.length > 12 && startNo >= 9){
        const more = document.createElement('div');
        more.style.cssText = 'text-align:center;color:#9fb6d8;font-weight:800;padding-top:10px;border-top:1px solid rgba(54,196,255,.14);';
        more.textContent = isEn ? '... and other players' : '... i pozostali gracze';
        box.appendChild(more);
      }
      return box;
    };

    const podium = document.createElement('div');
    podium.style.cssText = 'display:flex;align-items:flex-end;justify-content:center;gap:18px;min-width:0;';
    const makePodium = (r, place)=>{
      const cfg = place===1
        ? {h:215, w:260, c:'#ffd35a', glow:'rgba(255,205,45,.65)', medal:'🥇'}
        : place===2
          ? {h:165, w:230, c:'#dfe7f2', glow:'rgba(210,230,255,.42)', medal:'🥈'}
          : {h:145, w:230, c:'#d88642', glow:'rgba(255,142,50,.42)', medal:'🥉'};
      const card = document.createElement('div');
      card.style.cssText = `width:${cfg.w}px;text-align:center;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;`;
      const avatar = document.createElement('div');
      avatar.style.cssText = `width:${place===1?164:136}px;height:${place===1?164:136}px;border-radius:50%;border:5px solid ${cfg.c};background:radial-gradient(circle at 50% 35%,rgba(45,160,255,.55),rgba(1,14,32,.98));box-shadow:0 0 34px ${cfg.glow};display:flex;align-items:center;justify-content:center;font-size:${place===1?72:58}px;margin-bottom:8px;position:relative;`;
      avatar.innerHTML = `<span style="filter:drop-shadow(0 4px 8px #000)">👤</span><span style="position:absolute;top:-30px;font-size:42px">${cfg.medal}</span>`;
      const name = document.createElement('div');
      name.style.cssText = `min-width:${Math.max(200,cfg.w-18)}px;background:linear-gradient(180deg,rgba(6,12,24,.95),rgba(0,3,12,.95));border:2px solid ${cfg.c};border-radius:12px;padding:10px 12px;margin-bottom:-8px;box-shadow:0 0 22px ${cfg.glow};font-size:${place===1?25:21}px;font-weight:1000;`;
      name.innerHTML = `<div style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${safe(r?.nick)}</div><div style="color:${cfg.c};font-size:${place===1?27:22}px;margin-top:3px">${ptsLabel(r?.points)}</div>`;
      const base = document.createElement('div');
      base.style.cssText = `width:${cfg.w}px;height:${cfg.h}px;border-radius:18px 18px 0 0;background:linear-gradient(180deg,${cfg.c},rgba(70,45,10,.85));box-shadow:0 0 38px ${cfg.glow}, inset 0 18px 40px rgba(255,255,255,.22), inset 0 -24px 40px rgba(0,0,0,.32);display:flex;align-items:center;justify-content:center;color:white;text-shadow:0 4px 10px rgba(0,0,0,.8);font-size:${place===1?92:78}px;font-weight:1000;`;
      base.textContent = String(place);
      card.append(avatar,name,base);
      return card;
    };
    podium.append(makePodium(top[1],2), makePodium(top[0],1), makePodium(top[2],3));

    main.append(makeList(restLeft,4), podium, makeList(restRight,9));
    screen.appendChild(main);

    const bottom = document.createElement('div');
    bottom.style.cssText = 'position:relative;z-index:2;border-top:1px solid rgba(0,185,255,.4);padding-top:14px;display:grid;grid-template-columns:1fr auto 1fr;align-items:center;gap:18px;';
    const leftBtns = document.createElement('div');
    leftBtns.style.cssText = 'justify-self:end;display:flex;gap:18px;';
    const stats = document.createElement('div');
    stats.style.cssText = 'min-width:250px;text-align:center;padding:12px 20px;border:1px solid rgba(92,180,255,.65);border-radius:14px;background:linear-gradient(180deg,rgba(9,35,75,.95),rgba(0,13,35,.95));font-weight:1000;font-size:22px;box-shadow:0 0 18px rgba(0,145,255,.22);';
    stats.innerHTML = '▥ &nbsp; ' + (isEn ? 'EVENT STATS' : 'STATYSTYKI EVENTU');
    const newEvent = document.createElement('div');
    newEvent.style.cssText = 'min-width:260px;text-align:center;padding:13px 20px;border:2px solid rgba(255,205,70,.85);border-radius:14px;background:linear-gradient(180deg,rgba(70,48,8,.95),rgba(9,13,28,.95));font-weight:1000;font-size:23px;color:#ffd35a;box-shadow:0 0 24px rgba(255,200,40,.35);';
    newEvent.innerHTML = '🏆 &nbsp; ' + (isEn ? 'NEW EVENT' : 'NOWY EVENT');
    const exit = document.createElement('div');
    exit.style.cssText = 'min-width:230px;text-align:center;padding:12px 20px;border:1px solid rgba(92,180,255,.65);border-radius:14px;background:linear-gradient(180deg,rgba(9,35,75,.95),rgba(0,13,35,.95));font-weight:1000;font-size:22px;box-shadow:0 0 18px rgba(0,145,255,.22);';
    exit.innerHTML = '⇱ &nbsp; ' + (isEn ? 'EXIT' : 'WYJŚCIE');
    leftBtns.append(stats);
    const rightBtns = document.createElement('div');
    rightBtns.style.cssText = 'justify-self:start;display:flex;gap:18px;';
    rightBtns.append(exit);
    const center = document.createElement('div');
    center.style.cssText = 'display:flex;flex-direction:column;align-items:center;gap:8px;';
    center.appendChild(newEvent);
    const timer = document.createElement('div');
    timer.style.cssText = 'font-size:19px;color:#d9e5f8;font-weight:800;';
    let left = 10;
    timer.innerHTML = (isEn ? 'This screen will close in ' : 'Ten ekran zamknie się za ') + `<span style="color:#ffd35a;font-size:24px">${left}</span>` + (isEn ? ' seconds' : ' sekund');
    center.appendChild(timer);
    bottom.append(leftBtns, center, rightBtns);
    screen.appendChild(bottom);

    modalOpen(isEn ? `${wcEventName()} finished` : `${wcEventName()} — ZAKOŃCZONY`, screen);
    const m = document.getElementById('modal');
    const c = document.getElementById('modalClose');
    if(m){
      m.classList.add('worldcupMode');
      m.style.maxWidth = '98vw';
    }
    if(c){
      c.style.setProperty('display','none','important');
      c.style.setProperty('visibility','hidden','important');
      c.style.setProperty('pointer-events','none','important');
    }
    const intv = setInterval(()=>{
      left = Math.max(0, left-1);
      timer.innerHTML = (isEn ? 'This screen will close in ' : 'Ten ekran zamknie się za ') + `<span style="color:#ffd35a;font-size:24px">${left}</span>` + (isEn ? ' seconds' : ' sekund');
    }, 1000);
    setTimeout(async ()=>{
      try{ clearInterval(intv); }catch{}
      try{ modalClose(); }catch{}
      resolve();
    }, 10000);
  });
}

async function endWorldCupEvent(){
  if(!wcRequireEventActive()) return;
  if(!isAdmin()){ showToast(getLang()==='en'?'Only admin can do this':'Tylko admin może to wykonać'); return; }
  const state = await wcGetState();
  if(state.activeRoundId){
    showToast(getLang()==='en' ? 'End the current round first' : 'Najpierw zakończ aktywną kolejkę');
    return;
  }
  const ranking = await wcComputeRanking();
  if(!ranking.length){
    showToast(getLang()==='en' ? 'No ranking to announce' : 'Brak rankingu do ogłoszenia');
    return;
  }

  const ok = await wcConfirmEndEvent();
  if(!ok) return;

  await wcSetState({ended:true, endedAt: boot.serverTimestamp(), activeRoundId:null});
  await wcSetEventConfig({enabled:false});
  await updateRoomEventButtonState();
  await wcShowFinalWinnersForFiveSeconds(ranking);
  await openWorldCupEvent();
}

function wcInitEventDropdown(body, select){
  const root = body?._els?.eventDropdown ? body._els.eventDropdown() : null;
  const button = body?._els?.eventDropdownButton ? body._els.eventDropdownButton() : null;
  const menu = body?._els?.eventDropdownMenu ? body._els.eventDropdownMenu() : null;
  const items = body?._els?.eventDropdownItems ? body._els.eventDropdownItems() : [];
  if(!root || !button || !menu || !select || !items.length) return;

  const setOpen = (open, focusSelected=false)=>{
    root.classList.toggle('open', !!open);
    button.setAttribute('aria-expanded', open ? 'true' : 'false');
    if(open && focusSelected){
      const selected = items.find(item=>item.getAttribute('aria-selected') === 'true') || items[0];
      window.setTimeout(()=>selected?.focus(), 0);
    }
  };
  const moveFocus = (fromIndex, delta)=>{
    const next = (fromIndex + delta + items.length) % items.length;
    items[next]?.focus();
  };

  button.addEventListener('click', ()=> setOpen(!root.classList.contains('open'), !root.classList.contains('open')));
  button.addEventListener('keydown', event=>{
    if(event.key === 'ArrowDown' || event.key === 'ArrowUp'){
      event.preventDefault();
      setOpen(true, true);
    }else if(event.key === 'Escape'){
      setOpen(false);
    }
  });

  items.forEach((item, index)=>{
    item.addEventListener('click', ()=>{
      const eventId = String(item.dataset.eventId || '').trim();
      setOpen(false);
      if(!eventId || eventId === select.value){
        button.focus();
        return;
      }
      select.value = eventId;
      select.dispatchEvent(new Event('change', {bubbles:true}));
    });
    item.addEventListener('keydown', event=>{
      if(event.key === 'ArrowDown'){
        event.preventDefault();
        moveFocus(index, 1);
      }else if(event.key === 'ArrowUp'){
        event.preventDefault();
        moveFocus(index, -1);
      }else if(event.key === 'Home'){
        event.preventDefault();
        items[0]?.focus();
      }else if(event.key === 'End'){
        event.preventDefault();
        items[items.length - 1]?.focus();
      }else if(event.key === 'Escape'){
        event.preventDefault();
        setOpen(false);
        button.focus();
      }
    });
  });

  body.addEventListener('click', event=>{
    if(!root.contains(event.target)) setOpen(false);
  });
}

async function renderWorldCupEvent(){
  if(!currentRoomCode){ showToast(getLang()==='en'?'No room':'Brak pokoju'); return; }
  await wcLoadEventCatalogData();
  const storedEventConfig = await wcGetEventConfig();
  const state = await wcGetState();
  const eventConfig = {
    ...storedEventConfig,
    enabled: storedEventConfig.enabled !== false && !state.ended
  };
  window.__wcEventConfig = eventConfig;
  wcHideMobileScoreKeyboard();
  const body = wcBuildShell(eventConfig);
  modalOpen(eventConfig.name, body);
  const wcModal = el('modal');
  if(wcModal) wcModal.classList.add('worldcupMode');
  const wcCloseBtn = el('modalClose');
  if(wcCloseBtn){
    wcCloseBtn.style.setProperty('display','none','important');
    wcCloseBtn.style.setProperty('visibility','hidden','important');
    wcCloseBtn.style.setProperty('pointer-events','none','important');
  }
  body._els.roomName().textContent = currentRoom?.name || currentRoomCode || '—';
  body._els.nick().textContent = getNick() || '—';
  const wcAdminMode = isAdmin();
  body._els.adminPanel().style.display = wcAdminMode ? 'contents' : 'none';
  if(body._els.topActionBar()) body._els.topActionBar().classList.toggle('playerOnly', !wcAdminMode);
  if(body._els.settingsBtn()) body._els.settingsBtn().onclick = ()=> wcOpenEventSettingsModal();
  if(body._els.eventTableBtn()) body._els.eventTableBtn().onclick = ()=> openWorldCupEventTable();
  const wcEventSelect = body._els.eventSelect ? body._els.eventSelect() : null;
  if(wcEventSelect){
    wcEventSelect.value = wcCurrentEventId();
    wcEventSelect.onchange = async ()=>{
      wcSetCurrentEventId(wcEventSelect.value);
      if(window.__wcDeadlineTimer){ clearInterval(window.__wcDeadlineTimer); window.__wcDeadlineTimer = null; }
      await renderWorldCupEvent();
    };
    wcInitEventDropdown(body, wcEventSelect);
  }
  const wcEventActiveToggle = body._els.activeToggle ? body._els.activeToggle() : null;
  if(wcEventActiveToggle){
    wcEventActiveToggle.onchange = async ()=>{
      if(!wcRequireRoomAdminForEvent()){
        wcEventActiveToggle.checked = !wcEventActiveToggle.checked;
        return;
      }
      const enabled = !!wcEventActiveToggle.checked;
      const control = body._els.activeControl ? body._els.activeControl() : null;
      wcEventActiveToggle.disabled = true;
      if(control) control.classList.add('saving');
      try{
        await wcSetEventConfig({enabled});
        if(enabled){
          const currentState = await wcGetState();
          if(currentState.ended){
            await wcSetState({ended:false, endedAt:null});
          }
        }
        await updateRoomEventButtonState();
        showToast(enabled
          ? (getLang()==='en' ? 'Event active. You can add a round.' : 'Event aktywny. Możesz dodać kolejkę.')
          : (getLang()==='en' ? 'Event inactive.' : 'Event nieaktywny.'));
        await renderWorldCupEvent();
      }catch(error){
        console.error('wcEventActiveToggle failed', error);
        wcEventActiveToggle.checked = !enabled;
        wcEventActiveToggle.disabled = false;
        if(control) control.classList.remove('saving');
        showToast(getLang()==='en' ? 'Could not change Event activity' : 'Nie udało się zmienić aktywności Eventu');
      }
    };
  }
  body._els.saveRoundBtn().onclick = ()=> saveWorldCupRound();
  body._els.savePicksBtn().onclick = ()=> saveWorldCupPicks();
  body._els.addRoundBtn().onclick = ()=> openWorldCupAddRoundModal();
  body._els.resultsBtn().onclick = ()=> openWorldCupResultsModal();
  body._els.endRoundBtn().onclick = ()=> endWorldCupRound();
  const wcEndEventBtn = body._els.endEventBtn();
  if(wcEndEventBtn) wcEndEventBtn.onclick = ()=> endWorldCupEvent();

  window.__wcState = state;
  const matches = await wcFetchRoundMatches(state.activeRoundId);
  const roundMeta = await wcFetchRoundMeta(state.activeRoundId);
  const allResultsSaved = !!(matches.length && matches.every(m=>m.resultHome!==undefined && m.resultAway!==undefined && m.resultHome!==null && m.resultAway!==null));
  const roundIsSaved = !!(roundMeta.savedAt || roundMeta.status === 'saved');
  const wcDeadlineMs = wcParseMs(roundMeta.typingDeadlineMs ?? roundMeta.typingDeadline ?? null);
  const wcTypingClosed = !!(wcDeadlineMs && Date.now() >= wcDeadlineMs);
  const setAdminBtnState = (node, enabled, visible=true)=>{
    if(!node) return;
    const show = !!(isAdmin() && visible);
    node.style.display = show ? 'inline-flex' : 'none';
    node.disabled = !(show && enabled);
    node.classList.toggle('wcBtnDisabled', !(show && enabled));
  };
  const myPicksDoc = await wcFetchMyPicksDoc(state.activeRoundId);
  const roundPicksByUid = await wcFetchAllPicks(state.activeRoundId);
  const visibleWcPlayers = (lastPlayers || []).filter(p => String(p?.playerNo || '').trim());
  const wcAllPlayersSubmitted = !!(matches.length && visibleWcPlayers.length && visibleWcPlayers.every(p => wcHasCompletePicksForMatches(roundPicksByUid[p.uid]?.picks, matches)));
  setAdminBtnState(body._els.addRoundBtn(), eventConfig.enabled && !state.ended && !matches.length, !matches.length);
  setAdminBtnState(body._els.saveRoundBtn(), eventConfig.enabled && !state.ended && !!matches.length && !roundIsSaved && !wcTypingClosed, !!matches.length && !roundIsSaved);
  // v1019: administrator może ponownie otworzyć „Wpisz wyniki” także po zapisaniu kompletu wyników,
  // żeby poprawić pomyłkę lub wynik wpisany przy niewłaściwym spotkaniu.
  setAdminBtnState(body._els.resultsBtn(), eventConfig.enabled && !state.ended && !!matches.length && roundIsSaved, !!matches.length && roundIsSaved);
  setAdminBtnState(body._els.endRoundBtn(), eventConfig.enabled && !state.ended && !!matches.length && roundIsSaved && allResultsSaved, !!matches.length && allResultsSaved);
  setAdminBtnState(body._els.endEventBtn(), eventConfig.enabled && !state.ended && !state.activeRoundId, !state.activeRoundId);
  const myPicks = myPicksDoc.picks || {};
  const myPicksAlreadySaved = !!(myPicksDoc.exists && wcHasCompletePicksForMatches(myPicks, matches));
  // v1011: po zapisaniu kompletnego zestawu typów gracz nie może już go poprawiać.
  const myPicksSavedOrLocked = !!(myPicksDoc.locked || myPicksAlreadySaved || wcArePicksSavedLocal(state.activeRoundId));
  const wcDeadlineBox = document.getElementById('wcDeadlineBox');
  if(state.ended){
    if(window.__wcDeadlineTimer){ clearInterval(window.__wcDeadlineTimer); window.__wcDeadlineTimer = null; }
    if(wcDeadlineBox) wcDeadlineBox.style.display = 'none';
  }else{
    if(wcDeadlineBox) wcDeadlineBox.style.display = '';
    wcRenderDeadline(matches.length ? wcDeadlineMs : null, !!(matches.length && (allResultsSaved || myPicksSavedOrLocked)));
  }
  const savePicksBtn = body._els.savePicksBtn();
  body._els.matchesCount().textContent = String(matches.length);
  const list = body._els.matchesList();
  list.innerHTML='';
  const updateWcSavePicksButton = ()=>{
    const btn = body._els.savePicksBtn();
    const actions = body._els.playerActions();
    if(!btn || !actions) return;
    const eligible = eventConfig.enabled && !!matches.length && roundIsSaved && !wcTypingClosed && !allResultsSaved && !myPicksSavedOrLocked && !state.ended;
    const inputs = Array.from(body.querySelectorAll('.wcPickHome,.wcPickAway'));
    const allFilled = inputs.length === matches.length * 2 && inputs.every(inp=>String(inp.value||'').trim() !== '');
    const canShow = eligible && allFilled;
    // v1012: dolny pasek ma stałe miejsce niezależnie od liczby meczów.
    // Sam przycisk pojawia się dopiero po wpisaniu wszystkich typów.
    actions.style.display = 'flex';
    btn.style.display = 'inline-flex';
    btn.style.visibility = canShow ? 'visible' : 'hidden';
    btn.style.opacity = canShow ? '1' : '0';
    btn.style.pointerEvents = canShow ? 'auto' : 'none';
    btn.disabled = !canShow;
    btn.classList.toggle('wcBtnDisabled', !canShow);
  };
  if(!matches.length){
    const empty=document.createElement('div');
    if(state.ended){
      empty.className='title';
      empty.textContent='EVENT ZAKOŃCZONY';
      empty.style.minHeight='260px';
      empty.style.display='flex';
      empty.style.alignItems='center';
      empty.style.justifyContent='center';
      empty.style.textAlign='center';
      empty.style.fontSize='34px';
      empty.style.letterSpacing='1px';
      empty.style.opacity='.95';
    }else if(eventConfig.enabled === false){
      empty.className='title';
      empty.textContent=getLang()==='en'?'EVENT INACTIVE':'EVENT NIEAKTYWNY';
      empty.style.minHeight='220px';
      empty.style.display='flex';
      empty.style.alignItems='center';
      empty.style.justifyContent='center';
      empty.style.textAlign='center';
      empty.style.opacity='.82';
    }else{
      empty.className='sub';
      empty.textContent=getLang()==='en'?'No active matches yet.':'Brak aktywnych meczów.';
    }
    list.appendChild(empty);
  }else{
    matches.forEach((m,idx)=>{
      const row = document.createElement('div'); row.className='matchRow wcPickRow'; row.dataset.matchId = m.id; row.style.gridTemplateColumns='1fr 120px 140px';
      const number = document.createElement('span'); number.className='wcMatchNo'; number.textContent=String(idx+1);
      const makeTeam = (name,side)=>{
        const team=document.createElement('div'); team.className='team wc'+side+'Team';
        const label=document.createElement('span'); label.className='teamName'; label.textContent=name; team.appendChild(label);
        return team;
      };
      const homeTeam=makeTeam(m.home,'Home'), awayTeam=makeTeam(m.away,'Away');
      const pick = document.createElement('div'); pick.className='scoreBox';
      const p1=document.createElement('input'); p1.type='text'; p1.inputMode='numeric'; p1.pattern='[0-9]*'; p1.maxLength=2; p1.className='scoreInput wcPickHome'; p1.value = myPicks[m.id]?.home ?? ''; p1.oninput=()=>{ p1.value=String(p1.value||'').replace(/\D/g,'').slice(0,2); updateWcSavePicksButton(); };
      const sep=document.createElement('span'); sep.className='sep'; sep.textContent=':';
      const p2=document.createElement('input'); p2.type='text'; p2.inputMode='numeric'; p2.pattern='[0-9]*'; p2.maxLength=2; p2.className='scoreInput wcPickAway'; p2.value = myPicks[m.id]?.away ?? ''; p2.oninput=()=>{ p2.value=String(p2.value||'').replace(/\D/g,'').slice(0,2); updateWcSavePicksButton(); };
      if(!roundIsSaved || wcTypingClosed || allResultsSaved || myPicksSavedOrLocked || (m.resultHome!==undefined && m.resultAway!==undefined && m.resultHome!==null && m.resultAway!==null)){
        p1.disabled=true; p2.disabled=true; p1.classList.add('wcPickLocked'); p2.classList.add('wcPickLocked');
      }
      pick.append(p1,sep,p2);
      const info = document.createElement('div'); info.className='resultPill';
      if(m.resultHome!==undefined && m.resultAway!==undefined && m.resultHome!==null && m.resultAway!==null){
        const pts = wcPointsForPick(myPicks[m.id]?.home,myPicks[m.id]?.away,m.resultHome,m.resultAway);
        info.textContent = '';
        info.style.display = 'inline-flex';
        info.style.alignItems = 'center';
        info.style.justifyContent = 'center';
        info.style.gap = '8px';
        const dot = document.createElement('span');
        dot.className = 'dot ' + (pts === 3 ? 'green' : (pts === 1 ? 'yellow' : (pts === 0 ? 'red' : 'gray')));
        const txt = document.createElement('span');
        txt.textContent = `${getLang()==='en'?'Result':'Wynik'}: ${m.resultHome}:${m.resultAway} • ${getLang()==='en'?'pts':'pkt'} ${pts ?? '—'}`;
        info.append(dot, txt);
      }else{
        info.textContent = getLang()==='en' ? 'Awaiting result' : 'Czeka na wynik';
      }
      row.append(number,homeTeam,pick,awayTeam,info); list.appendChild(row);
    });
    wcAttachMobileScoreKeyboard(body);
  }
  updateWcSavePicksButton();
  const ranking = wcAssignPlaces(await wcComputeRanking(), row=>String(Number(row.points||0)));
  let myPoints = 0;
  ranking.forEach(r=>{ if(r.uid===userUid) myPoints=r.points; });
  body._els.myPoints().textContent = String(myPoints);
  wcRenderTop3List(
    body._els.eventTop3List ? body._els.eventTop3List() : null,
    ranking,
    getLang()==='en' ? 'Event ranking is not available yet' : 'Ranking Eventu nie jest jeszcze dostępny'
  );
  const roundTop3 = await wcResolveRoundTop3(state,matches);
  const roundTitle = body._els.roundTop3Title ? body._els.roundTop3Title() : null;
  const roundSub = body._els.roundTop3Sub ? body._els.roundTop3Sub() : null;
  if(roundTop3){
    if(roundTitle) roundTitle.textContent = getLang()==='en' ? `ROUND ${roundTop3.roundNo} • TOP 3` : `KOLEJKA ${roundTop3.roundNo} • TOP 3`;
    if(roundSub){
      roundSub.textContent = roundTop3.isActive
        ? (roundTop3.resolvedCount
          ? (getLang()==='en' ? `Settled matches: ${roundTop3.resolvedCount}/${roundTop3.totalCount}` : `Rozliczone mecze: ${roundTop3.resolvedCount}/${roundTop3.totalCount}`)
          : (getLang()==='en' ? 'Ranking appears after results are saved' : 'Ranking pojawi się po wpisaniu wyników'))
        : (getLang()==='en' ? 'Last completed round' : 'Ostatnia zakończona kolejka');
    }
    wcRenderTop3List(
      body._els.roundTop3List ? body._els.roundTop3List() : null,
      roundTop3.rows,
      getLang()==='en' ? 'No settled results yet' : 'Brak zapisanych wyników'
    );
  }else{
    if(roundTitle) roundTitle.textContent = getLang()==='en' ? 'ROUND • TOP 3' : 'KOLEJKA • TOP 3';
    if(roundSub) roundSub.textContent = getLang()==='en' ? 'Ranking appears after results are saved' : 'Ranking pojawi się po wpisaniu wyników';
    wcRenderTop3List(
      body._els.roundTop3List ? body._els.roundTop3List() : null,
      [],
      getLang()==='en' ? 'No round ranking yet' : 'Brak rankingu kolejki'
    );
  }

  const playersBox = body._els.playersList ? body._els.playersList() : null;
  if(playersBox){
    playersBox.innerHTML = '';
    const visiblePlayers = visibleWcPlayers;
    const adminUid = currentRoom?.adminUid;
    if(!visiblePlayers.length){
      const empty = document.createElement('div');
      empty.className = 'sub';
      empty.textContent = getLang()==='en' ? 'No players to display.' : 'Brak graczy do wyświetlenia.';
      playersBox.appendChild(empty);
    }else{
      visiblePlayers.forEach(p=>{
        const row = document.createElement('div');
        row.className = 'playerRow';

        const left = document.createElement('div');
        left.style.display = 'flex';
        left.style.alignItems = 'center';
        left.style.gap = '8px';
        left.style.minWidth = '0';

        const dot = document.createElement('div');
        const active = isPlayerActive(p);
        dot.style.width = '8px';
        dot.style.height = '8px';
        dot.style.borderRadius = '999px';
        dot.style.flex = '0 0 auto';
        dot.style.background = active ? '#33ff88' : '#ff4d4d';
        dot.style.boxShadow = active ? '0 0 10px rgba(51,255,136,.55)' : '0 0 10px rgba(255,77,77,.45)';
        dot.title = active ? (getLang()==='en' ? 'Active' : 'Aktywny') : (getLang()==='en' ? 'Inactive' : 'Nieaktywny');

        const name = document.createElement('div');
        const baseNick = p.nick || '—';
        const pn = p.playerNo ? String(p.playerNo).trim().toUpperCase() : '';
        name.textContent = pn ? `${baseNick} [${pn}]` : baseNick;
        name.style.whiteSpace = 'nowrap';
        name.style.overflow = 'hidden';
        name.style.textOverflow = 'ellipsis';

        const submitted = wcHasCompletePicksForMatches(roundPicksByUid[p.uid]?.picks, matches);
        const canPreviewPicks = wcTypingClosed || allResultsSaved || state.ended;
        const status = document.createElement('div');
        status.textContent = submitted ? '✓' : '✗';
        status.style.fontWeight = '1000';
        status.style.fontSize = '16px';
        status.style.lineHeight = '1';
        status.style.color = submitted ? '#33ff88' : '#ff4d4d';
        status.title = submitted
          ? ((getLang()==='en') ? 'Picks saved' : 'Typy oddane')
          : ((getLang()==='en') ? 'No picks yet' : 'Brak oddanych typów');

        left.append(dot, name, status);

        const right = document.createElement('div');
        right.className = 'row';
        right.style.gap = '6px';

        const eye = document.createElement('button');
        eye.className = 'eyeBtn';
        eye.textContent = '👁';
        eye.disabled = !(submitted && canPreviewPicks);
        eye.title = !submitted
          ? ((getLang()==='en') ? 'Preview available after player submits picks' : 'Podgląd po oddaniu typów przez gracza')
          : (canPreviewPicks
            ? ((getLang()==='en') ? 'Preview picks' : 'Podgląd typów')
            : ((getLang()==='en') ? 'Preview available after typing time ends' : 'Podgląd dostępny po zakończeniu czasu typowania'));
        eye.onclick = ()=> openWorldCupPicksPreview(p, matches, roundPicksByUid[p.uid]?.picks || {}, canPreviewPicks);
        right.appendChild(eye);

        const profileBtn = document.createElement('button');
        profileBtn.className = 'eyeBtn';
        profileBtn.textContent = '📊';
        profileBtn.title = getLang()==='en' ? 'Player results profile' : 'Profil wyników gracza';
        profileBtn.onclick = ()=> openWorldCupPlayerProfile(p);
        right.appendChild(profileBtn);

        if(p.uid === adminUid){
          const b = document.createElement('div');
          b.className = 'badge';
          b.textContent = 'ADMIN';
          right.appendChild(b);
        }

        row.append(left, right);
        playersBox.appendChild(row);
      });
    }
  }
}

async function openWorldCupEvent(){
  await renderWorldCupEvent();
}

// ===== UI =====
// ===== UI =====
function bindUI(){
  // Modal
  if(el("modalClose")) el("modalClose").onclick = modalClose;
  if(el("modal")) el("modal").addEventListener("click",(e)=>{
    if(e.target && e.target.id === "modal") modalClose();
  });

  // HOME: settings
  const btnSet = el("btnHomeSettings");
  if(btnSet) btnSet.onclick = () => openSettings();


  // HOME + ROOM: regulamin
  const btnRules = el("btnHomeRules");
  if(btnRules) btnRules.onclick = () => openRulesModal();
  const btnRulesFromRoom = el("btnRulesFromRoom");
  if(btnRulesFromRoom) btnRulesFromRoom.onclick = () => openRulesModal();
  const rulesAgree = el("btnRulesAgree");
  if(rulesAgree) rulesAgree.onclick = () => closeRulesModal(true);
  const rulesDisagree = el("btnRulesDisagree");
  if(rulesDisagree) rulesDisagree.onclick = () => closeRulesModal(false);
  const rulesOverlay = el("rulesOverlay");
  if(rulesOverlay){
    rulesOverlay.addEventListener("click", (e)=>{
      if(e.target === rulesOverlay) closeRulesModal(false);
    });
  }


  // HOME language flags
  const langPL = el("btnLangPL");
  const langEN = el("btnLangEN");
  const bindLang = (node, langVal) => {
    if(!node) return;
    const go = (e) => { if(e) e.preventDefault(); setLang(langVal); refreshAllButtonImages(); updateHomeButtonsImages(); updateLangButtonsVisual(); };
    node.addEventListener("click", go);
    node.addEventListener("touchstart", go, {passive:false});
  };
  bindLang(langPL, "pl");
  bindLang(langEN, "en");


  // HOME
  el("btnHomeRooms").onclick = async ()=>{
    // Profil uzupełniamy przy pierwszym wejściu do gry (nick + kraj)
    const okProfile = await ensureProfile();
    if(!okProfile) return;
    if(!getNick()){ const n = await ensureNick(); if(!n) return; }
    openRoomsChoiceModal();
  };

  el("btnHomeStats").onclick = async ()=>{
    if(!getNick()){ const n = await ensureNick(); if(!n) return; }
    const saved = getSavedRoom();
    if(saved && saved.length === 6){
      await openLeagueTable(saved);
      return;
    }
    showToast(getLang()==="en" ? "Join a room first" : "Najpierw wybierz / dołącz do pokoju");
    showScreen("rooms");
  };

  const __btnHomeExit = el("btnHomeExit");
  if(__btnHomeExit) __btnHomeExit.onclick = ()=> showToast(getLang()==="en" ? "You can close the browser tab." : "Możesz zamknąć kartę przeglądarki.");

  // CONTINUE
  el("btnContYes").onclick = async ()=>{
    const code = getSavedRoom();
    if(!code) { showScreen("rooms"); return; }
    await openRoom(code, { force:true });
  };
  el("btnContNo").onclick = ()=> showScreen("rooms");
  el("btnContForget").onclick = ()=>{
    clearSavedRoom();
    showToast(getLang()==="en" ? "Room forgotten" : "Zapomniano pokój");
    showScreen("rooms");
  };

  // ROOMS
  el("btnBackHomeFromRooms").onclick = ()=> showScreen("home");
  el("btnChangeNickRooms").onclick = async ()=>{
    localStorage.removeItem(KEY_NICK);
  const n = await ensureNick(); if(!n) return;
    showToast(getLang()==="en" ? "Nick changed" : "Zmieniono nick");
  };
  el("btnCreateRoom").onclick = async ()=>{
    if(!getNick()){ const n = await ensureNick(); if(!n) return; }
    const name = (el("inpRoomName").value || "").trim();
    if(name.length < 2){ showToast(getLang()==="en" ? "Enter room name" : "Podaj nazwę pokoju"); return; }
    await createRoom(name);
  };
  el("btnJoinRoom").onclick = async ()=>{
    if(!getNick()){ const n = await ensureNick(); if(!n) return; }
    const code = (el("inpJoinCode").value || "").trim().toUpperCase();
    if(code.length !== 6){ showToast(getLang()==="en" ? "Code must be 6 chars" : "Kod musi mieć 6 znaków"); return; }
    await joinRoom(code);
  };

  // ROOM
  // Back-from-room action is now attached to the right-bottom "Wyjście" button.
  // (Leaving the room is handled by the "Opuść" button under the room code.)
  const __goHomeFromRoom = ()=> showScreen("home");
  const __btnBackFromRoom = el("btnBackFromRoom");
  if(__btnBackFromRoom) __btnBackFromRoom.onclick = __goHomeFromRoom;

  const __btnCopyCode = el("btnCopyCode");
  if(__btnCopyCode) __btnCopyCode.onclick = async ()=>{
    if(!currentRoomCode) return;
    try{
      await navigator.clipboard.writeText(currentRoomCode);
      showToast(getLang()==="en" ? "Code copied" : "Skopiowano kod");
    }catch{ showToast(getLang()==="en" ? "Copy failed" : "Nie udało się skopiować"); }
  };

  const __btnLeave = el("btnLeave");
  if(__btnLeave) __btnLeave.onclick = async ()=>{
    const ok = await customConfirmLeaveRoom();
    if(!ok) return;
    await leaveRoom();
  };

  // 7009+: kasowanie pokoju (ADMIN)
  const __btnDeleteRoom = el("btnDeleteRoom");
  if(__btnDeleteRoom) __btnDeleteRoom.onclick = async ()=>{
    await deleteRoomConfirmAndDelete();
  };

  // 8037: usuwanie gracza (ADMIN)
  const __btnDeletePlayer = el("btnDeletePlayer");
  if(__btnDeletePlayer) __btnDeletePlayer.onclick = ()=>{
    if(!isAdmin()) return;
    deletePlayerMode = !deletePlayerMode;
    renderPlayers(lastPlayers);
    showToast(getLang()==="en"
      ? (deletePlayerMode ? "Select a player to delete" : "Delete mode off")
      : (deletePlayerMode ? "Zaznacz gracza do usunięcia" : "Tryb usuwania wyłączony"));
  };

  // Aktywny moduł Eventu wskazany w events/events.json
  const __btnSubstitute = el("btnSubstitute");
  if(__btnSubstitute) __btnSubstitute.onclick = ()=> openActiveEventModule();

  const __subOv = el("substituteOverlay");
  if(__subOv){
    __subOv.addEventListener("click", (e)=>{ if(e.target === __subOv) closeSubstituteMenu(); });
  }
  const __subPickOv = el("substitutePickOverlay");
  if(__subPickOv){
    __subPickOv.addEventListener("click", (e)=>{ if(e.target === __subPickOv) { closeSubstitutePick(); openSubstituteMenu(); } });
  }

  const __btnSubBack = el("btnSubBack");
  if(__btnSubBack) __btnSubBack.onclick = ()=> closeSubstituteMenu();
  const __btnSubPlayer = el("btnSubPlayer");
  if(__btnSubPlayer) __btnSubPlayer.onclick = ()=>{ closeSubstituteMenu(); openSubstitutePick("player"); };
  const __btnSubAdmin = el("btnSubAdmin");
  if(__btnSubAdmin) __btnSubAdmin.onclick = ()=>{ if(!isAdmin()) return; closeSubstituteMenu(); openSubstitutePick("admin"); };
  const __btnSubNo = el("btnSubNo");
  if(__btnSubNo) __btnSubNo.onclick = ()=>{ closeSubstitutePick(); openSubstituteMenu(); };
  const __btnSubYes = el("btnSubYes");
  if(__btnSubYes) __btnSubYes.onclick = ()=>{ /* intentionally inactive for now */ };


  // dodatkowy przycisk „Wyjście” po prawej stronie (obok „Tabela typerów”)
  const __btnExitFromRoomRight = el("btnExitFromRoomRight");
  if(__btnExitFromRoomRight) __btnExitFromRoomRight.onclick = __goHomeFromRoom;

  // Wiadomości (otwórz okno + czyść wykrzyknik po wejściu)
  const __btnMsgs = el("btnMessagesFromRoom");
  if(__btnMsgs) __btnMsgs.onclick = ()=> openMessagesModal();
  const __btnRefresh = el("btnRefresh");
  if(__btnRefresh) __btnRefresh.onclick = async ()=>{ if(currentRoomCode) await openRoom(currentRoomCode, {silent:true, force:true}); };

  el("btnSaveAll").onclick = async ()=>{ await saveAllPicks(); };

  // ADMIN
  el("btnEnterResults").onclick = async ()=>{
    if(!isAdmin()) { showToast(getLang()==="en" ? "Admin only" : "Tylko admin"); return; }
    if(!matchesCache.length){ showToast(getLang()==="en" ? "No matches" : "Brak meczów"); return; }
    openResultsScreen();
  };

  el("btnEndRound").onclick = async ()=>{
    await endRoundConfirmAndArchive();
  };

  el("btnAddQueue").onclick = ()=>{ openManualQueueMenu(); };
  if (el("btnMyQueue")) {
    el("btnMyQueue").onclick = async ()=>{ showToast(getLang()==="en" ? "My fixture – coming next" : "Własna kolejka – dopinamy dalej"); };
  }

  // Add Queue menu (modal)
  const __ov = el("addQueueOverlay");
  if(__ov){
    __ov.addEventListener("click", (e)=>{
      if(e.target === __ov) closeAddQueueMenu();
    });
  }
  const __btnAQBack = el("btnAQBack");
  if(__btnAQBack) __btnAQBack.onclick = ()=> closeAddQueueMenu();

  // Random / Manual – obsługę dopinamy w następnym kroku
  const __btnAQRandom = el("btnAQRandom");
  if(__btnAQRandom) __btnAQRandom.onclick = async ()=>{ closeAddQueueMenu(); await addRandomQueue(); };
  const __btnAQManual = el("btnAQManual");
  if(__btnAQManual) __btnAQManual.onclick = ()=>{ closeAddQueueMenu(); openManualQueueMenu(); };

  // Manual queue modal
  const __mov = el("manualQueueOverlay");
  if(__mov){
    __mov.addEventListener("click", (e)=>{ if(e.target === __mov) closeManualQueueMenu(); });
  }
  const __btnMQBack = el("btnMQBack");
  if(__btnMQBack) __btnMQBack.onclick = ()=> closeManualQueueMenu();
  const __btnMQSave = el("btnMQSave");
  if(__btnMQSave) __btnMQSave.onclick = async ()=>{ await saveManualQueueFromUI(); };
  const __btnMQDeadlineYes = el("btnMQDeadlineYes");
  if(__btnMQDeadlineYes) __btnMQDeadlineYes.onclick = ()=> confirmMQDeadline();
  const __btnMQDeadlineNo = el("btnMQDeadlineNo");
  if(__btnMQDeadlineNo) __btnMQDeadlineNo.onclick = ()=> closeMQDeadlineOverlay();

  // Messages modal
  const __msgOv = el("messagesOverlay");
  if(__msgOv){
    __msgOv.addEventListener("click", (e)=>{ if(e.target === __msgOv) closeMessagesModal(); });
  }
  const __msgBack = el("btnMsgBack");
  if(__msgBack) __msgBack.onclick = ()=> closeMessagesModal();
  const __msgSend = el("btnMsgSend");
  if(__msgSend) __msgSend.onclick = async ()=>{ await sendRoomMessage(); };

  const __msgDel = el("btnMsgDelete");
  if(__msgDel) __msgDel.onclick = async ()=>{ await _deleteSelectedMessages(); };

  // Wiadomości - zakładki
  ["inbox","sent","system","compose"].forEach(t=>{
    const id = "tab"+t.charAt(0).toUpperCase()+t.slice(1);
    const node = el(id);
    if(node){
      node.onclick = ()=> switchMessagesTab(t);
    }
  });

  // RESULTS
  el("btnResBack").onclick = ()=> showScreen("room");
  el("btnResSave").onclick = async ()=>{ await saveResults(); };
  const __btnResCancelMatches = el("btnResCancelMatches");
  if(__btnResCancelMatches){
    __btnResCancelMatches.onclick = ()=>{
      resultsCancelMode = !resultsCancelMode;
      if(!resultsCancelMode) resultsCancelSelected.clear();
      renderResultsList();
    };
  }

  // League from room
  el("btnLeagueFromRoom").onclick = async ()=>{
    if(!currentRoomCode) return;
    await openLeagueTable(currentRoomCode);
  };

  // All‑time ranking from room (btn_all_ranking.png)
  const __btnAllRanking = el("btnAllRankingFromRoom");
  if(__btnAllRanking){
    __btnAllRanking.onclick = async ()=>{
      if(!currentRoomCode) return;
      await openAllTimeRanking(currentRoomCode);
    };
  }

  // League
  el("btnLeagueBack").onclick = ()=>{ if(currentRoomCode) showScreen("room"); else showScreen("home"); };
  // btnLeagueRefresh removed (BUILD 6014)


  // 6008/3059: odświeżaj licznik co 1s i po czasie odblokuj podgląd typów innych graczy.
  if(!window.__typingCountdownTimer){
    window.__typingCountdownTimer = setInterval(()=>{
      if(typingDeadlineMs == null){
        updateTypingDeadlineUI();
        return;
      }
      const left = typingDeadlineMs - Date.now();
      const wasClosed = typingClosed;
      if(left <= 0) typingClosed = true;
      updateTypingDeadlineUI();

      // gdy dojdzie do 0 – blokujemy dalsze typowanie i odblokowujemy podgląd zapisanych typów.
      if(left <= 0 && !wasClosed){
        try{ renderMatches(); renderPlayers(lastPlayers); syncActionButtons(); updateTypingDeadlineUI(); }catch(e){}
      }
    }, 1000);
  }
}


// ===== ADD QUEUE MENU (BUILD 5204) =====
function openAddQueueMenu(){
  const ov = el("addQueueOverlay");
  if(!ov) return;
  ov.style.display = "flex";
}
function closeAddQueueMenu(){
  const ov = el("addQueueOverlay");
  if(!ov) return;
  ov.style.display = "none";
}

// ===== MANUAL QUEUE MENU (BUILD 6006) =====
async function openManualQueueMenu(){
  const ov = el("manualQueueOverlay");
  if(!ov) return;
  ov.style.display = "flex";
  try{ setMQOverlayMode("manual"); }catch{}
  await buildManualQueueUI();
}
function closeManualQueueMenu(){
  const ov = el("manualQueueOverlay");
  if(!ov) return;
  ov.style.display = "none";
}

// ===== RANDOM QUEUE PREVIEW (BUILD 7035) =====
// Losowe: najpierw pokazujemy wylosowane mecze w tym samym oknie co manualne,
// a dopiero przy "Zapisz kolejkę" prosimy o czas końca typowania.
function openRandomQueuePreview(){
  const ov = el("manualQueueOverlay");
  if(!ov) return;
  ov.style.display = "flex";
  try{ setMQOverlayMode("random"); }catch{}
  renderRandomPreviewMatches();

  const btnSave = el("btnMQSave");
  if(btnSave){
    btnSave.style.display = "inline-flex";
    btnSave.onclick = ()=>{
      // ask for deadline on save
      openMQDeadlineOverlay("random");
    };
  }
  const btnBack = el("btnMQBack");
  if(btnBack){
    btnBack.style.display = "inline-flex";
    btnBack.onclick = ()=>{
      // cancel random draft
      try{ delete window.__randomQueueDraft; }catch{}
      closeManualQueueMenu();
    };
  }
}

function renderRandomPreviewMatches(){
  const box = el("manualMatchesList");
  if(!box) return;
  const cnt = el("manualMatchesCount");
  const title = el("mqTitle");

  const draft = window.__randomQueueDraft;
  const ms = (draft && Array.isArray(draft.matches)) ? draft.matches : [];
  if(title) title.textContent = getLang()==="en" ? "Random queue" : "Losowe dodawanie kolejki";

  if(cnt){
    cnt.textContent = (getLang()==="en")
      ? `Matches: ${ms.length}/10`
      : `Mecze: ${ms.length}/10`;
  }

  box.innerHTML = "";
  if(!ms.length){
    const empty = document.createElement("div");
    empty.className = "mqEmpty";
    empty.textContent = getLang()==="en" ? "No matches generated." : "Nie wygenerowano meczów.";
    box.appendChild(empty);
    return;
  }

  ms.forEach((m, idx)=>{
    const row = document.createElement("div");
    row.className = "mqMatchRow";
    const txt = document.createElement("div");
    txt.className = "mqMatchTxt";
    const l = MANUAL_LEAGUES.find(x=>x.key===(m.leagueKey||"PL"))?.label || (m.leagueKey||"PL");
    txt.textContent = `${idx+1}. [${l}] ${m.home} — ${m.away}`;
    row.appendChild(txt);
    box.appendChild(row);
  });
}

function setMQOverlayMode(mode){
  // mode: "manual" | "random"
  window.__mqOverlayMode = mode;
  const leagueWrap = document.querySelector("#manualQueueOverlay .mqLeagueWrap");
  const builder = document.querySelector("#manualQueueOverlay .mqBuilder");
  const btnAdd = el("btnMQAddMatch");
  const title = el("mqTitle");

  if(mode === "random"){
    if(title) title.textContent = getLang()==="en" ? "Random queue" : "Losowe dodawanie kolejki";
    if(leagueWrap) leagueWrap.style.display = "none";
    if(builder) builder.style.display = "none";
    if(btnAdd) btnAdd.style.display = "none";
  }else{
    if(title) title.textContent = getLang()==="en" ? "Manual queue" : "Ręczne dodawanie kolejki";
    if(leagueWrap) leagueWrap.style.display = "flex";
    if(builder) builder.style.display = "block";
    if(btnAdd) btnAdd.style.display = "block";
  }
}


// ===== MANUAL QUEUE DEADLINE (BUILD 7031) =====
function openMQDeadlineOverlay(mode="manual"){
  // mode: "manual" | "random"
  window.__deadlineMode = mode;

  const ov = el("mqDeadlineOverlay");
  if(!ov) return;
  ov.style.display = "flex";

  // title/desc (same text for now)
  const t = el("mqDeadlineTitle");
  const dsc = el("mqDeadlineDesc");
  if(t) t.textContent = getLang()==="en" ? "Set typing deadline" : "Ustaw czas końca typowania";
  if(dsc) dsc.textContent = getLang()==="en"
    ? "Set date and time (with minutes) until which users can submit picks for this round."
    : "Ustaw datę i godzinę (z minutami), do której będzie można typować tę kolejkę.";

  // default value: now + 2h (rounded to 5 minutes)
  const inp = el("mqDeadlineInput");
  if(inp){
    let ms = null;

    if(mode === "manual"){
      const st = __getManualState();
      ms = st.deadlineMs || null;
    }else if(mode === "random"){
      const st = window.__randomQueueDraft || null;
      ms = st?.deadlineMs || null;
    }

    if(ms==null){
      const dd = new Date(Date.now() + 2*60*60*1000);
      dd.setSeconds(0,0);
      const mm0 = dd.getMinutes();
      dd.setMinutes(mm0 - (mm0%5));
      ms = dd.getTime();
    }
    inp.value = toDateTimeLocal(ms);
  }
}
function closeMQDeadlineOverlay(){
  const ov = el("mqDeadlineOverlay");
  if(!ov) return;
  ov.style.display = "none";
  window.__deadlineMode = "manual";
}
function toDateTimeLocal(ms){
  const d = new Date(ms);
  const pad = (n)=> String(n).padStart(2,"0");
  const yyyy = d.getFullYear();
  const MM = pad(d.getMonth()+1);
  const dd = pad(d.getDate());
  const hh = pad(d.getHours());
  const mi = pad(d.getMinutes());
  return `${yyyy}-${MM}-${dd}T${hh}:${mi}`;
}
async function confirmMQDeadline(){
  const inp = el("mqDeadlineInput");
  if(!inp) return;
  const val = (inp.value||"").trim();
  const ms = Date.parse(val);
  if(!isFinite(ms)){
    showToast(getLang()==="en" ? "Select date & time" : "Wybierz datę i godzinę");
    return;
  }

  const mode = window.__deadlineMode || "manual";

  if(mode === "random"){
    const draft = window.__randomQueueDraft;
    if(!draft || !Array.isArray(draft.matches) || draft.matches.length !== 10){
      closeMQDeadlineOverlay();
      showToast(getLang()==="en" ? "No draft matches" : "Brak meczów do zapisania");
      return;
    }
    draft.deadlineMs = ms;
    window.__randomQueueDraft = draft;
    closeMQDeadlineOverlay();
    await commitRandomQueueDraft();
    // po zapisie zamknij podgląd losowej kolejki
    try{ closeManualQueueMenu(); }catch{}
    return;
  }

  // manual
  const st = __getManualState();
  st.deadlineMs = ms;
  window.__manualQueue = st;
  __saveManualQueueState(st);
  closeMQDeadlineOverlay();
  renderManualMatchesList();
}


// Manual: ligi i kluby — domyślne dane awaryjne, docelowo ładowane z data/leagues.json
let MANUAL_LEAGUES = [
  { key: "EPL", label: "ANGLIA - Premier League" },
  { key: "AUT", label: "AUSTRIA - Liga Austrii" },
  { key: "BEL", label: "BELGIA - Jupiter League" },
  { key: "FL1", label: "FRANCJA - Ligue 1" },
  { key: "CDF", label: "FRANCJA - Puchar Francji" },
  { key: "PD", label: "HISZPANIA - LaLiga" },
  { key: "CDR", label: "HISZPANIA - Puchar Hiszpanii" },
  { key: "DED", label: "HOLANDIA - Eredivisie" },
  { key: "KNVB", label: "HOLANDIA - Puchar Holandii" },
  { key: "BL1", label: "NIEMCY - Bundesliga" },
  { key: "DFB", label: "NIEMCY - Puchar Niemiec" },
  { key: "PL", label: "POLSKA - Ekstraklasa" },
  { key: "PP", label: "POLSKA - Puchar Polski" },
  { key: "PPL", label: "PORTUGALIA - Liga Portugal" },
  { key: "SA", label: "WŁOCHY - Serie A" },
  { key: "COPPA", label: "WŁOCHY - Puchar Włoch" },
  { key: "WCQ", label: "EUROPA - Eliminacje MŚ" },
  { key: "U21Q", label: "EUROPA - Eliminacje U21" },
  { key: "UCL", label: "EUROPA - Liga Mistrzów" },
  { key: "UEL", label: "EUROPA - Liga Europy" },
  { key: "UECL", label: "EUROPA - Liga Konferencji" }
];

let CLUBS_BY_LEAGUE = {
  "PL": [
    "Jagiellonia Białystok","Legia Warszawa","Lech Poznań","Raków Częstochowa","Pogoń Szczecin","Widzew Łódź","Korona Kielce","Górnik Zabrze","Radomiak Radom","Cracovia","Piast Gliwice","Zagłębie Lubin","Stal Mielec","Puszcza Niepołomice","Lechia Gdańsk","GKS Katowice","Motor Lublin","Śląsk Wrocław"
  ],
  "BEL": [
    "Anderlecht","Club Brugge","Genk","Gent","Royal Antwerp","Standard Liège","Charleroi","Cercle Brugge","Mechelen","OH Leuven","Sint-Truiden","Kortrijk","Westerlo","Dender","Union Saint-Gilloise","Beerschot"
  ],
  "FL1": [
    "Paris Saint-Germain","Olympique Marseille","Olympique Lyon","AS Monaco","Lille","Nice","Lens","Rennes","Nantes","Montpellier","Strasbourg","Reims","Brest","Toulouse","Le Havre","Auxerre","Saint-Étienne","Angers"
  ],
  "PD": [
    "Real Madrid","Barcelona","Atlético Madrid","Sevilla","Valencia","Villarreal","Real Betis","Real Sociedad","Athletic Club","Getafe","Osasuna","Mallorca","Celta Vigo","Girona","Las Palmas","Espanyol","Alavés","Rayo Vallecano","Valladolid","Leganés"
  ],
  "DED": [
    "Ajax","PSV Eindhoven","Feyenoord","AZ Alkmaar","Twente","Utrecht","Heerenveen","NEC Nijmegen","Sparta Rotterdam","Go Ahead Eagles","Groningen","Heracles Almelo","PEC Zwolle","Fortuna Sittard","NAC Breda","Willem II","RKC Waalwijk","Almere City"
  ],
  "BL1": [
    "Bayern Monachium","Borussia Dortmund","Bayer Leverkusen","RB Leipzig","VfB Stuttgart","Eintracht Frankfurt","Wolfsburg","Borussia Mönchengladbach","SC Freiburg","Mainz","Werder Brema","Augsburg","Union Berlin","Hoffenheim","St. Pauli","Heidenheim","Bochum","Holstein Kiel"
  ],
  "SA": [
    "Inter","Milan","Juventus","Roma","Lazio","Napoli","Atalanta","Fiorentina","Bologna","Torino","Genoa","Udinese","Monza","Lecce","Empoli","Parma","Como","Venezia","Verona","Cagliari"
  ],
  "PPL": [
    "FC Porto","Sporting CP","Benfica","Braga","Vitória Guimarães","Moreirense","Famalicão","Casa Pia","Rio Ave","Gil Vicente","Arouca","Estoril","Farense","Nacional","Santa Clara","Boavista","AVS","Estrela Amadora"
  ],
  "EPL": [
    "Liverpool","Arsenal","Manchester City","Manchester United","Chelsea","Tottenham","Newcastle United","Aston Villa","Brighton","West Ham United","Crystal Palace","Fulham","Wolverhampton","Everton","Brentford","Bournemouth","Nottingham Forest","Leicester City","Ipswich Town","Southampton"
  ],
  "AUT": [
    "Red Bull Salzburg","Rapid Wiedeń","Austria Wiedeń","Sturm Graz","LASK","Hartberg","Wolfsberger AC","BW Linz","Austria Klagenfurt","WSG Tirol","Grazer AK","Altach"
  ]
};

let __leaguesDataLoaded = false;
let __leaguesDataPromise = null;

function __leagueLabelFromEntry(entry){
  const name = String(entry?.name || entry?.label || entry?.key || "Liga").trim();
  const country = String(entry?.country || "").trim();
  return country ? `${country.toUpperCase()} - ${name}` : name;
}

async function ensureLeaguesDataLoaded(){
  if(__leaguesDataLoaded) return;
  if(__leaguesDataPromise) return __leaguesDataPromise;

  __leaguesDataPromise = (async ()=>{
    try{
      const res = await fetch(`data/leagues.json?v=${BUILD}`, { cache: "no-store" });
      if(!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      const list = Array.isArray(data?.leagues) ? data.leagues : [];
      if(list.length){
        MANUAL_LEAGUES = list.map(l => ({
          key: String(l.key || "").trim() || String(l.name || "").trim(),
          label: __leagueLabelFromEntry(l)
        })).filter(l => l.key);

        const clubs = {};
        for(const l of list){
          const key = String(l.key || "").trim() || String(l.name || "").trim();
          if(!key) continue;
          clubs[key] = Array.isArray(l.teams) ? l.teams.map(x => String(x || "").trim()).filter(Boolean) : [];
        }
        if(Object.keys(clubs).length) CLUBS_BY_LEAGUE = clubs;
      }
    }catch(err){
      console.warn("Nie udało się wczytać data/leagues.json — używam danych wbudowanych.", err);
    }finally{
      __leaguesDataLoaded = true;
    }
  })();

  return __leaguesDataPromise;
}

function __loadManualQueueState(){
  try{
    const raw = localStorage.getItem("manualQueueState");
    if(!raw) return null;
    const st = JSON.parse(raw);
    return st && typeof st==="object" ? st : null;
  }catch{ return null; }
}
function __saveManualQueueState(st){
  try{ localStorage.setItem("manualQueueState", JSON.stringify(st)); }catch{}
}
function __getManualState(){
  let st = window.__manualQueue;
  if(!st){
    st = __loadManualQueueState() || null;
  }

  // migrate old shapes:
  // - {leagueKey, drafts:{...}}  -> {leagueKey, all:[...]}
  // - {leagueKey, matches:[...]} -> {leagueKey, all:[...]}
  if(st && typeof st==="object"){
    if(Array.isArray(st.matches) && !Array.isArray(st.all)){
      st.all = st.matches.map(m=>({ leagueKey: st.leagueKey || "PL", home:m.home, away:m.away }));
      delete st.matches;
    }
    if(st.drafts && typeof st.drafts==="object" && !Array.isArray(st.all)){
      const all = [];
      for(const [k, arr] of Object.entries(st.drafts)){
        if(!Array.isArray(arr)) continue;
        for(const m of arr){
          if(!m || !m.home || !m.away) continue;
          all.push({ leagueKey:k, home:m.home, away:m.away });
        }
      }
      st.all = all;
      delete st.drafts;
    }
  }

  if(!st || typeof st!=="object") st = { leagueKey:"PL", all:[] };
  if(!st.leagueKey) st.leagueKey = "PL";
  if(!Array.isArray(st.all)) st.all = [];

  window.__manualQueue = st;
  __saveManualQueueState(st);
  return st;
}
function __getAllManualMatches(){
  const st = __getManualState();
  if(!Array.isArray(st.all)) st.all = [];
  return st.all;
}

async function buildManualQueueUI(){
  await ensureLeaguesDataLoaded();
  const st = __getManualState();

  if(!MANUAL_LEAGUES.some(x => x.key === (st.leagueKey || ""))){
    st.leagueKey = MANUAL_LEAGUES[0]?.key || "PL";
  }

  // league select
  const leagueSel = el("manualLeagueSelect");
  if(leagueSel){
    leagueSel.innerHTML = "";
    for(const l of MANUAL_LEAGUES){
      const opt = document.createElement("option");
      opt.value = l.key;
      opt.textContent = l.label;
      leagueSel.appendChild(opt);
    }
    leagueSel.value = st.leagueKey || "PL";
    leagueSel.onchange = ()=>{
      st.leagueKey = leagueSel.value;
      window.__manualQueue = st;
      __saveManualQueueState(st);
      rebuildManualClubSelectors();
      renderManualMatchesList();
    };
  }

  const btnAdd = el("btnMQAddMatch");
  if(btnAdd){
    btnAdd.onclick = ()=> addManualMatchFromUI();
  }

  rebuildManualClubSelectors();
  renderManualMatchesList();
}

function getManualLeagueClubs(){
  const key = (window.__manualQueue?.leagueKey) || "PL";
  return (CLUBS_BY_LEAGUE[key] || []).slice();
}

function rebuildManualClubSelectors(){
  const clubs = getManualLeagueClubs();
  const homeSel = el("manualHomeSelect");
  const awaySel = el("manualAwaySelect");
  if(!homeSel || !awaySel) return;

  const prevHome = homeSel.value;
  homeSel.innerHTML = "";
  for(const c of clubs){
    const opt = document.createElement("option");
    opt.value = c;
    opt.textContent = c;
    homeSel.appendChild(opt);
  }
  // restore if possible
  if(prevHome && clubs.includes(prevHome)) homeSel.value = prevHome;

  const fillAway = ()=>{
    const home = homeSel.value;
    const prevAway = awaySel.value;
    awaySel.innerHTML = "";
    for(const c of clubs){
      if(c === home) continue;
      const opt = document.createElement("option");
      opt.value = c;
      opt.textContent = c;
      awaySel.appendChild(opt);
    }
    if(prevAway && prevAway !== home && clubs.includes(prevAway)) awaySel.value = prevAway;
  };
  homeSel.onchange = fillAway;
  fillAway();
}

function addManualMatchFromUI(){
  const homeSel = el("manualHomeSelect");
  const awaySel = el("manualAwaySelect");
  if(!homeSel || !awaySel) return;

  const home = (homeSel.value || "").trim();
  const away = (awaySel.value || "").trim();
  if(!home || !away) return;

  const st = __getManualState();
  const ms = __getAllManualMatches();

  if(ms.length >= 10){
    showToast(getLang()==="en" ? "Max 10 matches" : "Maksymalnie 10 meczów");
    return;
  }
  if(home === away){
    showToast(getLang()==="en" ? "Teams must be different" : "Drużyny muszą być różne");
    return;
  }

    // no duplicate pair (w obrębie tej samej ligi) + opcjonalnie nie powtarzamy drużyn w tej samej lidze
  const leagueKey = st.leagueKey || "PL";
  const usedTeams = new Set();
  for(const m of ms){
    if((m.leagueKey || leagueKey) !== leagueKey) continue;
    usedTeams.add(m.home);
    usedTeams.add(m.away);
    if((m.home===home && m.away===away) || (m.home===away && m.away===home)){
      showToast(getLang()==="en" ? "Match already added" : "Ten mecz już dodano");
      return;
    }
  }
  if(usedTeams.has(home) || usedTeams.has(away)){
    showToast(getLang()==="en" ? "Team already used in this league" : "Ta drużyna jest już użyta w tej lidze");
    return;
  }

  ms.push({ leagueKey, home, away });
  window.__manualQueue = st;
  __saveManualQueueState(st);
  renderManualMatchesList();

  // After 10th match: ask for typing deadline
  if(ms.length === 10){
    const st2 = __getManualState();
    if(!st2.deadlineMs) openMQDeadlineOverlay();
  }
}

function renderManualMatchesList(){
  const box = el("manualMatchesList");
  if(!box) return;
  const st = __getManualState();
  const ms = __getAllManualMatches();

  const cnt = el("manualMatchesCount");
  if(cnt){
    cnt.textContent = (getLang()==="en")
      ? `Matches: ${ms.length}/10`
      : `Mecze: ${ms.length}/10`;
  }

  const footer = el("manualQueueFooter");
  if(footer){
    // 7030: przycisk "Cofnij" ma być zawsze widoczny; "Zapisz kolejkę" tylko przy 10/10
    footer.style.display = "flex";
    footer.style.justifyContent = "center";
    footer.style.gap = "20px";
    const btnSave = el("btnMQSave");
    if(btnSave){
      btnSave.style.display = (ms.length === 10 && !!st.deadlineMs) ? "inline-flex" : "none";
    }
  }

  box.innerHTML = "";

  if(!ms.length){
    const empty = document.createElement("div");
    empty.className = "mqEmpty";
    empty.textContent = getLang()==="en" ? "No matches added yet." : "Nie dodano jeszcze meczów.";
    box.appendChild(empty);
    return;
  }

  ms.forEach((m, idx)=>{
    const row = document.createElement("div");
    row.className = "mqMatchRow";

    const txt = document.createElement("div");
    txt.className = "mqMatchTxt";
    const l = MANUAL_LEAGUES.find(x=>x.key===(m.leagueKey||st.leagueKey))?.label || (m.leagueKey||st.leagueKey||"");
    txt.textContent = `${idx+1}. [${l}] ${m.home} — ${m.away}`;

    const del = document.createElement("button");
    del.type = "button";
    del.className = "mqDelBtn";
    del.textContent = getLang()==="en" ? "Remove" : "Usuń";
    del.onclick = ()=>{
      ms.splice(idx,1);
      window.__manualQueue = st;
      __saveManualQueueState(st);
      renderManualMatchesList();
    };

    row.appendChild(txt);
    row.appendChild(del);
    box.appendChild(row);
  });
}

async function saveManualQueueFromUI(){
  if(!currentRoomCode) return;
  if(!isAdmin()){
    showToast(getLang()==="en" ? "Admin only" : "Tylko admin");
    return;
  }

  const sel = el("manualLeagueSelect");
  if(!sel) return;
  const key = sel.value;

  const st = __getManualState();
  st.leagueKey = key;
  window.__manualQueue = st;
  __saveManualQueueState(st);

  const ms = __getAllManualMatches();

  // wymagamy dokładnie 10 meczów
  if(ms.length !== 10){
    showToast(getLang()==="en"
      ? `Add 10 matches first (${ms.length}/10)`
      : `Najpierw dodaj 10 meczów (${ms.length}/10)`
    );
    return;
  }


  // wymagamy ustawienia czasu końca typowania (deadline)
  if(!st.deadlineMs){
    showToast(getLang()==="en" ? "Set typing deadline" : "Ustaw czas końca typowania");
    openMQDeadlineOverlay();
    return;
  }

  // Jeśli już są mecze w aktywnej kolejce – nie dokładamy kolejnych.
  // UWAGA: matchesCache bywa niezsynchronizowane (np. po przejściu między kolejkami),
  // więc sprawdzamy bezpośrednio w Firestore.
  try{
    const snap = await boot.getDocs(matchesCol(currentRoomCode));
    if(snap && !snap.empty){
      showToast(getLang()==="en" ? "Matches already exist" : "Mecze już istnieją w tej kolejce");
      return;
    }
  }catch(e){
    // Jeśli nie udało się sprawdzić – nie ryzykujemy nadpisania.
    showToast(getLang()==="en" ? "Cannot check existing matches" : "Nie można sprawdzić czy mecze już istnieją");
    return;
  }

  // Zapisz do Firestore jako aktywną kolejkę (matches)
  const b = boot.writeBatch(db);
  const now = Date.now();
  for(let i=0;i<ms.length;i++){
    const m = ms[i];
    const id = `m_${now}_${i}`;
    const ref = boot.doc(db, "rooms", currentRoomCode, "matches", id);
    b.set(ref, {
      idx: i,
      home: m.home,
      away: m.away,
      leagueKey: (m.leagueKey || st.leagueKey || "PL"),
      createdAt: boot.serverTimestamp()
    });
  }
  // aktualizacja pokoju (tylko znacznik czasu)
  b.set(roomRef(currentRoomCode), { updatedAt: boot.serverTimestamp(), typingDeadlineMs: st.deadlineMs }, { merge:true });

  await b.commit();

  // wyczyść szkic po zapisie
  try{
    st.all = [];
    st.deadlineMs = null;
    window.__manualQueue = st;
    __saveManualQueueState(st);
  }catch{}

  showToast(getLang()==="en" ? "Queue saved ✅" : "Zapisano kolejkę ✅");
  closeManualQueueMenu();

  try{ syncActionButtons(); }catch{}
}
function isAdmin(){
  if(currentRoom?.adminUid === userUid) return true;
  return !!(EVENT_EMBEDDED_MODE && EVENT_EMBEDDED_ADMIN_GRANTED);
}

// ===== CONTINUE FLOW =====
async function showContinueIfRoomExists(code){
  code = (code||"").trim().toUpperCase();
  if(code.length !== 6){ showScreen("rooms"); return; }

  try{
    const snap = await boot.getDoc(roomRef(code));
    if(!snap.exists()){
      clearSavedRoom();
      showToast(getLang()==="en" ? "Saved room not found" : "Zapisany pokój nie istnieje");
      showScreen("rooms");
      return;
    }
    const room = snap.data();
    el("contNick").textContent = getNick() || "—";
    el("contRoomName").textContent = room?.name || "—";
    showScreen("continue");
  }catch{
    showToast(getLang()==="en" ? "Cannot check room" : "Nie udało się sprawdzić pokoju");
    showScreen("rooms");
  }
}

// ===== ROOMS LOGIC =====
async function createRoom(roomName){
  const nick = getNick();
  el("debugRooms").textContent = (getLang()==="en") ? "Creating room…" : "Tworzę pokój…";

  for(let tries=0; tries<12; tries++){
    const code = genCode6();
    const ref = roomRef(code);
    const snap = await boot.getDoc(ref);
    if(snap.exists()) continue;

    await boot.setDoc(ref, {
      name: roomName,
      adminUid: userUid,
      adminNick: nick,
      createdAt: boot.serverTimestamp(),
      currentRoundNo: 1,
      currentSeasonNo: 1,
      archiveCount: 0
    });

    const prof = getProfile() || {};
    const playerNo = prof.playerNo || getPlayerNo() || "";
    await boot.setDoc(boot.doc(db, "rooms", code, "players", userUid), {
      nick,
      uid: userUid,
      playerNo: String(playerNo||"").toUpperCase() || null,
      country: (prof.country || null),
      favClub: (prof.favClub || null),
      avatar: (prof.avatar || null),
      joinedAt: boot.serverTimestamp(),
      lastActiveAt: boot.serverTimestamp()
    });

    localStorage.setItem(KEY_ACTIVE_ROOM, code);
    pushRoomHistory(code);

    el("debugRooms").textContent = (getLang()==="en") ? `Room created ${code}` : `Utworzono pokój ${code}`;
    await openRoom(code);
    maybeShowRulesAfterRoomLogin();
    return;
  }
  el("debugRooms").textContent = (getLang()==="en")
    ? "Could not generate a free code (try again)."
    : "Nie udało się wygenerować wolnego kodu (spróbuj ponownie).";
}

async function openRoomWithEntryLoader(code, opts={}){
  showCenterLoading();
  const minimumLoaderTime = new Promise(resolve=>setTimeout(resolve, 5000));
  let roomOpened = false;
  try{
    await Promise.all([
      openRoom(code, opts).then(()=>{ roomOpened = true; }),
      minimumLoaderTime
    ]);
  }finally{
    hideCenterLoading();
  }
  if(roomOpened) maybeShowRulesAfterRoomLogin();
}

async function joinRoom(code){
  const nick = getNick();
  el("debugRooms").textContent = (getLang()==="en") ? "Joining…" : "Dołączam…";

  const ref = roomRef(code);
  const snap = await boot.getDoc(ref);
  if(!snap.exists()){
    el("debugRooms").textContent = (getLang()==="en") ? "Room not found." : "Nie ma takiego pokoju.";
    showToast(getLang()==="en" ? "Room not found" : "Nie ma takiego pokoju");
    return;
  }

  const prof = getProfile() || {};
  const playerNo = String(prof.playerNo || getPlayerNo() || "").trim().toUpperCase();

  // jeśli ten numer gracza już istnieje w pokoju, ZAWSZE użyj tego samego dokumentu gracza
  if(/^[A-Z0-9]{7}$/.test(playerNo)){
    const canonical = await __resolveRoomIdentityByPlayerNo(code, playerNo);
    if(canonical){
      const data = canonical.data() || {};
      if(data.nick) localStorage.setItem(KEY_NICK, String(data.nick));
      const merged = getProfile() || {};
      merged.nick = String(data.nick || nick || merged.nick || "");
      merged.playerNo = playerNo;
      if(data.country) merged.country = String(data.country);
      if(data.favClub) merged.favClub = String(data.favClub);
      if(data.avatar) merged.avatar = String(data.avatar);
      setProfile(merged);
      localStorage.setItem(KEY_PLAYER_NO, playerNo);
      localStorage.setItem(KEY_LAST_PLAYERNO, playerNo);
      __setAuthedThisSession(playerNo);
      localStorage.setItem(KEY_ACTIVE_ROOM, code);
      pushRoomHistory(code);
      el("debugRooms").textContent = (getLang()==="en") ? `Joined ${code}` : `Dołączono do ${code}`;
      await openRoomWithEntryLoader(code);
      return;
    }
  }

  // jeżeli numeru jeszcze nie ma w pokoju, utwórz normalny wpis tylko raz
  await boot.setDoc(boot.doc(db, "rooms", code, "players", userUid), {
    nick,
    uid: userUid,
    playerNo: playerNo || null,
    country: (prof.country || null),
    favClub: (prof.favClub || null),
    avatar: (prof.avatar || null),
    joinedAt: boot.serverTimestamp(),
    lastActiveAt: boot.serverTimestamp()
  }, { merge:true });

  localStorage.setItem(KEY_ACTIVE_ROOM, code);
  pushRoomHistory(code);

  el("debugRooms").textContent = (getLang()==="en") ? `Joined ${code}` : `Dołączono do ${code}`;
  await openRoomWithEntryLoader(code);
}

// Aktualizuj dane profilu gracza w bieżącym pokoju (jeśli jest otwarty)
async function updatePlayerDocProfile(){
  if(!currentRoomCode || !userUid) return;
  const prof = getProfile() || {};
  const nick = getNick();
  const playerNo = (prof.playerNo || getPlayerNo() || "").toUpperCase();
  try{
    await boot.setDoc(
      boot.doc(db, "rooms", currentRoomCode, "players", userUid),
      {
        nick: nick || null,
        playerNo: playerNo || null,
        country: prof.country || null,
        favClub: prof.favClub || null,
        avatar: prof.avatar || null,
        lastActiveAt: boot.serverTimestamp()
      },
      { merge:true }
    );
  }catch(e){
    // ignore
  }
}

async function leaveRoom(){
  if(!currentRoomCode) return;
  try{
    await boot.deleteDoc(boot.doc(db, "rooms", currentRoomCode, "players", userUid));
  }catch{}

  clearSavedRoom();
  cleanupRoomListeners();

  currentRoomCode = null;
  currentRoom = null;

  matchesCache = [];
  picksCache = {};
  picksDocByUid = {};
  picksNickByUid = {};
  picksPlayerNoByUid = {};
  picksUpdatedAtByUid = {};
  submittedByUid = {};
  lastPlayers = [];
  pointsByUid = {};
  myPoints = null;
  roomLeagueRows = [];
  roomPlacementCounts = new Map();

  renderMatches();
  renderPlayers([]);

  showScreen("home");
  showToast(getLang()==="en" ? "Left room" : "Opuszczono pokój");
}

function cleanupRoomListeners(){
  if(unsubRoomDoc){ unsubRoomDoc(); unsubRoomDoc=null; }
  if(unsubPlayers){ unsubPlayers(); unsubPlayers=null; }
  if(unsubMatches){ unsubMatches(); unsubMatches=null; }
  if(unsubPicks){ unsubPicks(); unsubPicks=null; }
  if(unsubRoomLeague){ unsubRoomLeague(); unsubRoomLeague=null; }
  stopMessagesListener();
}

// ===== OPEN ROOM =====
async function openRoom(code, opts={}){
  const { silent=false, force=false } = opts;
  code = (code||"").trim().toUpperCase();
  if(!code || code.length!==6) throw new Error("Bad code");

  if(!force && currentRoomCode === code){
    showScreen("room");
    return;
  }

  cleanupRoomListeners();
  currentRoomCode = code;
  showScreen("room");

  matchesCache = [];
  picksCache = {};
  picksDocByUid = {};
  picksNickByUid = {};
  picksPlayerNoByUid = {};
  picksUpdatedAtByUid = {};
  submittedByUid = {};
  lastPlayers = [];
  pointsByUid = {};
  myPoints = null;
  roomLeagueRows = [];
  roomPlacementCounts = new Map();

  renderMatches();
  renderPlayers([]);
  if(el("myPointsLabel")) el("myPointsLabel").textContent = "—";

  const ref = roomRef(code);
  const snap = await boot.getDoc(ref);
  if(!snap.exists()) throw new Error("Room not found");
  currentRoom = snap.data();

  currentRoundNo = currentRoom?.currentRoundNo || 1;
  currentSeasonNo = currentRoom?.currentSeasonNo || 1;
  refreshRoomSeasonLabels();
  updateRoomProfileLeagueMini();
  await updateRoomEventButtonState();

  el("roomName").textContent = currentRoom.name || "—";
  el("roomAdmin").textContent = currentRoom.adminNick || "—";
  el("roomCode").textContent = code;

  refreshNickLabels();
  subscribeRoomLeagueMini(code);

  const adm = isAdmin();
  el("btnAddQueue").style.display = adm ? "block" : "none";
  if (el("btnMyQueue")) el("btnMyQueue").style.display = adm ? "block" : "none";
  // 6000: widoczność „Wpisz wyniki” sterowana przez syncActionButtons()
  el("btnEnterResults").style.display = adm ? "block" : "none";
  el("btnEndRound").style.display = adm ? "block" : "none";
  el("btnEndRound").disabled = true;
  syncActionButtons();

  unsubRoomDoc = boot.onSnapshot(ref, (d)=>{
    if(!d.exists()) return;
    currentRoom = d.data();
    recomputeTypingDeadline();
    updateTypingDeadlineUI();
    el("roomName").textContent = currentRoom.name || "—";
    el("roomAdmin").textContent = currentRoom.adminNick || "—";
    const prevSeasonNo = currentSeasonNo;
    currentRoundNo = currentRoom?.currentRoundNo || 1;
    currentSeasonNo = currentRoom?.currentSeasonNo || 1;
    refreshRoomSeasonLabels();
    updateRoomProfileLeagueMini();
    updateRoomEventButtonState().catch(()=>{});
    if(prevSeasonNo !== currentSeasonNo) loadRoomPlacementCounts(code, currentSeasonNo);

    const adm2 = isAdmin();
    el("btnAddQueue").style.display = adm2 ? "block" : "none";
    if (el("btnMyQueue")) el("btnMyQueue").style.display = adm2 ? "block" : "none";
    // 6000: widoczność „Wpisz wyniki” sterowana przez syncActionButtons()
    el("btnEnterResults").style.display = adm2 ? "block" : "none";
    el("btnEndRound").style.display = adm2 ? "block" : "none";
    el("btnEndRound").disabled = !(adm2 && matchesCache.length && allResultsComplete());
    syncActionButtons();
    renderPlayers(lastPlayers);
    setTimeout(()=>{ maybeShowPendingEvents(); }, 200);
  });

  const pq = boot.query(playersCol(code), boot.orderBy("joinedAt","asc"));
  unsubPlayers = boot.onSnapshot(pq, (qs)=>{
    const arr = [];
    qs.forEach(docu=>{
      const data = docu.data() || {};
      arr.push({ id: docu.id, ...data, uid: data.uid || docu.id });
    });
    lastPlayers = arr;
    recomputeSubmittedMap();
    recomputePoints();
    renderPlayers(arr);
    scheduleRoomIdentityRepair();
  });

  unsubPicks = boot.onSnapshot(picksCol(code), (qs)=>{
    picksDocByUid = {};
    picksNickByUid = {};
    picksPlayerNoByUid = {};
    picksUpdatedAtByUid = {};
    qs.forEach(d=>{
      const data = d.data() || {};
      picksDocByUid[d.id] = data.picks || {};
      if(data.nick) picksNickByUid[d.id] = String(data.nick);
      if(data.playerNo) picksPlayerNoByUid[d.id] = normalizePlayerNoValue(data.playerNo);
      picksUpdatedAtByUid[d.id] = identityTimeMs(data.updatedAt || data.savedAt);
    });
    recomputeSubmittedMap();
    recomputePoints();
    renderPlayers(lastPlayers);
    scheduleRoomIdentityRepair();
  });

  const mq = boot.query(matchesCol(code), boot.orderBy("idx","asc"));
  unsubMatches = boot.onSnapshot(mq, async (qs)=>{
    const arr = [];
    qs.forEach(docu=>{
      arr.push({ id: docu.id, ...docu.data() });
    });
    matchesCache = arr;

    recomputeSubmittedMap();
    recomputePoints();

    renderPlayers(lastPlayers);

    await loadMyPicks();
    renderMatches();

    syncActionButtons();
    if(el("btnEndRound")) el("btnEndRound").disabled = !(isAdmin() && matchesCache.length && allResultsComplete());
  });

  // Wiadomości (czerwony wykrzyknik na btn_messages)
  startMessagesListener();

  // Presence (online dot)
  startPresenceHeartbeat();

  if(!silent) showToast((getLang()==="en") ? `In room: ${code}` : `W pokoju: ${code}`);
}

// ===== PICKS =====
async function loadMyPicks(){
  try{
    const ref = boot.doc(db, "rooms", currentRoomCode, "picks", userUid);
    const snap = await boot.getDoc(ref);
    if(!snap.exists()){
      picksCache = {};
      return;
    }
    const data = snap.data();
    picksCache = data?.picks || {};
    const pno = normalizePlayerNoValue(getPlayerNo() || getProfile()?.playerNo);
    if(pno && (!normalizePlayerNoValue(data?.playerNo) || !isUsefulPlayerNick(data?.nick))){
      boot.setDoc(ref, { uid:userUid, playerNo:pno, nick:getNick() || data?.nick || null, updatedAt:boot.serverTimestamp() }, {merge:true}).catch(()=>{});
    }
  }catch{
    picksCache = {};
  }
}

function allMyPicksFilled(){
  return isCompletePicksObject(picksCache);
}

// ===== 6000: ACTION BUTTON VISIBILITY =====
// Zasada: zanim zapiszesz typy -> widać „Zapisz typy”
// Po zapisaniu typów -> „Zapisz typy” znika, a adminowi pojawia się „Wpisz wyniki”.
function syncActionButtons(){
  const btnSave = el("btnSaveAll");
  const btnEnter = el("btnEnterResults");
  const btnAddQueue = el("btnAddQueue");
  const submitted = iAmSubmitted();
  const adm = isAdmin();
  const resultsOk = allResultsComplete();
  const everyoneSubmitted = allPlayersSubmitted();

  if(btnSave){
    btnSave.style.display = submitted ? "none" : "block";
    // jeśli nie zapisane, pilnujemy kompletności typów
    // 6008: po zamknięciu typowania blokujemy dopisywanie/zmianę typów
    btnSave.disabled = submitted ? true : (typingClosed || !allMyPicksFilled());
  }

  if(btnEnter){
    // 7028: "Wpisz wyniki" ma pojawić się adminowi po zapisaniu JEGO typów.
    // (inni gracze mogą jeszcze nie mieć zapisanych typów)
    const canEnter = (adm && matchesCache.length && (submitted || typingClosed));
    btnEnter.style.display = canEnter ? "block" : "none";
    btnEnter.disabled = !canEnter || resultsOk;
  }

  // 6003: po dodaniu kolejki (gdy istnieją mecze w aktywnej kolejce) blokujemy "Dodaj kolejkę"
  // aż do zakończenia kolejki (archiwizacja usuwa mecze -> przycisk znów aktywny).
  if(btnAddQueue){
    btnAddQueue.disabled = !!(adm && matchesCache.length);
  }
  // 7009+: przycisk usuwania pokoju widoczny tylko dla admina
  const btnDel = el("btnDeleteRoom");
  const delWrap = el("leftDeleteRoomCard");
  if(delWrap){
    delWrap.style.display = adm ? "flex" : "none";
  }
  if(btnDel){
    btnDel.style.display = adm ? "inline-flex" : "none";
    btnDel.disabled = !adm;
  }

}

async function saveAllPicks(){
  if(!currentRoomCode) return;

  if(typingClosed){
    showToast(getLang()==="en" ? "Typing closed" : "Typowanie zamknięte");
    return;
  }

  if(!matchesCache.length){
    showToast(getLang()==="en" ? "No matches" : "Brak meczów");
    return;
  }
  if(!allMyPicksFilled()){
    showToast(getLang()==="en" ? "Fill all picks" : "Uzupełnij wszystkie typy");
    return;
  }

  const ref = boot.doc(db, "rooms", currentRoomCode, "picks", userUid);
  await boot.setDoc(ref, {
    uid: userUid,
    playerNo: normalizePlayerNoValue(getPlayerNo() || getProfile()?.playerNo) || null,
    nick: getNick(),
    updatedAt: boot.serverTimestamp(),
    picks: picksCache
  }, { merge:true });

  showToast(getLang()==="en" ? "Picks saved ✅" : "Zapisano typy ✅");

  recomputeSubmittedMap();
  recomputePoints();
  renderPlayers(lastPlayers);
  syncActionButtons();
}

// ===== RENDER =====
function renderPlayers(players){
  const box = el("playersList");
  if(!box) return;
  box.innerHTML = "";

  // Numer gracza jest kluczem głównym. Kilka historycznych UID z tym samym numerem
  // wyświetlamy jako jednego gracza, z jednym nickiem, statusem i punktami.
  const visiblePlayers = getRoomPlayerIdentities(players)
    .filter(p => p.playerNo);

  const delBtn = el("btnDeletePlayer");
  if(delBtn) delBtn.style.display = isAdmin() ? "" : "none";

  const adminUid = String(currentRoom?.adminUid || "");
  const hasSettledResults = hasAnySettledResult();

  visiblePlayers.forEach(p=>{
    const row = document.createElement("div");
    row.className = "playerRow";

    const left = document.createElement("div");
    left.style.display = "flex";
    left.style.alignItems = "center";
    left.style.gap = "8px";
    left.style.minWidth = "0";

    const dot = document.createElement("div");
    dot.className = "presenceDot";
    const active = (p.members || []).some(member=>isPlayerActive(member));
    dot.style.width = "8px";
    dot.style.height = "8px";
    dot.style.borderRadius = "999px";
    dot.style.flex = "0 0 auto";
    dot.style.background = active ? "#33ff88" : "#ff4d4d";
    dot.style.boxShadow = active ? "0 0 10px rgba(51,255,136,.55)" : "0 0 10px rgba(255,77,77,.45)";
    dot.title = active ? (getLang()==="en" ? "Active" : "Aktywny") : (getLang()==="en" ? "Inactive" : "Nieaktywny");

    const name = document.createElement("div");
    const baseNick = isUsefulPlayerNick(p.nick) ? p.nick : (getLang()==="en" ? "Player" : "Gracz");
    const pn = isAdmin() ? p.playerNo : "";
    name.textContent = pn ? `${baseNick} [${pn}]` : baseNick;
    name.style.whiteSpace = "nowrap";
    name.style.overflow = "hidden";
    name.style.textOverflow = "ellipsis";

    const status = document.createElement("div");
    const ok = identitySubmitted(p);
    status.textContent = ok ? "✓" : "✗";
    status.style.fontWeight = "1000";
    status.style.fontSize = "16px";
    status.style.lineHeight = "1";
    status.style.color = ok ? "#33ff88" : "#ff4d4d";
    status.title = getLang()==="pl" ? (ok ? "Typy zapisane" : "Brak zapisanych typów") : (ok ? "Picks saved" : "Missing");

    left.appendChild(dot);
    left.appendChild(name);
    left.appendChild(status);

    const right = document.createElement("div");
    right.className = "row";
    right.style.gap = "6px";

    const isAdminIdentity = p.admin || p.memberUids.includes(adminUid);
    const isMyIdentity = p.memberUids.includes(String(userUid)) || p.playerNo === normalizePlayerNoValue(getPlayerNo() || getProfile()?.playerNo);

    if(isAdmin() && deletePlayerMode && !isAdminIdentity && !isMyIdentity){
      const chk = document.createElement("input");
      chk.type = "checkbox";
      chk.className = "delChk";
      chk.title = getLang()==="en" ? "Delete player" : "Usuń gracza";
      chk.onchange = async ()=>{
        if(!chk.checked) return;
        const confirmed = await confirmDeletePlayer(baseNick);
        if(!confirmed){ chk.checked = false; return; }
        await adminDeletePlayer(p.uid, baseNick);
      };
      right.appendChild(chk);
    }

    if(hasSettledResults && ok){
      const ptsBadge = document.createElement("div");
      ptsBadge.className = "badge";
      const pts = identityPoints(p);
      ptsBadge.textContent = getLang()==="en" ? `${pts} pts` : `${pts} pkt`;
      right.appendChild(ptsBadge);
    }

    const eye = document.createElement("button");
    eye.className = "eyeBtn";
    eye.textContent = "👁";
    const targetHasPicks = !!p.pickUid && isCompletePicksObject(picksDocByUid?.[p.pickUid]);
    const canPreviewPicks = !!typingClosed;
    eye.disabled = !(targetHasPicks && canPreviewPicks);
    eye.title = !targetHasPicks
      ? (getLang()==="en" ? "This player has not saved picks" : "Ten gracz nie zapisał typów")
      : (canPreviewPicks
        ? (getLang()==="en" ? "Preview picks" : "Podgląd typów")
        : (getLang()==="en" ? "Preview available after typing time ends" : "Podgląd dostępny po zakończeniu czasu typowania"));
    eye.onclick = ()=> openPicksPreview(p.pickUid || p.uid, baseNick);
    right.appendChild(eye);

    if(isAdminIdentity){
      const b = document.createElement("div");
      b.className = "badge";
      b.textContent = "ADMIN";
      right.appendChild(b);
    }

    row.appendChild(left);
    row.appendChild(right);
    box.appendChild(row);
  });
}

function createLogoImg(teamName){
  const slug = normalizeSlug(teamName);
  const img = document.createElement("img");
  img.className = "logo";
  img.alt = teamName;

  img.src = `./logos/${slug}.png`;
  img.onerror = () => {
    if(img.dataset.try === "jpg"){ img.style.display="none"; return; }
    img.dataset.try = "jpg";
    img.src = `./logos/${slug}.jpg`;
  };
  return img;
}

function renderMatches(){
  const list = el("matchesList");
  if(!list) return;
  list.innerHTML = "";

  recomputeTypingDeadline();

  el("matchesCount").textContent = String(matchesCache.length || 0);

  if(el("myPointsLabel")){
    if(hasAnySettledResult() && isCompletePicksObject(picksDocByUid[userUid])){
      el("myPointsLabel").textContent = String(pointsByUid[userUid] ?? 0);
    }else{
      el("myPointsLabel").textContent = "—";
    }
  }

  if(el("btnEndRound")) el("btnEndRound").disabled = !(isAdmin() && matchesCache.length && allResultsComplete());

  if(!matchesCache.length){
    const info = document.createElement("div");
    info.className = "sub";
    info.textContent = (getLang()==="en")
      ? "No active round. Admin can add a fixture."
      : "Brak aktywnej kolejki. Admin może dodać własną kolejkę.";
    list.appendChild(info);
    typingDeadlineMs = null;
    typingClosed = false;
    updateTypingDeadlineUI();
    updateSaveButtonState();
    return;
  }

  // 6009: jeśli czas typowania minął i gracz NIE zapisał typów, chowamy mecze z ekranu typowania.
  // Admin dalej widzi mecze (żeby mógł wpisać wyniki / zakończyć kolejkę / dodać nową).
  const hideMatchesForNonSubmitter = !!(typingClosed && !isAdmin() && !iAmSubmitted());
  if(hideMatchesForNonSubmitter){
    const info = document.createElement("div");
    info.className = "sub";
    info.style.padding = "14px 12px";
    info.style.border = "1px solid rgba(255,255,255,.12)";
    info.style.borderRadius = "16px";
    info.style.background = "rgba(0,0,0,.18)";
    info.style.textAlign = "center";
    info.style.fontWeight = "900";
    info.textContent = (getLang()==="en")
      ? "Typing time is over. You didn't save your picks."
      : "Czas typowania minął. Nie zapisano Twoich typów.";
    list.appendChild(info);

    // Stały dolny pasek licznika pozostaje widoczny także po zamknięciu typowania.
    updateTypingDeadlineUI();

    updateSaveButtonState();
    return;
  }

  const fmtKickoff = (m) => {
    // wspieramy różne nazwy pól z poprzednich/ przyszłych wersji
    const raw = m.kickoff ?? m.kickoffAt ?? m.dateTime ?? m.datetime ?? m.date ?? null;
    if(!raw) return "—";

    let d = null;
    if(raw instanceof Date) d = raw;
    else if(typeof raw === "number") d = new Date(raw);
    else if(typeof raw === "string"){
      const ms = Date.parse(raw);
      if(!Number.isNaN(ms)) d = new Date(ms);
    }
    if(!d || Number.isNaN(d.getTime())) return "—";

    try{
      const lang = (getLang && getLang()==="en") ? "en-GB" : "pl-PL";
      const dd = new Intl.DateTimeFormat(lang, { day:"2-digit", month:"2-digit" }).format(d);
      const tt = new Intl.DateTimeFormat(lang, { hour:"2-digit", minute:"2-digit" }).format(d);
      return `${dd} ${tt}`;
    }catch{
      const pad = (n)=>String(n).padStart(2,"0");
      return `${pad(d.getDate())}.${pad(d.getMonth()+1)} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
    }
  };

  for(const m of matchesCache){
    const row = document.createElement("div");
    row.className = "matchRow";
    if(m.cancelled){ row.classList.add("cancelledRow"); }

    // ===== KOLUMNA 1: MECZ DO TYPOWANIA =====
    const pickCol = document.createElement("div");
    pickCol.className = "matchPickCol";

    const leftTeam = document.createElement("div");
    leftTeam.className = "team";
    const lLogo = createLogoImg(m.home);
    const lName = document.createElement("div");
    lName.className = "teamName";
    lName.textContent = m.home || "—";
    leftTeam.appendChild(lLogo);
    leftTeam.appendChild(lName);

    const rightTeam = document.createElement("div");
    rightTeam.className = "team";
    rightTeam.style.justifyContent = "flex-end";
    const rName = document.createElement("div");
    rName.className = "teamName";
    rName.style.textAlign = "right";
    rName.textContent = m.away || "—";
    const rLogo = createLogoImg(m.away);
    rightTeam.appendChild(rName);
    rightTeam.appendChild(rLogo);

    const score = document.createElement("div");
    score.className = "scoreBox";

    const inpH = document.createElement("input");
    inpH.className = "scoreInput";
    inpH.inputMode = "numeric";
    inpH.placeholder = "0";
    inpH.value = (picksCache[m.id]?.h ?? "") === "" ? "" : String(picksCache[m.id]?.h ?? "");
    inpH.disabled = typingClosed;
    inpH.oninput = () => {
      const v = clampInt(inpH.value, 0, 20);
      picksCache[m.id] = picksCache[m.id] || {};
      picksCache[m.id].h = v;
      updateSaveButtonState();
    };

    const sep = document.createElement("div");
    sep.className = "sep";
    sep.textContent = ":";

    const inpA = document.createElement("input");
    inpA.className = "scoreInput";
    inpA.inputMode = "numeric";
    inpA.placeholder = "0";
    inpA.value = (picksCache[m.id]?.a ?? "") === "" ? "" : String(picksCache[m.id]?.a ?? "");
    inpA.disabled = typingClosed;
    inpA.oninput = () => {
      const v = clampInt(inpA.value, 0, 20);
      picksCache[m.id] = picksCache[m.id] || {};
      picksCache[m.id].a = v;
      updateSaveButtonState();
    };

    score.appendChild(inpH);
    score.appendChild(sep);
    score.appendChild(inpA);

    // 5208: wynik jest wyświetlany w osobnej kolumnie (matchResultCol)

    pickCol.appendChild(leftTeam);
    pickCol.appendChild(score);
    pickCol.appendChild(rightTeam);

    // ===== KOLUMNA 2: WYNIK =====
    const resCol = document.createElement("div");
    resCol.className = "matchResultCol";
    if(m.cancelled){
      resCol.textContent = (getLang()==="en") ? "Cancelled" : "Odwołano";
      resCol.classList.add("cancelledLabel");
    }else if(Number.isInteger(m.resultH) && Number.isInteger(m.resultA)){
      resCol.textContent = `${m.resultH}:${m.resultA}`;
    }else{
      resCol.textContent = "—";
    }

    // ===== KOLUMNA 3: STATUS TYPU + PUNKTY ZA MECZ =====
    const dtCol = document.createElement("div");
    dtCol.className = "matchDateCol matchJudgeCol";

    const pNow = picksCache[m.id] || {};
    const ptsOne = scoreOneMatch(pNow.h, pNow.a, m.resultH, m.resultA);
    const dot = document.createElement("span");
    dot.className = "dot matchJudgeDot " + ((ptsOne === null) ? "gray" : dotClassFor(pNow.h, pNow.a, m.resultH, m.resultA));
    dot.title = (ptsOne === null)
      ? ((getLang()==="en") ? "No settled points yet" : "Brak rozliczonych punktów")
      : ((getLang()==="en") ? `${ptsOne} pts` : `${ptsOne} pkt`);

    const ptsLbl = document.createElement("div");
    ptsLbl.className = "matchJudgePts";
    ptsLbl.textContent = (ptsOne === null)
      ? ((getLang()==="en") ? "pts —" : "pkt —")
      : ((getLang()==="en") ? `pts ${ptsOne}` : `pkt ${ptsOne}`);

    dtCol.appendChild(dot);
    dtCol.appendChild(ptsLbl);

    row.appendChild(pickCol);
    row.appendChild(resCol);
    row.appendChild(dtCol);
    list.appendChild(row);
  }



  // BUILD 3087: licznik jest w stałym dolnym pasku poza przewijaną listą meczów.
  updateTypingDeadlineUI();
  mainAttachMobileScoreKeyboard(list);
  updateSaveButtonState();
}

function updateSaveButtonState(){
  // 6000: aktualizuje też widoczność przycisków akcji
  syncActionButtons();
}

// ===== PODGLĄD TYPOW (MODAL) =====
function openPicksPreview(uid, nick){
  if(!currentRoomCode) return;
  recomputeTypingDeadline();
  if(!typingClosed){
    showToast(getLang()==="en"
      ? "Picks preview will be available after typing time ends"
      : "Podgląd typów będzie dostępny po zakończeniu czasu typowania");
    return;
  }

  const picksObj = picksDocByUid[uid] || null;
  const hasPicks = isCompletePicksObject(picksObj);

  const wrap = document.createElement("div");
  wrap.style.display = "flex";
  wrap.style.flexDirection = "column";
  wrap.style.gap = "10px";

  const top = document.createElement("div");
  top.className = "row";
  top.style.flexWrap = "wrap";

  const titleChip = document.createElement("div");
  titleChip.className = "chip";
  titleChip.textContent = (getLang()==="en") ? `Player: ${nick}` : `Gracz: ${nick}`;

  const roundChip = document.createElement("div");
  roundChip.className = "chip";
  roundChip.textContent = `${t("round")} ${currentRoundNo} • ${(getLang()==="en") ? `Season ${currentSeasonNo}` : `Sezon ${currentSeasonNo}`}`;

  const ptsChip = document.createElement("div");
  ptsChip.className = "chip";
  if(allResultsComplete() && hasPicks){
    const pts = pointsByUid[uid] ?? 0;
    ptsChip.textContent = (getLang()==="en") ? `POINTS: ${pts}` : `PUNKTY: ${pts}`;
  }else{
    ptsChip.textContent = (getLang()==="en") ? `POINTS: —` : `PUNKTY: —`;
  }

  top.appendChild(titleChip);
  top.appendChild(roundChip);
  top.appendChild(ptsChip);
  wrap.appendChild(top);

  if(!hasPicks){
    const info = document.createElement("div");
    info.className = "sub";
    info.textContent = (getLang()==="en")
      ? "This player has not saved picks for this round."
      : "Ten gracz nie ma jeszcze zapisanych typów w tej kolejce.";
    wrap.appendChild(info);
    modalOpen((getLang()==="en") ? "Picks preview" : "Podgląd typów", wrap);
    return;
  }

  for(const m of matchesCache){
    const row = document.createElement("div");
    row.className = "matchCard";

    const leftTeam = document.createElement("div");
    leftTeam.className = "team";
    leftTeam.appendChild(createLogoImg(m.home));
    const ln = document.createElement("div");
    ln.className = "teamName";
    ln.textContent = m.home || "—";
    leftTeam.appendChild(ln);

    const score = document.createElement("div");
    score.className = "scoreBox";

    const p = picksObj[m.id];
    const pickPill = document.createElement("div");
    pickPill.className = "resultPill";
    pickPill.textContent = (getLang()==="en") ? `Pick: ${p.h}:${p.a}` : `Typ: ${p.h}:${p.a}`;
    score.appendChild(pickPill);

    const resOk = Number.isInteger(m.resultH) && Number.isInteger(m.resultA);
    const dot = document.createElement("span");
    dot.className = "dot " + (resOk ? dotClassFor(p.h,p.a,m.resultH,m.resultA) : "gray");

    const resPill = document.createElement("div");
    resPill.className = "resultPill";
    resPill.textContent = resOk
      ? ((getLang()==="en") ? `Result: ${m.resultH}:${m.resultA}` : `Wynik: ${m.resultH}:${m.resultA}`)
      : ((getLang()==="en") ? "Result: —" : "Wynik: —");

    const pts = resOk ? scoreOneMatch(p.h,p.a,m.resultH,m.resultA) : null;
    const ptsPill = document.createElement("div");
    ptsPill.className = "resultPill";
    ptsPill.textContent = (pts === null)
      ? ((getLang()==="en") ? "pts: —" : "pkt: —")
      : ((getLang()==="en") ? `pts: ${pts}` : `pkt: ${pts}`);

    score.appendChild(dot);
    score.appendChild(resPill);
    score.appendChild(ptsPill);

    const rightTeam = document.createElement("div");
    rightTeam.className = "team";
    rightTeam.style.justifyContent = "flex-end";
    const rn = document.createElement("div");
    rn.className = "teamName";
    rn.style.textAlign = "right";
    rn.textContent = m.away || "—";
    rightTeam.appendChild(rn);
    rightTeam.appendChild(createLogoImg(m.away));

    row.appendChild(leftTeam);
    row.appendChild(score);
    row.appendChild(rightTeam);

    wrap.appendChild(row);
  }

  modalOpen((getLang()==="en") ? "Picks preview" : "Podgląd typów", wrap);
}

// ===== RESULTS SCREEN (ADMIN) =====
const resultsDraft = {}; // matchId -> {h,a}

// 7030: odwoływanie meczów z ekranu wpisywania wyników (btn_matches_cancel.png)
let resultsCancelMode = false;
const resultsCancelSelected = new Set();

let _cancelMatchConfirmModal = null;
function ensureCancelMatchConfirmModal(){
  if(_cancelMatchConfirmModal) return _cancelMatchConfirmModal;
  ensureSystemConfirmStyles();

  if(!document.getElementById('cancelMatchConfirmStyles')){
    const st = document.createElement('style');
    st.id = 'cancelMatchConfirmStyles';
    st.textContent = `
      .cancelMatchOverlay{position:fixed;inset:0;z-index:99999;background:rgba(0,0,0,.55);display:none;align-items:center;justify-content:center;padding:16px;}
      .cancelMatchBox{width:min(760px,92vw);background:rgba(6,18,40,.92);border:1px solid rgba(255,255,255,.12);border-radius:16px;box-shadow:0 18px 60px rgba(0,0,0,.55);padding:22px 22px 18px;}
      .cancelMatchTitle{font-weight:800;font-size:22px;margin:0 0 10px 0;color:#fff;}
      .cancelMatchText{font-weight:600;line-height:1.35;font-size:15px;color:rgba(255,255,255,.88);}
      .cancelMatchActions.systemConfirmActions{margin-top:18px;}
    `;
    document.head.appendChild(st);
  }

  const overlay = document.createElement('div');
  overlay.className = 'cancelMatchOverlay';
  overlay.innerHTML = `
    <div class="cancelMatchBox" role="dialog" aria-modal="true">
      <div class="cancelMatchTitle">${getLang()==='en' ? 'Cancelled match' : 'Mecz odwołany'}</div>
      <div class="cancelMatchText" id="cancelMatchConfirmText"></div>
      <div class="cancelMatchActions systemConfirmActions">
        <button id="cancelMatchBtnYes" class="modernAppBtn systemConfirmBtn" type="button">
          <span class="appBtnIcon ico-check" aria-hidden="true"></span><span class="label-pl">TAK</span><span class="label-en">YES</span>
        </button>
        <button id="cancelMatchBtnNo" class="modernAppBtn systemConfirmBtn" type="button">
          <span class="appBtnIcon ico-no" aria-hidden="true"></span><span class="label-pl">NIE</span><span class="label-en">NO</span>
        </button>
      </div>
    </div>
  `;
  document.body.appendChild(overlay);

  const elText = overlay.querySelector('#cancelMatchConfirmText');
  const btnYes = overlay.querySelector('#cancelMatchBtnYes');
  const btnNo = overlay.querySelector('#cancelMatchBtnNo');

  let _resolver = null;
  function close(val){
    overlay.style.display = 'none';
    const r = _resolver; _resolver = null;
    if(r) r(val);
  }

  overlay.addEventListener('click', (e)=>{ if(e.target === overlay) close(false); });
  btnNo.addEventListener('click', ()=>close(false));
  btnYes.addEventListener('click', ()=>close(true));

  _cancelMatchConfirmModal = {
    open: (text)=>{
      const en = getLang()==='en';
      elText.textContent = text;
      btnYes.setAttribute('aria-label', en ? 'Yes' : 'Tak');
      btnNo.setAttribute('aria-label', en ? 'No' : 'Nie');
      overlay.style.display = 'flex';
      return new Promise(resolve=>{ _resolver = resolve; });
    }
  };

  return _cancelMatchConfirmModal;
}

function openResultsScreen(){
  if(!currentRoomCode) return;
  if(!isAdmin()) return;

  // 7030: reset odwoływania meczów
  resultsCancelMode = false;
  resultsCancelSelected.clear();

  el("resRoomName").textContent = currentRoom?.name || "—";
  el("resRound").textContent = `${t("round")} ${currentRoundNo}`;

  for(const m of matchesCache){
    resultsDraft[m.id] = {
      h: Number.isInteger(m.resultH) ? m.resultH : null,
      a: Number.isInteger(m.resultA) ? m.resultA : null
    };
  }

  renderResultsList();
  showScreen("results");
}

function renderResultsList(){
  const list = el("resultsList");
  if(!list) return;
  list.innerHTML = "";

  for(const m of matchesCache){
    const card = document.createElement("div");
    card.className = "matchCard";

    const leftTeam = document.createElement("div");
    leftTeam.className = "team";
    leftTeam.appendChild(createLogoImg(m.home));
    const lName = document.createElement("div");
    lName.className = "teamName";
    lName.textContent = m.home || "—";
    leftTeam.appendChild(lName);

    const rightTeam = document.createElement("div");
    rightTeam.className = "team";
    rightTeam.style.justifyContent = "flex-end";
    const rName = document.createElement("div");
    rName.className = "teamName";
    rName.style.textAlign = "right";
    rName.textContent = m.away || "—";
    rightTeam.appendChild(rName);
    rightTeam.appendChild(createLogoImg(m.away));

    const score = document.createElement("div");
    score.className = "scoreBox";

    const inpH = document.createElement("input");
    inpH.className = "scoreInput";
    inpH.inputMode = "numeric";
    inpH.placeholder = "0";
    inpH.value = resultsDraft[m.id]?.h ?? "";
    inpH.oninput = () => {
      const v = clampInt(inpH.value, 0, 20);
      resultsDraft[m.id].h = v;
    };

    const sep = document.createElement("div");
    sep.className = "sep";
    sep.textContent = ":";

    const inpA = document.createElement("input");
    inpA.className = "scoreInput";
    inpA.inputMode = "numeric";
    inpA.placeholder = "0";
    inpA.value = resultsDraft[m.id]?.a ?? "";
    inpA.oninput = () => {
      const v = clampInt(inpA.value, 0, 20);
      resultsDraft[m.id].a = v;
    };

    // Wynik zapisany jest ostateczny i nie może być już edytowany.
    if(m.cancelled){
      const lab = document.createElement("div");
      lab.className = "cancelledPill";
      lab.textContent = (getLang()==="en") ? "Cancelled" : "Odwołano";
      score.appendChild(lab);
      card.classList.add("resultLockedRow");
    }else if(isMatchResultLocked(m)){
      const locked = document.createElement("div");
      locked.className = "lockedResultPill";
      locked.textContent = `${m.resultH} : ${m.resultA}`;
      locked.title = getLang()==="en" ? "Saved result — editing is locked" : "Zapisany wynik — edycja zablokowana";
      score.appendChild(locked);
      card.classList.add("resultLockedRow");
    }else{
      score.appendChild(inpH);
      score.appendChild(sep);
      score.appendChild(inpA);
    }

    card.appendChild(leftTeam);
    card.appendChild(score);
    card.appendChild(rightTeam);

    // 7030: checkboxy do odwoływania meczów – kolumna po prawej stronie
    const cancelCol = document.createElement("div");
    cancelCol.className = "cancelCol";
    if(resultsCancelMode && !isMatchResultLocked(m)){
      const chk = document.createElement("input");
      chk.type = "checkbox";
      chk.className = "cancelChk";
      chk.checked = resultsCancelSelected.has(m.id);
      chk.onchange = () => {
        if(chk.checked) resultsCancelSelected.add(m.id);
        else resultsCancelSelected.delete(m.id);
      };
      cancelCol.appendChild(chk);
    }else{
      cancelCol.innerHTML = "&nbsp;";
    }
    card.appendChild(cancelCol);

    if(m.cancelled) card.classList.add("cancelledRow");

    list.appendChild(card);
  }
  mainAttachMobileScoreKeyboard(list);
}

async function saveResults(){
  if(!currentRoomCode) return;
  if(!isAdmin()) { showToast(getLang()==="en" ? "Admin only" : "Tylko admin"); return; }
  if(!matchesCache.length) { showToast(getLang()==="en" ? "No matches" : "Brak meczów"); return; }

  // 7030: jeśli zaznaczono mecze do odwołania – potwierdź i oznacz je jako cancelled
  if(resultsCancelSelected.size){
    const txt = (getLang()==='en')
      ? 'Was the match cancelled and there is no final result?'
      : 'Czy mecz został odwołany i nie ma ostatecznego wyniku pojedynku?';
    const ok = await ensureCancelMatchConfirmModal().open(txt);
    if(!ok) {
      // nie zmieniamy nic; użytkownik może dalej wpisać wyniki
    } else {
      const b0 = boot.writeBatch(db);
      for(const id of resultsCancelSelected){
        const ref = boot.doc(db, 'rooms', currentRoomCode, 'matches', id);
        b0.update(ref, {
          cancelled: true,
          cancelledAt: boot.serverTimestamp(),
          cancelledBy: userUid,
          resultLocked: true,
          resultH: null,
          resultA: null
        });
      }
      await b0.commit();

      for(const id of resultsCancelSelected){
        const m = matchesCache.find(x=>x.id===id);
        if(m){
          m.cancelled = true;
          m.resultLocked = true;
          m.resultH = null;
          m.resultA = null;
        }
        if(resultsDraft[id]){ resultsDraft[id].h = null; resultsDraft[id].a = null; }
      }
      resultsCancelSelected.clear();
      resultsCancelMode = false;
      renderResultsList();
      renderMatches();
      syncActionButtons();
    }
  }

  // 6002: pozwalamy wpisywać pojedyncze wyniki (nie wszystkie mecze są równocześnie).
  // Zapisujemy tylko te mecze, gdzie podano OBA pola wyniku.
  const updates = [];
  for(const m of matchesCache){
    if(isMatchResultLocked(m)) continue;
    const d = resultsDraft[m.id];
    const hOk = d && Number.isInteger(d.h);
    const aOk = d && Number.isInteger(d.a);

    // jeśli coś wpisane, wymagamy kompletu dla danego meczu
    if(hOk || aOk){
      if(!(hOk && aOk)){
        showToast(getLang()==="en" ? "Enter both scores for a match" : "Wpisz oba pola wyniku dla meczu");
        return;
      }
      updates.push({ id: m.id, h: d.h, a: d.a });
    }
  }

  if(!updates.length){
    showToast(getLang()==="en" ? "No results to save" : "Brak wyników do zapisania");
    return;
  }

  const b = boot.writeBatch(db);
  for(const u of updates){
    const ref = boot.doc(db, "rooms", currentRoomCode, "matches", u.id);
    b.update(ref, {
      resultH: u.h,
      resultA: u.a,
      resultAt: boot.serverTimestamp(),
      resultBy: userUid,
      resultLocked: true
    });
  }
  await b.commit();

  // natychmiast odśwież lokalny cache, żeby wyniki od razu pokazały się na ekranie
  for(const u of updates){
    const m = matchesCache.find(x=>x.id===u.id);
    if(m){
      m.resultH = u.h;
      m.resultA = u.a;
      m.resultLocked = true;
    }
  }

  recomputePoints();
  renderPlayers(lastPlayers);
  renderMatches();
  syncActionButtons();
  if(el("btnEndRound")) el("btnEndRound").disabled = !(isAdmin() && matchesCache.length && allResultsComplete());

  showToast(getLang()==="en" ? "Results saved and locked ✅" : "Wyniki zapisane i zablokowane ✅");
  showScreen("room");
}

// ===== ARCHIWUM KOLEJEK (HISTORIA) =====

// Custom confirm modal (instead of system window.confirm) for ending a round.
// Uses ui/buttons/{lang}/btn_yes.png and btn_no.png
let _endRoundConfirmModal = null;

// ===== POTWIERDZENIE ZMIAN W PROFILU =====
let _profileChangeConfirmModal = null;
function ensureProfileChangeConfirmModal(){
  if(_profileChangeConfirmModal) return _profileChangeConfirmModal;

  if(!document.getElementById("profileChangeConfirmStyles")){
    const st = document.createElement('style');
    st.id = "profileChangeConfirmStyles";
    st.textContent = `
      .profileChangeOverlay{position:fixed;inset:0;z-index:99999;background:rgba(0,0,0,.55);display:none;align-items:center;justify-content:center;}
      .profileChangeBox{width:min(760px,92vw);background:rgba(6,18,40,.92);border:1px solid rgba(255,255,255,.12);border-radius:16px;box-shadow:0 18px 60px rgba(0,0,0,.55);padding:22px 22px 18px;}
      .profileChangeTitle{font-weight:800;font-size:20px;margin:0 0 10px 0;color:#fff;}
      .profileChangeText{font-weight:600;line-height:1.35;font-size:15px;color:rgba(255,255,255,.88);}
      .profileChangeActions{display:flex;gap:18px;justify-content:center;align-items:center;margin-top:18px;}
      .profileChangeBtnImg{height:58px;cursor:pointer;user-select:none;-webkit-user-drag:none;filter:drop-shadow(0 6px 10px rgba(0,0,0,.35));}
      .profileChangeBtnImg:active{transform:translateY(1px);}
      @media (max-width:520px){.profileChangeBtnImg{height:52px;}}
    `;
    document.head.appendChild(st);
  }

  const overlay = document.createElement('div');
  overlay.className = 'profileChangeOverlay';
  overlay.innerHTML = `
    <div class="profileChangeBox" role="dialog" aria-modal="true">
      <div class="profileChangeTitle" id="profileChangeTitle"></div>
      <div class="profileChangeText" id="profileChangeText"></div>
      <div class="profileChangeActions">
        <img id="profileChangeYes" class="profileChangeBtnImg" alt="Yes" />
        <img id="profileChangeNo" class="profileChangeBtnImg" alt="No" />
      </div>
    </div>
  `;
  document.body.appendChild(overlay);

  const elTitle = overlay.querySelector('#profileChangeTitle');
  const elText  = overlay.querySelector('#profileChangeText');
  const btnYes  = overlay.querySelector('#profileChangeYes');
  const btnNo   = overlay.querySelector('#profileChangeNo');

  let _resolver = null;

  function close(val){
    overlay.style.display = 'none';
    const r = _resolver; _resolver = null;
    if(r) r(val);
  }

  btnYes.addEventListener('click', ()=>close(true));
  btnNo.addEventListener('click', ()=>close(false));
  overlay.addEventListener('click', (e)=>{ if(e.target === overlay) close(false); });

  _profileChangeConfirmModal = {
    open: ({title, text}={})=>{
      const lang = getLang()==='en' ? 'en' : 'pl';
      btnYes.src = `ui/buttons/${lang}/btn_yes.png`;
      btnNo.src  = `ui/buttons/${lang}/btn_no.png`;
      elTitle.textContent = title || (lang==='en' ? 'Profile changes' : 'Zmiany profilu');
      elText.textContent  = text  || '';
      overlay.style.display = 'flex';
      return new Promise(resolve=>{ _resolver = resolve; });
    }
  };
  return _profileChangeConfirmModal;
}

function generateFreshPlayerNo(countryCode){
  const c = String(countryCode || "").trim().toUpperCase();
  const prefix = (c && /^[A-Z]{2}$/.test(c)) ? c[0] : "X";
  const digits = String(Math.floor(Math.random()*1_000_000)).padStart(6, "0");
  const next = prefix + digits;
  localStorage.setItem(KEY_PLAYER_NO, next);
  const p = getProfile() || {};
  p.playerNo = next;
  setProfile(p);
  return next;
}

function ensureEndRoundConfirmModal(){
  if(_endRoundConfirmModal) return _endRoundConfirmModal;
  ensureSystemConfirmStyles();

  // BUILD 3087: systemowe przyciski TAK/NIE zgodne z resztą gry.
  if(!document.getElementById("endRoundConfirmStyles")){
    const st = document.createElement('style');
    st.id = "endRoundConfirmStyles";
    st.textContent = `
      .endRoundOverlay{position:fixed;inset:0;z-index:99999;background:rgba(0,0,0,.55);display:none;align-items:center;justify-content:center;padding:16px;}
      .endRoundBox{width:min(720px,92vw);background:rgba(6,18,40,.94);border:1px solid rgba(255,255,255,.12);border-radius:16px;box-shadow:0 18px 60px rgba(0,0,0,.55);padding:22px 22px 18px;}
      .endRoundTitle{font-weight:900;font-size:22px;margin:0 0 10px 0;color:#fff;}
      .endRoundText{font-weight:650;line-height:1.35;font-size:15px;color:rgba(255,255,255,.90);white-space:pre-wrap;}
      .endRoundActions.systemConfirmActions{margin-top:20px;}
    `;
    document.head.appendChild(st);
  }

  const overlay = document.createElement('div');
  overlay.className = 'endRoundOverlay';
  overlay.innerHTML = `
    <div class="endRoundBox" role="dialog" aria-modal="true" aria-labelledby="endRoundConfirmTitle">
      <div class="endRoundTitle" id="endRoundConfirmTitle"></div>
      <div class="endRoundText" id="endRoundConfirmText"></div>
      <div class="endRoundActions systemConfirmActions">
        <button id="endRoundBtnYes" class="modernAppBtn systemConfirmBtn" type="button">
          <span class="appBtnIcon ico-check" aria-hidden="true"></span><span class="label-pl">TAK</span><span class="label-en">YES</span>
        </button>
        <button id="endRoundBtnNo" class="modernAppBtn systemConfirmBtn" type="button">
          <span class="appBtnIcon ico-no" aria-hidden="true"></span><span class="label-pl">NIE</span><span class="label-en">NO</span>
        </button>
      </div>
    </div>
  `;
  document.body.appendChild(overlay);

  const elTitle = overlay.querySelector('#endRoundConfirmTitle');
  const elText = overlay.querySelector('#endRoundConfirmText');
  const btnYes = overlay.querySelector('#endRoundBtnYes');
  const btnNo = overlay.querySelector('#endRoundBtnNo');

  let _resolver = null;
  function close(val){
    overlay.style.display = 'none';
    const r = _resolver; _resolver = null;
    if(r) r(val);
  }

  overlay.addEventListener('click', (e)=>{
    if(e.target === overlay) close(false);
  });
  btnNo.addEventListener('click', ()=>close(false));
  btnYes.addEventListener('click', ()=>close(true));

  _endRoundConfirmModal = {
    open: (text)=>{
      const en = getLang()==='en';
      elTitle.textContent = en ? 'End round' : 'Zakończ kolejkę';
      elText.textContent = text;
      btnYes.setAttribute('aria-label', en ? 'Yes' : 'Tak');
      btnNo.setAttribute('aria-label', en ? 'No' : 'Nie');
      overlay.style.display = 'flex';
      return new Promise(resolve=>{ _resolver = resolve; });
    }
  };

  return _endRoundConfirmModal;
}

async function customConfirmEndRound(){
  const txt = (getLang()==='en')
    ? 'End the round? Ending will archive the round and add all points to players.'
    : 'Czy zakończyć kolejkę? Zakończenie spowoduje przeniesienie do archiwum a wszystkie punkty doliczone do graczy.';
  return await ensureEndRoundConfirmModal().open(txt);
}

// Custom confirm modal for leaving room (instead of system confirm)
let _leaveRoomConfirmModal = null;
function ensureLeaveRoomConfirmModal(){
  if(_leaveRoomConfirmModal) return _leaveRoomConfirmModal;
  ensureSystemConfirmStyles();

  if(!document.getElementById("leaveRoomConfirmStyles")){
    const st = document.createElement('style');
    st.id = "leaveRoomConfirmStyles";
    st.textContent = `
      .leaveRoomOverlay{position:fixed;inset:0;z-index:99999;background:rgba(0,0,0,.55);display:none;align-items:center;justify-content:center;padding:16px;}
      .leaveRoomBox{width:min(820px,92vw);background:rgba(6,18,40,.94);border:1px solid rgba(255,255,255,.12);border-radius:16px;box-shadow:0 18px 60px rgba(0,0,0,.55);padding:22px 22px 18px;}
      .leaveRoomTitle{font-weight:900;font-size:22px;margin:0 0 10px 0;color:#fff;}
      .leaveRoomText{font-weight:650;line-height:1.35;font-size:15px;color:rgba(255,255,255,.90);white-space:pre-wrap;}
    `;
    document.head.appendChild(st);
  }

  const overlay = document.createElement('div');
  overlay.className = 'leaveRoomOverlay';
  overlay.innerHTML = `
    <div class="leaveRoomBox" role="dialog" aria-modal="true">
      <div class="leaveRoomTitle" id="leaveRoomConfirmTitle"></div>
      <div class="leaveRoomText" id="leaveRoomConfirmText"></div>
      <div class="leaveRoomActions systemConfirmActions">
        <button id="leaveRoomBtnYes" class="modernAppBtn systemConfirmBtn" type="button">
          <span class="appBtnIcon ico-check" aria-hidden="true"></span><span class="label-pl">TAK</span><span class="label-en">YES</span>
        </button>
        <button id="leaveRoomBtnNo" class="modernAppBtn systemConfirmBtn" type="button">
          <span class="appBtnIcon ico-no" aria-hidden="true"></span><span class="label-pl">NIE</span><span class="label-en">NO</span>
        </button>
      </div>
    </div>
  `;
  document.body.appendChild(overlay);

  const elTitle = overlay.querySelector('#leaveRoomConfirmTitle');
  const elText = overlay.querySelector('#leaveRoomConfirmText');
  const btnYes = overlay.querySelector('#leaveRoomBtnYes');
  const btnNo = overlay.querySelector('#leaveRoomBtnNo');

  let _resolver = null;
  function close(val){
    overlay.style.display = 'none';
    const r = _resolver; _resolver = null;
    if(r) r(val);
  }

  overlay.addEventListener('click', (e)=>{ if(e.target === overlay) close(false); });
  btnNo.addEventListener('click', ()=>close(false));
  btnYes.addEventListener('click', ()=>close(true));

  _leaveRoomConfirmModal = {
    open: (text)=>{
      const en = getLang()==='en';
      elTitle.textContent = en ? 'Leave room' : 'Opuść pokój';
      btnYes.setAttribute('aria-label', en ? 'Yes' : 'Tak');
      btnNo.setAttribute('aria-label', en ? 'No' : 'Nie');
      elText.textContent = text;
      overlay.style.display = 'flex';
      return new Promise(resolve=>{ _resolver = resolve; });
    }
  };
  return _leaveRoomConfirmModal;
}

async function customConfirmLeaveRoom(){
  const txt = (getLang()==='en')
    ? 'When you leave the room, you can return later, but you will need the access code.\nBefore leaving, save the code so you can join again.\nContinue?'
    : 'Kiedy opuścisz pokój ponownie będziesz mógł do niego powrócić ale trzeba będzie podać kod dostępu do pokoju.\nPrzed opuszczeniem pokoju zapisz sobie kod aby móc do niego ponownie wejść.\nCzy kontynuować?';
  return await ensureLeaveRoomConfirmModal().open(txt);
}


// ===== 7009/7019: Custom confirm modal for deleting room (ADMIN ONLY) =====
// (W v7018 brakowało implementacji – przez to przycisk "Usuwanie pokoju" nie reagował.)
let _deleteRoomConfirmModal = null;
function ensureDeleteRoomConfirmModal(){
  if(_deleteRoomConfirmModal) return _deleteRoomConfirmModal;
  ensureSystemConfirmStyles();

  if(!document.getElementById('deleteRoomConfirmStyles')){
    const st = document.createElement('style');
    st.id = 'deleteRoomConfirmStyles';
    st.textContent = `
      .deleteRoomOverlay{position:fixed;inset:0;z-index:99999;background:rgba(0,0,0,.62);display:none;align-items:center;justify-content:center;padding:16px;}
      .deleteRoomBox{width:min(900px,92vw);background:rgba(6,18,40,.94);border:1px solid rgba(255,255,255,.14);border-radius:18px;box-shadow:0 18px 60px rgba(0,0,0,.6);padding:24px 22px 18px;}
      .deleteRoomTitle{font-weight:950;font-size:22px;margin:0 0 10px 0;color:#fff;}
      .deleteRoomText{font-weight:700;line-height:1.35;font-size:15px;color:rgba(255,255,255,.92);white-space:pre-wrap;}
    `;
    document.head.appendChild(st);
  }

  const overlay = document.createElement('div');
  overlay.className = 'deleteRoomOverlay';
  overlay.innerHTML = `
    <div class="deleteRoomBox" role="dialog" aria-modal="true">
      <div class="deleteRoomTitle" id="deleteRoomConfirmTitle"></div>
      <div class="deleteRoomText" id="deleteRoomConfirmText"></div>
      <div class="deleteRoomActions systemConfirmActions">
        <button id="deleteRoomBtnYes" class="modernAppBtn systemConfirmBtn" type="button">
          <span class="appBtnIcon ico-check" aria-hidden="true"></span><span class="label-pl">TAK</span><span class="label-en">YES</span>
        </button>
        <button id="deleteRoomBtnNo" class="modernAppBtn systemConfirmBtn" type="button">
          <span class="appBtnIcon ico-no" aria-hidden="true"></span><span class="label-pl">NIE</span><span class="label-en">NO</span>
        </button>
      </div>
    </div>
  `;
  document.body.appendChild(overlay);

  const elTitle = overlay.querySelector('#deleteRoomConfirmTitle');
  const elText = overlay.querySelector('#deleteRoomConfirmText');
  const btnYes = overlay.querySelector('#deleteRoomBtnYes');
  const btnNo = overlay.querySelector('#deleteRoomBtnNo');

  let _resolver = null;
  function close(val){
    overlay.style.display = 'none';
    const r = _resolver; _resolver = null;
    if(r) r(val);
  }

  overlay.addEventListener('click', (e)=>{ if(e.target === overlay) close(false); });
  btnNo.addEventListener('click', ()=>close(false));
  btnYes.addEventListener('click', ()=>close(true));

  _deleteRoomConfirmModal = {
    open: (text)=>{
      const en = getLang()==='en';
      elTitle.textContent = en ? 'Delete room' : 'Usuń pokój';
      btnYes.setAttribute('aria-label', en ? 'Yes' : 'Tak');
      btnNo.setAttribute('aria-label', en ? 'No' : 'Nie');
      elText.textContent = text;
      overlay.style.display = 'flex';
      return new Promise(resolve=>{ _resolver = resolve; });
    }
  };

  return _deleteRoomConfirmModal;
}

async function customConfirmDeleteRoom(){
  const txt = (getLang()==='en')
    ? 'Are you sure you want to delete this room?\nThis process is permanent and cannot be undone.'
    : 'Czy na pewno chcesz usunąć ten pokój.\nProces ten jest definitywny i nie ma po nim możliwości cofnięcia procesu.';
  return await ensureDeleteRoomConfirmModal().open(txt);
}

async function __deleteAllDocsInCollection(colRef){
  const snap = await boot.getDocs(colRef);
  const docs = snap.docs || [];
  const CHUNK = 400;
  for(let i=0;i<docs.length;i+=CHUNK){
    const b = boot.writeBatch(db);
    docs.slice(i,i+CHUNK).forEach(d=> b.delete(d.ref));
    await b.commit();
  }
}

async function deleteRoomConfirmAndDelete(){
  if(!currentRoomCode) return;
  if(!isAdmin()) { showToast(getLang()==='en' ? 'Admin only' : 'Tylko admin'); return; }

  const ok = await customConfirmDeleteRoom();
  if(!ok) return;

  const code = currentRoomCode;
  try{
    showToast(getLang()==='en' ? 'Deleting room…' : 'Usuwanie pokoju…');

    // Kolekcje pokoju: players, matches, picks, rounds (archiwum), league, messages.
    await __deleteAllDocsInCollection(playersCol(code));
    await __deleteAllDocsInCollection(matchesCol(code));
    await __deleteAllDocsInCollection(picksCol(code));
    await __deleteAllDocsInCollection(roundsCol(code));
    await __deleteAllDocsInCollection(leagueCol(code));
    await __deleteAllDocsInCollection(boot.collection(db, 'rooms', code, 'messages'));

    // Na końcu dokument pokoju
    await boot.deleteDoc(roomRef(code));

  }catch(e){
    console.error(e);
    showToast(getLang()==='en' ? 'Delete failed' : 'Nie udało się usunąć');
    return;
  }

  // lokalny cleanup + wyjście
  clearSavedRoom();
  cleanupRoomListeners();
  currentRoomCode = null;
  currentRoom = null;
  matchesCache = [];
  picksCache = {};
  picksDocByUid = {};

  showScreen('home');
}

async function endRoundConfirmAndArchive(){
  if(!currentRoomCode) return;
  if(!isAdmin()) { showToast(getLang()==="en" ? "Admin only" : "Tylko admin"); return; }
  if(!matchesCache.length){ showToast(getLang()==="en" ? "No matches" : "Brak meczów"); return; }
  if(!allResultsComplete()){ showToast(getLang()==="en" ? "Enter all results first" : "Najpierw wpisz komplet wyników"); return; }

  const ok = await customConfirmEndRound();
  if(!ok) return;

  await archiveCurrentRound();
}

async function archiveCurrentRound(){
  const code = currentRoomCode;
  const roundNo = currentRoundNo;
  const seasonNo = currentSeasonNo || currentRoom?.currentSeasonNo || 1;
  const roomArchiveCount = Number(currentRoom?.archiveCount || 0);
  const nextArchiveIndex = roomArchiveCount + 1;

  const picksSnap = await boot.getDocs(picksCol(code));
  const picksByUid = {};
  const nickByUid = {};
  picksSnap.forEach(d=>{
    const data = d.data();
    picksByUid[d.id] = data?.picks || {};
    if(data?.nick) nickByUid[d.id] = data.nick;
  });

  const matches = matchesCache.map(m=>({
    id: m.id,
    idx: Number.isInteger(m.idx) ? m.idx : 0,
    home: m.home || "",
    away: m.away || "",
    resultH: m.resultH,
    resultA: m.resultA,
    cancelled: m.cancelled === true
  }));

  const pointsMap = {};
  for(const [uid, picksObj] of Object.entries(picksByUid)){
    let complete = true;
    for(const m of matchesCache){
      const p = picksObj?.[m.id];
      if(!p || !Number.isInteger(p.h) || !Number.isInteger(p.a)){ complete = false; break; }
    }
    if(!complete) continue;

    let sum = 0;
    for(const m of matchesCache){
      const p = picksObj[m.id];
      sum += scoreOneMatch(p.h, p.a, m.resultH, m.resultA) ?? 0;
    }
    pointsMap[uid] = sum;
  }

  const playersByUid = {};
  (lastPlayers||[]).forEach(p=>{ playersByUid[p.uid] = p; });

  const roundRanking = Object.entries(pointsMap).map(([uid, pts])=>{
    let exactCount = 0;
    let outcomeCount = 0;
    const picksObj = picksByUid[uid] || {};
    for(const m of matchesCache){
      const p = picksObj?.[m.id];
      const matchPoints = scoreOneMatch(p?.h, p?.a, m.resultH, m.resultA);
      if(matchPoints === 3) exactCount += 1;
      else if(matchPoints === 1) outcomeCount += 1;
    }
    return {
      uid,
      points: Number(pts||0),
      exactCount,
      outcomeCount,
      nick: String(nickByUid[uid] || playersByUid[uid]?.nick || "—"),
      avatar: String(playersByUid[uid]?.avatar || "")
    };
  }).sort((a,b)=>{
    if(b.points !== a.points) return b.points - a.points;
    return String(a.nick).localeCompare(String(b.nick), "pl");
  });
  const roundTop3 = roundRanking.slice(0,3);

  const leagueSnap = await boot.getDocs(leagueCol(code));
  const leagueMap = {};
  leagueSnap.forEach(d=>{ leagueMap[d.id] = d.data() || {}; });

  const seasonScoreMap = {};
  const seasonRoundsMap = {};
  const allUids = new Set([...Object.keys(leagueMap), ...Object.keys(pointsMap)]);
  allUids.forEach(uid=>{
    const ld = leagueMap[uid] || {};
    const nick = String((playersByUid[uid]?.nick) || ld.nick || nickByUid[uid] || "—");
    const avatar = String((playersByUid[uid]?.avatar) || ld.avatar || "");
    seasonScoreMap[uid] = {
      uid,
      nick,
      avatar,
      points: Number(ld.seasonPoints || 0) + Number(pointsMap[uid] || 0),
      rounds: Number(ld.seasonRoundsPlayed || 0) + (Object.prototype.hasOwnProperty.call(pointsMap, uid) ? 1 : 0)
    };
  });
  const seasonEnd = roundNo >= SEASON_ROUNDS;
  const seasonPlacementCounts = new Map();
  const ensureSeasonPlacement = (uid)=>{
    if(!seasonPlacementCounts.has(uid)) seasonPlacementCounts.set(uid,{firstPlaces:0,secondPlaces:0});
    return seasonPlacementCounts.get(uid);
  };
  const addRoundPlacements = (ptsMap)=>{
    const entries = Object.entries(ptsMap||{})
      .filter(([,pts])=>Number.isFinite(Number(pts)))
      .map(([uid,pts])=>({uid,points:Number(pts)}));
    if(!entries.length) return;
    const best=Math.max(...entries.map(x=>x.points));
    const first=entries.filter(x=>x.points===best);
    first.forEach(x=>{ ensureSeasonPlacement(x.uid).firstPlaces += 1; });
    if(first.length===1){
      const below=entries.filter(x=>x.points<best);
      if(below.length){
        const second=Math.max(...below.map(x=>x.points));
        below.filter(x=>x.points===second).forEach(x=>{ ensureSeasonPlacement(x.uid).secondPlaces += 1; });
      }
    }
  };
  if(seasonEnd){
    try{
      const archivedSeasonRounds = await boot.getDocs(roundsCol(code));
      archivedSeasonRounds.forEach(d=>{
        const rd=d.data()||{};
        if(Number(rd.seasonNo||1)===Number(seasonNo)) addRoundPlacements(rd.pointsByUid||{});
      });
    }catch(err){
      console.warn("Season placement history load failed",err);
    }
    addRoundPlacements(pointsMap);
  }
  const seasonRanking = Object.values(seasonScoreMap).map(row=>{
    const places=seasonPlacementCounts.get(row.uid)||{firstPlaces:0,secondPlaces:0};
    return {...row,firstPlaces:Number(places.firstPlaces||0),secondPlaces:Number(places.secondPlaces||0)};
  }).sort((a,b)=>{
    if(b.points !== a.points) return b.points - a.points;
    if(b.firstPlaces !== a.firstPlaces) return b.firstPlaces - a.firstPlaces;
    if(b.secondPlaces !== a.secondPlaces) return b.secondPlaces - a.secondPlaces;
    return String(a.nick).localeCompare(String(b.nick), "pl");
  });
  let seasonPlace=0;
  seasonRanking.forEach((row,idx)=>{
    if(idx===0) seasonPlace=1;
    else{
      const prev=seasonRanking[idx-1];
      const same=Number(prev.points||0)===Number(row.points||0)
        && Number(prev.firstPlaces||0)===Number(row.firstPlaces||0)
        && Number(prev.secondPlaces||0)===Number(row.secondPlaces||0);
      if(!same) seasonPlace=idx+1;
    }
    row.place=seasonPlace;
  });
  const seasonPodiumPlaces=[1,2,3]
    .map(place=>({place,players:seasonRanking.filter(x=>Number(x.place)===place)}))
    .filter(group=>group.players.length);
  const seasonTop3=seasonPodiumPlaces.flatMap(group=>group.players);

  const b = boot.writeBatch(db);

  const rd = roundDocRef(code, roundNo, seasonNo);
  b.set(rd, {
    roundNo,
    seasonNo,
    seasonRoundNo: roundNo,
    archiveIndex: nextArchiveIndex,
    roomCode: code,
    roomName: currentRoom?.name || "",
    createdAt: boot.serverTimestamp(),
    closedAt: boot.serverTimestamp(),
    closedBy: userUid,
    matchesCount: matches.length,
    matches,
    picksByUid,
    pointsByUid: pointsMap,
    nickByUid
  }, { merge:false });

  const cupByUid = {};
  if(seasonEnd){
    seasonPodiumPlaces.forEach(group=>{
      group.players.forEach(player=>{ cupByUid[player.uid]=group.place; });
    });
  }

  allUids.forEach(uid=>{
    const pts = Number(pointsMap[uid] || 0);
    const p = playersByUid[uid] || {};
    const ld = leagueMap[uid] || {};
    const patch = {
      uid,
      nick: String(p.nick || ld.nick || nickByUid[uid] || "—"),
      avatar: String(p.avatar || ld.avatar || ""),
      playerNo: String(p.playerNo || ld.playerNo || ""),
      updatedAt: boot.serverTimestamp()
    };
    if(pts){
      patch.totalPoints = boot.increment(pts);
      patch.roundsPlayed = boot.increment(1);
      if(!seasonEnd){
        patch.seasonPoints = boot.increment(pts);
        patch.seasonRoundsPlayed = boot.increment(1);
      }
    }
    if(seasonEnd){
      patch.seasonPoints = 0;
      patch.seasonRoundsPlayed = 0;
      if(cupByUid[uid] === 1) patch.cupGold = boot.increment(1);
      else if(cupByUid[uid] === 2) patch.cupSilver = boot.increment(1);
      else if(cupByUid[uid] === 3) patch.cupBronze = boot.increment(1);
    }
    b.set(leagueDocRef(code, uid), patch, { merge:true });
  });

  const roundEventRef = boot.doc(eventsCol(code));
  b.set(roundEventRef, {
    type: "round_winners",
    eventOrder: nextArchiveIndex * 10 + 1,
    seasonNo,
    roundNo,
    archiveIndex: nextArchiveIndex,
    winners: roundTop3,
    createdAt: boot.serverTimestamp()
  }, { merge:false });

  if(seasonEnd){
    const seasonEventRef = boot.doc(eventsCol(code));
    b.set(seasonEventRef, {
      type: "season_podium",
      eventOrder: nextArchiveIndex * 10 + 2,
      seasonNo,
      archiveIndex: nextArchiveIndex,
      roomName: currentRoom?.name || "",
      seasonRounds: SEASON_ROUNDS,
      podium: seasonTop3,
      podiumPlaces: seasonPodiumPlaces,
      createdAt: boot.serverTimestamp()
    }, { merge:false });
  }

  b.update(roomRef(code), {
    currentRoundNo: seasonEnd ? 1 : (roundNo + 1),
    currentSeasonNo: seasonEnd ? (seasonNo + 1) : seasonNo,
    archiveCount: nextArchiveIndex,
    updatedAt: boot.serverTimestamp()
  });

  for(const m of matchesCache){
    b.delete(boot.doc(db, "rooms", code, "matches", m.id));
  }
  picksSnap.forEach(d=>{
    b.delete(boot.doc(db, "rooms", code, "picks", d.id));
  });

  await b.commit();
  setTimeout(()=>{ maybeShowPendingEvents(); }, 400);
  showToast(getLang()==="en" ? `ROUND ${roundNo} ended ✅` : `Zakończono KOLEJKĘ ${roundNo} ✅`);
}


// ===== TEST QUEUE =====
async function addTestQueue(){
  if(!currentRoomCode) return;
  if(!isAdmin()){
    showToast(getLang()==="en" ? "Admin only" : "Tylko admin");
    return;
  }

  const sample = [
    ["Jagiellonia","Piast"],
    ["Lechia","Legia"],
    ["Wisla Plock","Radomiak"],
    ["GKS Katowice","Gornik"],
    ["Arka","Cracovia"],
    ["Lech","Pogon"],
    ["Motor","Rakow"],
    ["Korona","Widzew"],
    ["Slask","Zaglebie"],
    ["Stal Mielec","Puszcza"]
  ];

  const b = boot.writeBatch(db);
  sample.forEach((pair, idx)=>{
    const id = `m_${Date.now()}_${idx}`;
    const ref = boot.doc(db, "rooms", currentRoomCode, "matches", id);
    b.set(ref, {
      idx,
      home: pair[0],
      away: pair[1],
      createdAt: boot.serverTimestamp()
    });
  });
  await b.commit();
  showToast(getLang()==="en" ? "Fixture added (test)" : "Dodano kolejkę (test)");
}

// ===== RANDOM QUEUE (btn_random.png) =====
// Podpinamy pod przycisk "Losowe" (btn_random.png) losowe wybieranie pojedynków
// (wcześniej było to automatyczne wybieranie pojedynków).
function __shuffle(arr){
  for(let i=arr.length-1;i>0;i--){
    const j = Math.floor(Math.random()*(i+1));
    const t = arr[i]; arr[i]=arr[j]; arr[j]=t;
  }
  return arr;
}


async function commitRandomQueueDraft(){
  if(!currentRoomCode) return;
  if(!isAdmin()){
    showToast(getLang()==="en" ? "Admin only" : "Tylko admin");
    return;
  }

  const draft = window.__randomQueueDraft;
  if(!draft || !Array.isArray(draft.matches) || draft.matches.length !== 10){
    showToast(getLang()==="en" ? "No draft matches" : "Brak meczów do zapisania");
    return;
  }

  // If already have matches in active round, don't overwrite
  if(matchesCache && matchesCache.length){
    showToast(getLang()==="en" ? "Matches already exist" : "Mecze już istnieją w tej kolejce");
    return;
  }

  const b = boot.writeBatch(db);
  const now = Date.now();
  for(let i=0;i<draft.matches.length;i++){
    const m = draft.matches[i];
    const id = `m_${now}_${i}`;
    const ref = boot.doc(db, "rooms", currentRoomCode, "matches", id);
    b.set(ref, {
      idx: i,
      home: m.home,
      away: m.away,
      leagueKey: m.leagueKey || "PL",
      createdAt: boot.serverTimestamp()
    });
  }

  // Save typing deadline on room
  b.set(roomRef(currentRoomCode), {
    updatedAt: boot.serverTimestamp(),
    typingDeadlineMs: draft.deadlineMs
  }, { merge:true });

  await b.commit();

  try{ delete window.__randomQueueDraft; }catch{}
  showToast(getLang()==="en" ? "Random queue saved ✅" : "Zapisano losową kolejkę ✅");
  try{ syncActionButtons(); }catch{}
}

async function addRandomQueue(){
  if(!currentRoomCode) return;
  if(!isAdmin()){
    showToast(getLang()==="en" ? "Admin only" : "Tylko admin");
    return;
  }

  // If already have matches in active round, do not add another set
  if(matchesCache && matchesCache.length){
    showToast(getLang()==="en" ? "Matches already exist" : "Mecze już istnieją w tej kolejce");
    return;
  }

  // Pool 20 teams -> 10 random pairs
  const teams = [
    "Jagiellonia","Piast","Lechia","Legia","Wisla Plock","Radomiak","GKS Katowice","Gornik",
    "Arka","Cracovia","Lech","Pogon","Motor","Rakow","Korona","Widzew",
    "Slask","Zaglebie","Stal Mielec","Puszcza"
  ];

  __shuffle(teams);

  const draftMatches = [];
  for(let i=0;i<10;i++){
    const a = teams[i*2];
    const b = teams[i*2+1];
    const homeFirst = Math.random() < 0.5;
    draftMatches.push({
      idx: i,
      home: homeFirst ? a : b,
      away: homeFirst ? b : a,
      leagueKey: "PL"
    });
  }

  // Store draft and show matches first (deadline on save)
  window.__randomQueueDraft = { matches: draftMatches, deadlineMs: null };
  // 7035: najpierw pokaż mecze, deadline dopiero przy zapisie
  openRandomQueuePreview();
  showToast(getLang()==="en" ? "Random matches generated" : "Wylosowano mecze");
}


// ===== LEAGUE (prawdziwa) =====
const leagueState = {
  roomCode: null,
  roomName: null,
  afterRound: 0,
  rows: [],
  finishedRounds: [],
  roundCache: new Map(),
  rankingScope: "SEASON", // SEASON | ALL_TIME
  currentSeasonNo: 1,
  viewMode: "TOTAL", // TOTAL | ROUND
  selectedRound: "ALL" // ALL or roundNo string
};

async function loadLeagueFinishedRounds(code, seasonNo=null){
  leagueState.finishedRounds = [];
  leagueState.roundCache = new Map();
  try{
    let qs = await boot.getDocs(boot.query(roundsCol(code), boot.orderBy("archiveIndex","asc")));
    if(qs.empty){
      qs = await boot.getDocs(boot.query(roundsCol(code), boot.orderBy("roundNo","asc")));
    }
    const list = [];
    qs.forEach(d=>{
      const rd = d.data() || {};
      const rn = Number(rd.seasonRoundNo || rd.roundNo || 0);
      const sn = Number(rd.seasonNo || 1);
      const ai = Number(rd.archiveIndex || 0);
      if(seasonNo !== null && Number(sn) !== Number(seasonNo)) return;
      if(rn>0){
        const entry = { id: d.id, seasonNo: sn, roundNo: rn, archiveIndex: ai };
        list.push(entry);
        leagueState.roundCache.set(d.id, { ...rd, _id: d.id });
      }
    });
    leagueState.finishedRounds = list;
  }catch(e){
    console.warn("loadLeagueFinishedRounds failed", e);
  }
}

// BUILD 3016: dodatkowe kryteria kolejności w tabeli ligi.
// Przy równej liczbie punktów decyduje liczba 1. miejsc w zakończonych kolejkach,
// następnie liczba 2. miejsc. Jeśli również te wartości są równe,
// gracze zajmują to samo miejsce (ranking typu 1, 2, 2, 4).
function computeLeaguePlacementCounts(){
  const counts = new Map();
  const ensure = (uid)=>{
    if(!counts.has(uid)) counts.set(uid, { firstPlaces:0, secondPlaces:0 });
    return counts.get(uid);
  };

  for(const rd of leagueState.roundCache.values()){
    const ptsMap = rd?.pointsByUid || {};
    const entries = Object.entries(ptsMap)
      .filter(([,pts])=> Number.isFinite(Number(pts)))
      .map(([uid,pts])=>({ uid, points:Number(pts) }));
    if(!entries.length) continue;

    const bestPoints = Math.max(...entries.map(x=>x.points));
    const first = entries.filter(x=>x.points===bestPoints);
    first.forEach(x=>{ ensure(x.uid).firstPlaces += 1; });

    // W rankingu konkurencyjnym przy remisie na 1. miejscu nie ma 2. miejsca.
    // Drugie miejsca liczymy więc tylko wtedy, gdy zwycięzca kolejki był jeden.
    if(first.length===1){
      const belowFirst = entries.filter(x=>x.points<bestPoints);
      if(belowFirst.length){
        const secondPoints = Math.max(...belowFirst.map(x=>x.points));
        belowFirst
          .filter(x=>x.points===secondPoints)
          .forEach(x=>{ ensure(x.uid).secondPlaces += 1; });
      }
    }
  }

  return counts;
}

function updateLeagueHintForMode(){
  const hint = el("leagueHint");
  if(!hint) return;
  if(leagueState.viewMode === "ROUND" && leagueState.selectedRound !== "ALL"){
    const rd = leagueState.roundCache.get(leagueState.selectedRound) || {};
    const rn = Number(rd.seasonRoundNo || rd.roundNo || 0);
    const sn = Number(rd.seasonNo || 1);
    hint.textContent = (getLang()==="en")
      ? `Round preview: choose a player to open picks preview for round ${rn} (Season ${sn}).`
      : `Podgląd kolejki: kliknij gracza, aby zobaczyć podgląd typów dla kolejki ${rn} (Sezon ${sn}).`;
  }else{
    hint.textContent = (getLang()==="en")
      ? "Click a player to see stats (rounds + picks preview)."
      : "Kliknij gracza, aby zobaczyć statystyki (kolejki + podgląd typów).";
  }
}

function buildLeagueRoundDropdown(){
  const sel = el("leagueAfterRound");
  if(!sel) return;
  sel.innerHTML = "";

  const optAll = document.createElement("option");
  optAll.value = "ALL";
  optAll.textContent = (getLang()==="en")
    ? `Total (after ${leagueState.afterRound})`
    : `Suma (po ${leagueState.afterRound})`;
  sel.appendChild(optAll);

  for(const rd of leagueState.finishedRounds){
    const o = document.createElement("option");
    o.value = String(rd.id);
    o.textContent = (getLang()==="en") ? `Round ${rd.roundNo} • Season ${rd.seasonNo}` : `Kolejka ${rd.roundNo} • Sezon ${rd.seasonNo}`;
    sel.appendChild(o);
  }

  leagueState.selectedRound = "ALL";
  leagueState.viewMode = "TOTAL";
  sel.value = "ALL";

  sel.onchange = async ()=>{
    const v = String(sel.value || "ALL");
    leagueState.selectedRound = v;
    if(v === "ALL"){
      leagueState.viewMode = "TOTAL";
      renderLeagueTable();
      updateLeagueHintForMode();
      return;
    }
    if(!leagueState.roundCache.get(v)){
      leagueState.viewMode = "TOTAL";
      leagueState.selectedRound = "ALL";
      sel.value = "ALL";
      renderLeagueTable();
      updateLeagueHintForMode();
      return;
    }
    leagueState.viewMode = "ROUND";
    await setLeagueTableForRound(v);
    updateLeagueHintForMode();
  };
}

async function setLeagueTableForRound(roundKey){
  if(!leagueState.roomCode) return;
  let rd = leagueState.roundCache.get(roundKey);
  if(!rd){
    try{
      const snap = await boot.getDoc(boot.doc(db, "rooms", leagueState.roomCode, "rounds", String(roundKey)));
      if(snap.exists()){
        rd = { ...snap.data(), _id: snap.id };
        leagueState.roundCache.set(roundKey, rd);
      }
    }catch(e){
      console.warn("setLeagueTableForRound getDoc failed", e);
    }
  }
  const ptsMap = rd?.pointsByUid || {};
  const nickMap = rd?.nickByUid || {};

  const baseUids = new Set();
  (leagueState.rows||[]).forEach(r=> baseUids.add(r.uid));
  Object.keys(ptsMap||{}).forEach(uid=> baseUids.add(uid));

  const display = [];
  baseUids.forEach(uid=>{
    const pts = ptsMap?.[uid];
    const played = (pts !== undefined && pts !== null);
    const base = (leagueState.rows||[]).find(x=> x.uid===uid);
    display.push({
      uid,
      nick: String(nickMap?.[uid] || base?.nick || "—"),
      playerNo: String(base?.playerNo || ""),
      rounds: played ? 1 : 0,
      points: played ? Number(pts) : 0,
      _played: played,
      _roundKey: roundKey
    });
  });

  display.sort((a,b)=>{
    if(b.points!==a.points) return b.points-a.points;
    return String(a.nick).localeCompare(String(b.nick), "pl");
  });

  leagueState._displayRows = display;
  renderLeagueTable();
}

async function openLeagueTable(roomCode, opts={}) {
  const { silent=false, allTime=false } = opts;
  roomCode = (roomCode||"").trim().toUpperCase();
  if(roomCode.length !== 6){
    showToast(getLang()==="en" ? "No room" : "Brak pokoju");
    return;
  }

  try{
    const snap = await boot.getDoc(roomRef(roomCode));
    if(!snap.exists()){
      showToast(getLang()==="en" ? "Room not found" : "Pokój nie istnieje");
      return;
    }
    const room = snap.data();
    const currentSeasonNo = Number(room?.currentSeasonNo || 1);
    leagueState.roomCode = roomCode;
    leagueState.roomName = room?.name || "—";
    leagueState.currentSeasonNo = currentSeasonNo;
    leagueState.rankingScope = allTime ? "ALL_TIME" : "SEASON";

    const leagueWrap = document.querySelector("#league .leagueWrap");
    if(leagueWrap) leagueWrap.classList.toggle("allTimeMode", allTime);

    el("leagueRoomName").textContent = leagueState.roomName;
    const leagueHeader = el("t_league");
    if(leagueHeader){
      leagueHeader.textContent = allTime
        ? ((getLang()==="en") ? "All‑time ranking" : "Ranking wszechczasów")
        : ((getLang()==="en") ? "League table" : "Tabela ligi");
    }

    await loadLeagueFinishedRounds(roomCode, allTime ? null : currentSeasonNo);
    leagueState.afterRound = allTime
      ? Number(room?.archiveCount || 0)
      : leagueState.finishedRounds.length;
    if(allTime){
      leagueState.selectedRound = "ALL";
      leagueState.viewMode = "TOTAL";
      const roundSelect = el("leagueAfterRound");
      if(roundSelect) roundSelect.innerHTML = "";
    }else{
      buildLeagueRoundDropdown();
    }
    updateLeagueHintForMode();

    // BUILD 3099: numer gracza jest głównym kluczem rankingu.
    // Stare dokumenty różnych UID tego samego gracza są scalane według playerNo.
    const currentPlayers = [];
    try{
      const pqs = await boot.getDocs(playersCol(roomCode));
      pqs.forEach(pd=>{
        const d = pd.data() || {};
        currentPlayers.push({...d, uid:d.uid || pd.id});
      });
    }catch(e){
      // Ranking może zostać zbudowany również ze starszych dokumentów ligi.
    }
    const playerLookup = buildPlayerNumberLookup(currentPlayers.length ? currentPlayers : lastPlayers);

    const placementCounts = computeLeaguePlacementCounts();
    // Tabela ligi pokazuje wyłącznie aktualny sezon.
    // Ranking wszechczasów korzysta z sumy ze wszystkich sezonów.
    const qs = await boot.getDocs(leagueCol(roomCode));
    const grouped = new Map();
    const repairs = [];

    qs.forEach(d=>{
      const x = d.data() || {};
      const uid = String(x.uid || d.id || "");
      const playerNo = inferPlayerNoForRankingRecord(x, uid, playerLookup);
      if(!playerNo) return;
      const key = `PN:${playerNo}`;
      if(!grouped.has(key)){
        grouped.set(key, {
          playerNo,
          memberUids:[],
          nickCandidates:[],
          avatarCandidates:[],
          rounds:0,
          points:0,
          firstPlaces:0,
          secondPlaces:0,
          cupGold:0,
          cupSilver:0,
          cupBronze:0
        });
      }
      const row = grouped.get(key);
      if(uid && !row.memberUids.includes(uid)) row.memberUids.push(uid);
      if(isUsefulPlayerNick(x.nick)) row.nickCandidates.push(String(x.nick));
      if(String(x.avatar || "").trim()) row.avatarCandidates.push(String(x.avatar));

      const rounds = allTime
        ? Number(x.roundsPlayed || 0)
        : Number(x.seasonRoundsPlayed || 0);
      const points = allTime
        ? Number(x.totalPoints || 0)
        : Number(x.seasonPoints || 0);
      if(Number.isFinite(rounds)) row.rounds += rounds;
      if(Number.isFinite(points)) row.points += points;

      const placement = placementCounts.get(uid) || {firstPlaces:0, secondPlaces:0};
      row.firstPlaces += Number(placement.firstPlaces || 0);
      row.secondPlaces += Number(placement.secondPlaces || 0);
      row.cupGold += Number(x.cupGold || 0);
      row.cupSilver += Number(x.cupSilver || 0);
      row.cupBronze += Number(x.cupBronze || 0);

      if(playerNo && !normalizePlayerNoValue(x.playerNo)) repairs.push({ref:d.ref, playerNo});
    });

    const arr = [...grouped.values()].map(group=>{
      const currentPlayer = playerLookup.playerByNo.get(group.playerNo);
      const nick = [currentPlayer?.nick, ...group.nickCandidates].find(isUsefulPlayerNick)
        || (getLang()==="en" ? "Player" : "Gracz");
      const avatar = String(currentPlayer?.avatar || group.avatarCandidates[0] || "");
      const canonicalUid = String(currentPlayer?.uid || group.memberUids[0] || group.playerNo);
      return {
        uid:canonicalUid,
        memberUids:group.memberUids,
        nick:String(nick),
        playerNo:group.playerNo,
        rounds:group.rounds,
        points:group.points,
        firstPlaces:group.firstPlaces,
        secondPlaces:group.secondPlaces,
        cupGold:group.cupGold,
        cupSilver:group.cupSilver,
        cupBronze:group.cupBronze,
        avatar
      };
    });

    // Admin zapisuje brakujący numer w historycznym dokumencie ligi.
    // Dla Semusiu przywracany jest numer N279809, bez usuwania żadnego sezonu.
    if(repairs.length && isAdmin()){
      try{
        const batch = boot.writeBatch(db);
        repairs.forEach(item=>batch.set(item.ref, {
          playerNo:item.playerNo,
          updatedAt:boot.serverTimestamp()
        }, {merge:true}));
        await batch.commit();
      }catch(err){
        console.warn("Historical league playerNo repair failed", err);
      }
    }

    leagueState.rows = arr;
    // start as TOTAL
    leagueState.viewMode = "TOTAL";
    leagueState.selectedRound = "ALL";
    leagueState._displayRows = null;
    renderLeagueTable();
    showScreen("league");
    if(!silent) showToast(getLang()==="en" ? "League table" : "Tabela ligi");
  }catch(e){
    console.error(e);
    showToast(getLang()==="en" ? "Cannot open league table" : "Nie udało się otworzyć tabeli");
  }
}

// Osobny ranking sumujący punkty ze wszystkich sezonów.
async function openAllTimeRanking(roomCode){
  await openLeagueTable(roomCode, {silent:true, allTime:true});
  showToast(getLang()==="en" ? "All‑time ranking" : "Ranking wszechczasów");
}

function renderLeagueTable(){
  const body = el("leagueBody");
  if(!body) return;
  body.innerHTML = "";

  const isRoundView = leagueState.viewMode === "ROUND" && leagueState.selectedRound !== "ALL" && Array.isArray(leagueState._displayRows);
  const source = isRoundView ? leagueState._displayRows : leagueState.rows;

  const rows = [...(source||[])];
  rows.sort((a,b)=>{
    if(b.points !== a.points) return b.points - a.points;
    if(!isRoundView){
      if(Number(b.firstPlaces||0) !== Number(a.firstPlaces||0)) return Number(b.firstPlaces||0) - Number(a.firstPlaces||0);
      if(Number(b.secondPlaces||0) !== Number(a.secondPlaces||0)) return Number(b.secondPlaces||0) - Number(a.secondPlaces||0);
    }
    return String(a.nick).localeCompare(String(b.nick), "pl");
  });

  if(!rows.length){
    const tr = document.createElement("tr");
    tr.innerHTML = `<td colspan="4" style="color:rgba(255,255,255,.75)">${getLang()==="en" ? "No data…" : "Brak danych…"}</td>`;
    body.appendChild(tr);
    return;
  }

  const sameRankingResult = (a,b)=>{
    if(!a || !b) return false;
    if(Number(a.points||0) !== Number(b.points||0)) return false;
    if(isRoundView) return true;
    return Number(a.firstPlaces||0) === Number(b.firstPlaces||0)
      && Number(a.secondPlaces||0) === Number(b.secondPlaces||0);
  };

  let currentPlace = 0;
  rows.forEach((r, idx)=>{
    if(idx===0) currentPlace = 1;
    else if(!sameRankingResult(rows[idx-1], r)) currentPlace = idx + 1;

    const cupSrc = (currentPlace===1) ? "ui/medale/puchar_1.png" : (currentPlace===2) ? "ui/medale/puchar_2.png" : (currentPlace===3) ? "ui/medale/puchar_3.png" : "";
    const cupHtml = cupSrc ? `<img alt="cup" src="${cupSrc}" style="width:22px;height:22px;vertical-align:middle;margin-right:6px"/>` : "";
    const pn = (isAdmin() && r.playerNo) ? ` <span style="opacity:.75;font-weight:800">[${escapeHtml(String(r.playerNo))}]</span>` : "";
    const tr = document.createElement("tr");
    tr.className = "linkRow";
    tr.innerHTML = `
      <td>${currentPlace}</td>
      <td>${cupHtml}${escapeHtml(r.nick)}${pn}${(r.uid===userUid) ? (getLang()==="en" ? " (YOU)" : " (TY)") : ""}</td>
      <td>${r.rounds}</td>
      <td>${r.points}</td>
    `;
    if(isRoundView){
      tr.onclick = ()=> openArchivedPicksPreview(leagueState.roomCode, String(r._roundKey || leagueState.selectedRound), r.uid, r.nick);
    }else{
      tr.onclick = ()=> openPlayerStatsFromLeague(r.uid, r.nick, r.memberUids || [r.uid]);
    }
    body.appendChild(tr);
  });
}

// ===== STATYSTYKI GRACZA (MODAL) =====
async function openPlayerStatsFromLeague(uid, nick, memberUids=[]){
  if(!leagueState.roomCode) return;

  const code = leagueState.roomCode;
  const targetUids = new Set([uid, ...(memberUids || [])].filter(Boolean).map(String));

  let qs = await boot.getDocs(boot.query(roundsCol(code), boot.orderBy("archiveIndex","desc")));
  if(qs.empty){
    qs = await boot.getDocs(boot.query(roundsCol(code), boot.orderBy("roundNo","desc")));
  }
  const leagueSelf = (leagueState.rows||[]).find(x=>
    x.uid===uid || (x.memberUids || []).some(memberUid=>targetUids.has(String(memberUid)))
  ) || {};

  const wrap = document.createElement("div");
  wrap.style.display="flex";
  wrap.style.flexDirection="column";
  // ciaśniej, aby weszło więcej kolejek bez scrolla
  wrap.style.gap="4px";

  const head = document.createElement("div");
  head.className="row";
  head.style.flexWrap="wrap";
  head.appendChild(chip(`${t("room")}: ${leagueState.roomName}`));
  head.appendChild(chip((getLang()==="en") ? `Player: ${nick}` : `Gracz: ${nick}`));
  wrap.appendChild(head);

  if(qs.empty){
    const info = document.createElement("div");
    info.className="sub";
    info.textContent = (getLang()==="en")
      ? "No finished rounds in history."
      : "Brak zakończonych kolejek w historii.";
    wrap.appendChild(info);
    modalOpen((getLang()==="en") ? "Player stats" : "Statystyki gracza", wrap);
    return;
  }

  // === Medale za kolejki (TOP3 w zakończonych kolejkach) ===
  const medalCounts = {1:0,2:0,3:0};
  const medalRounds = {1:[],2:[],3:[]};

  const roundDocs = [];
  qs.forEach(d=> roundDocs.push({ _id: d.id, ...(d.data()||{}) }));

  for(const rd of roundDocs){
    const rn = rd?.seasonRoundNo ?? rd?.roundNo ?? 0;
    const ptsMap = rd?.pointsByUid || {};
    const nickMap = rd?.nickByUid || {};
    const entries = Object.entries(ptsMap)
      .filter(([,v])=> Number.isFinite(v))
      .map(([k,v])=>({uid:k, pts:Number(v), nick: String(nickMap[k]||"") }));
    if(entries.length<1) continue;
    entries.sort((a,b)=>{
      if(b.pts!==a.pts) return b.pts-a.pts;
      return String(a.nick||a.uid).localeCompare(String(b.nick||b.uid), "pl");
    });
    const pos = entries.findIndex(x=> targetUids.has(String(x.uid)));
    if(pos>=0 && pos<3){
      const m = pos+1;
      medalCounts[m] += 1;
      medalRounds[m].push(rd._id || `${rd.seasonNo||1}_${rn}`);
    }
  }

  const awards = document.createElement("div");
  awards.className = "row statsAwardsRow";
  awards.style.flexWrap = "wrap";
  awards.style.gap = "6px";

  const mkAward = (src, label)=>{
    const d = document.createElement("div");
    d.className = "chip statsChip";
    d.style.display = "inline-flex";
    d.style.alignItems = "center";
    d.style.gap = "6px";
    const img = document.createElement("img");
    img.src = src;
    img.alt = "award";
    img.style.width = "22px";
    img.style.height = "22px";
    d.appendChild(img);
    const sp = document.createElement("span");
    sp.textContent = label;
    d.appendChild(sp);
    return d;
  };

  if(leagueSelf.cupGold) awards.appendChild(mkAward("ui/medale/puchar_1.png", `x${leagueSelf.cupGold}`));
  if(leagueSelf.cupSilver) awards.appendChild(mkAward("ui/medale/puchar_2.png", `x${leagueSelf.cupSilver}`));
  if(leagueSelf.cupBronze) awards.appendChild(mkAward("ui/medale/puchar_3.png", `x${leagueSelf.cupBronze}`));

  if(medalCounts[1]||medalCounts[2]||medalCounts[3]){
    if(medalCounts[1]) awards.appendChild(mkAward("ui/medale/medal_1.png", `x${medalCounts[1]}`));
    if(medalCounts[2]) awards.appendChild(mkAward("ui/medale/medal_2.png", `x${medalCounts[2]}`));
    if(medalCounts[3]) awards.appendChild(mkAward("ui/medale/medal_3.png", `x${medalCounts[3]}`));
  }

  if(awards.childNodes.length){
    wrap.appendChild(awards);
  }

  roundDocs.forEach(rd=>{
    const rn = rd.seasonRoundNo ?? rd.roundNo ?? 0;
    const roundPointsEntries = [...targetUids]
      .filter(targetUid=>rd?.pointsByUid?.[targetUid] !== undefined && rd?.pointsByUid?.[targetUid] !== null)
      .map(targetUid=>({uid:targetUid, points:Number(rd.pointsByUid[targetUid] || 0)}));
    const played = roundPointsEntries.length > 0;
    const pts = played ? roundPointsEntries.reduce((sum,item)=>sum + item.points, 0) : undefined;
    const previewUid = played ? roundPointsEntries[0].uid : uid;

    // Medal for this round (if any)
    let medalSrc = "";
    const rdKey = rd._id || `${rd.seasonNo||1}_${rn}`;
    if(medalRounds[1].includes(rdKey)) medalSrc = "ui/medale/medal_1.png";
    else if(medalRounds[2].includes(rdKey)) medalSrc = "ui/medale/medal_2.png";
    else if(medalRounds[3].includes(rdKey)) medalSrc = "ui/medale/medal_3.png";

    const row = document.createElement("div");
    row.className="matchCard statsRoundCard";
    row.style.justifyContent="space-between";

    const left = document.createElement("div");
    left.style.display="flex";
    left.style.flexDirection="column";
    left.style.gap="0px";
    // W Statystykach gracza nie pokazujemy linii statusu (Zagrana / Brak typów / niepełne),
    // aby wiersze były niższe i mieściło się więcej kolejek.
    const sn = rd?.seasonNo || 1;
    left.innerHTML = `<div style="font-weight:1000">${medalSrc ? `<img alt="medal" src="${medalSrc}" style="width:18px;height:18px;vertical-align:middle;margin-right:6px"/>` : ""}${t("round")} ${rn} • ${(getLang()==="en") ? `Season ${sn}` : `Sezon ${sn}`}</div>`;

    const right = document.createElement("div");
    right.className="row statsRightRow";

    const ptsChip = document.createElement("div");
    ptsChip.className="chip statsChip statsPointsChip";
    const ptsVal = played ? pts : "—";
    ptsChip.innerHTML = (getLang()==="en")
      ? `<span class="statsPtsLabel">Pts</span><span class="statsPtsVal">${ptsVal}</span>`
      : `<span class="statsPtsLabel">Pkt</span><span class="statsPtsVal">${ptsVal}</span>`;

    const btn = document.createElement("button");
    btn.className="btn btnSmall";
    btn.textContent = (getLang()==="en") ? "Preview" : "Podgląd";
    btn.disabled = !played;
    btn.onclick = async ()=>{
      await openArchivedPicksPreview(code, rd._id || rn, previewUid, nick);
    };

    right.appendChild(ptsChip);
    right.appendChild(btn);

    row.appendChild(left);
    row.appendChild(right);
    wrap.appendChild(row);
  });

  modalOpen((getLang()==="en") ? "Player stats" : "Statystyki gracza", wrap);
}

async function openArchivedPicksPreview(code, roundKey, uid, nick){
  let rd = null;
  let data = null;
  if(String(roundKey||"").startsWith("season_")){
    rd = await boot.getDoc(boot.doc(db, "rooms", code, "rounds", String(roundKey)));
  }else{
    rd = await boot.getDoc(roundDocRef(code, roundKey));
  }
  if(!rd.exists()){ showToast(getLang()==="en" ? "Round archive missing" : "Brak archiwum tej kolejki"); return; }
  data = rd.data();

  const matches = data.matches || [];
  const picksByUid = data.picksByUid || {};
  const picksObj = picksByUid[uid] || null;

  const wrap = document.createElement("div");
  wrap.style.display="flex";
  wrap.style.flexDirection="column";
  wrap.style.gap="6px";

  const top = document.createElement("div");
  top.className="row";
  top.style.flexWrap="wrap";
  top.appendChild(chip((getLang()==="en") ? `Player: ${nick}` : `Gracz: ${nick}`));
  const labelRound = Number(data?.seasonRoundNo || data?.roundNo || 0);
  const labelSeason = Number(data?.seasonNo || 1);
  top.appendChild(chip(`${t("round")} ${labelRound} • ${(getLang()==="en") ? `Season ${labelSeason}` : `Sezon ${labelSeason}`}`));
  const pts = data?.pointsByUid?.[uid];
  top.appendChild(chip((getLang()==="en") ? `POINTS: ${pts ?? "—"}` : `PUNKTY: ${pts ?? "—"}`));
  wrap.appendChild(top);

  if(!picksObj){
    const info = document.createElement("div");
    info.className="sub";
    info.textContent = (getLang()==="en")
      ? "No saved picks in this round."
      : "Brak zapisanych typów w tej kolejce.";
    wrap.appendChild(info);
    modalOpen((getLang()==="en") ? "Archive preview" : "Podgląd (archiwum)", wrap);
    return;
  }

  for(const m of matches){
    const row = document.createElement("div");
    row.className="matchCard";

    const leftTeam = document.createElement("div");
    leftTeam.className="team";
    leftTeam.appendChild(createLogoImg(m.home));
    const ln = document.createElement("div");
    ln.className="teamName";
    ln.textContent = m.home;
    leftTeam.appendChild(ln);

    const score = document.createElement("div");
    score.className="scoreBox";

    const p = picksObj[m.id];
    const pickPill = document.createElement("div");
    pickPill.className="resultPill";
    pickPill.textContent = p
      ? ((getLang()==="en") ? `Pick: ${p.h}:${p.a}` : `Typ: ${p.h}:${p.a}`)
      : ((getLang()==="en") ? "Pick: —" : "Typ: —");
    score.appendChild(pickPill);

    const resOk = Number.isInteger(m.resultH) && Number.isInteger(m.resultA) && p;
    const dot = document.createElement("span");
    dot.className = "dot " + (resOk ? dotClassFor(p.h,p.a,m.resultH,m.resultA) : "gray");

    const isCancelled = (m.cancelled === true) || (m.canceled === true) || (m.odwolany === true) || (String(m.status||'').toUpperCase() === 'CANCELLED');

    const resPill = document.createElement("div");
    resPill.className="resultPill";
    // Jeśli mecz był odwołany, nie pokazuj "Wynik: null:null" tylko "Odwołany".
    // Archiwum zamkniętej kolejki: brak obu wyników oznacza mecz oznaczony jako odwołany.
    // Dodatkowo od v3058 zapisujemy flagę cancelled w archiwum kolejki.
    const archivedCancelled = isCancelled || ((m.resultH==null) && (m.resultA==null));
    if(archivedCancelled){
      resPill.textContent = (getLang()==="en") ? 'Cancelled' : 'Odwołany';
    }else if((m.resultH==null) || (m.resultA==null)){
      resPill.textContent = (getLang()==="en") ? 'Result: —' : 'Wynik: —';
    }else{
      resPill.textContent = (getLang()==="en") ? `Result: ${m.resultH}:${m.resultA}` : `Wynik: ${m.resultH}:${m.resultA}`;
    }

    const ptsOne = resOk ? scoreOneMatch(p.h,p.a,m.resultH,m.resultA) : null;
    const ptsPill = document.createElement("div");
    ptsPill.className="resultPill";
    ptsPill.textContent = (ptsOne===null)
      ? ((getLang()==="en") ? "pts: —" : "pkt: —")
      : ((getLang()==="en") ? `pts: ${ptsOne}` : `pkt: ${ptsOne}`);

    score.appendChild(dot);
    score.appendChild(resPill);
    score.appendChild(ptsPill);

    const rightTeam = document.createElement("div");
    rightTeam.className="team";
    rightTeam.style.justifyContent="flex-end";
    const rn = document.createElement("div");
    rn.className="teamName";
    rn.style.textAlign="right";
    rn.textContent = m.away;
    rightTeam.appendChild(rn);
    rightTeam.appendChild(createLogoImg(m.away));

    row.appendChild(leftTeam);
    row.appendChild(score);
    row.appendChild(rightTeam);
    wrap.appendChild(row);
  }

  modalOpen((getLang()==="en") ? "Archive preview" : "Podgląd (archiwum)", wrap);
}

function chip(text){
  const d = document.createElement("div");
  d.className="chip";
  d.textContent = text;
  return d;
}

function escapeHtml(s){
  return String(s||"")
    .replaceAll("&","&amp;")
    .replaceAll("<","&lt;")
    .replaceAll(">","&gt;")
    .replaceAll('"',"&quot;")
    .replaceAll("'","&#039;");
}



// BUILD 3099: na telefonie poziomo panel środkowy i prawy kończą się
// dokładnie na wysokości dolnej krawędzi lewego panelu.
function syncRoomColumnsToLeftHeight(){
  const layout = document.getElementById('roomLayout');
  const left = layout?.querySelector(':scope > .leftBar');
  if(!layout || !left) return;

  const landscapePhone = window.matchMedia?.('(max-width: 980px) and (orientation: landscape)').matches ||
    window.matchMedia?.('(orientation: landscape) and (hover: none) and (pointer: coarse)').matches;

  if(!landscapePhone){
    layout.style.removeProperty('--room-left-column-height');
    return;
  }

  requestAnimationFrame(()=>{
    const height = Math.ceil(left.getBoundingClientRect().height);
    if(height > 0) layout.style.setProperty('--room-left-column-height', `${height}px`);
  });
}

let _roomLeftHeightObserver = null;
function initRoomColumnHeightSync(){
  const left = document.querySelector('#roomLayout > .leftBar');
  if(!left) return;
  try{ _roomLeftHeightObserver?.disconnect(); }catch(e){}
  if('ResizeObserver' in window){
    _roomLeftHeightObserver = new ResizeObserver(()=>syncRoomColumnsToLeftHeight());
    _roomLeftHeightObserver.observe(left);
  }
  syncRoomColumnsToLeftHeight();
  setTimeout(syncRoomColumnsToLeftHeight, 120);
  setTimeout(syncRoomColumnsToLeftHeight, 500);
}


// ===== ORIENTATION (phones: landscape-first) =====
function updateLandscapeLock(){
  const overlay = el("rotateOverlay");
  if(overlay) overlay.style.display = "none";
  document.body.classList.remove("lockedPortrait", "forceLandscapeUI");
}
try{ screen.orientation?.unlock?.(); }catch(e){}

window.addEventListener("resize", ()=>{ try{ updateLandscapeLock(); syncRoomColumnsToLeftHeight(); }catch(e){} }, {passive:true});
window.addEventListener("orientationchange", ()=>{ setTimeout(()=>{ try{ updateLandscapeLock(); syncRoomColumnsToLeftHeight(); }catch(e){} }, 60); });
document.addEventListener('visibilitychange', ()=>{ if(!document.hidden){ try{ updateLandscapeLock(); }catch(e){} } });

// ===== START =====
(async()=>{
  try{
    setBg(BG_HOME);
    setFooter(`Mariusz Gębka • EVENTY v1021`);
    setSplash(`BUILD ${BUILD}\nŁadowanie Firebase…`);

    await initFirebase();
    bindUI();
    initRoomColumnHeightSync();
    initActiveEventModule().catch(error => console.warn("Event module init failed:", error));
    ensurePlayersPanelFillFix();

    if(getNick()) refreshNickLabels();

    // zastosuj język od razu
    applyLangToUI();

    if(EVENT_EMBEDDED_MODE){
      await waitForEmbeddedEventsContext();
      const roomCode = (/^[A-Z0-9]{6}$/.test(EVENT_EMBEDDED_ROOM) ? EVENT_EMBEDDED_ROOM : String(getSavedRoom() || '').trim().toUpperCase());
      const playerNo = String(getPlayerNo() || (getProfile()||{}).playerNo || '').trim().toUpperCase();
      if(!playerNo){
        const msg = getLang()==='en' ? 'No logged-in player.' : 'Brak zalogowanego gracza.';
        if(!reportEmbeddedEventsError(msg)) showToast(msg);
        return;
      }
      if(!/^[A-Z0-9]{6}$/.test(roomCode)){
        const msg = getLang()==='en' ? 'No active room.' : 'Brak aktywnego pokoju.';
        if(!reportEmbeddedEventsError(msg)) showToast(msg);
        return;
      }
      localStorage.setItem(KEY_ACTIVE_ROOM, roomCode);
      await openRoom(roomCode, {force:true, silent:true});
      await openWorldCupEvent();
      document.documentElement.classList.remove('eventEmbeddedBoot');
      
      try{ window.parent.postMessage({type:'TYPER_SPECIAL_EVENTS_READY'}, window.location.origin); }catch(e){}
      return;
    }

    // Uruchomienie samodzielne nadal zachowuje dotychczasowe logowanie.
    let okLogin = false;
    while(!okLogin){
      const entryMode = await chooseLoginEntryMode();
      if(entryMode === "newProfile"){
        const created = await createNewProfileFromStartup();
        if(!created) continue;
      }
      okLogin = await ensurePinLogin(true);
    }

    showScreen("home");
    openJoinRoomModal();
  }catch(e){
    console.error(e);
    setSplash("BŁĄD:\n" + (e?.message || String(e)));
    throw e;
  }
})();

// Backward-compat helper (some cached HTML may call closeModal)
window.closeModal = function(){
  try{ document.querySelectorAll('.modal.active').forEach(m=>m.classList.remove('active')); }catch(e){}
};
