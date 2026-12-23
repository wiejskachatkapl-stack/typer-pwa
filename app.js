'use strict';
const $=s=>document.querySelector(s), $$=s=>Array.from(document.querySelectorAll(s));
const paths={home:'<path d="m3 10 9-7 9 7v11h-7v-7h-4v7H3z"/>',camera:'<rect x="3" y="6" width="18" height="15" rx="3"/><path d="m7 6 2-3h6l2 3"/><circle cx="12" cy="13.5" r="3.5"/>',leaf:'<path d="M20 3C10 3 4 8 4 15a5 5 0 0 0 5 5C16 20 21 13 20 3ZM3 21l11-11"/>',sprout:'<path d="M12 21v-9M12 12C9 5 4 5 2 6c1 6 4 7 10 6Zm0 1c1-8 7-10 10-10 0 6-4 10-10 10Z"/>',calendar:'<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M16 3v4M8 3v4M3 10h18M8 15h2m4 0h2"/>',history:'<path d="M3 11a9 9 0 1 1 3 7M3 4v7h7M12 7v5l3 2"/>',settings:'<path d="m10 3-1 3-3 1-3 3 2 2-1 4 3 3 3-1 2 3 4-1 1-3 3-1 1-4-3-2 1-3-4-3-2 1z"/><circle cx="12" cy="12" r="3"/>',image:'<rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="m3 17 6-6 4 4 3-3 5 5"/>',health:'<path d="M12 21S3 16 3 9a5 5 0 0 1 9-3 5 5 0 0 1 9 3c0 7-9 12-9 12Z"/><path d="M6 12h3l2-3 2 6 2-3h3"/>',scan:'<path d="M9 3H3v6m12-6h6v6M3 15v6h6m12-6v6h-6"/><path d="M15 7c-5 0-8 3-8 6a3 3 0 0 0 3 3c4 0 7-4 7-9h-2ZM7 17l6-6"/>',info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-8h.01"/>',alert:'<path d="M12 3 2 20h20L12 3Zm0 6v5m0 3h.01"/>',plus:'<path d="M12 5v14M5 12h14"/>',close:'<path d="m6 6 12 12M18 6 6 18"/>',drop:'<path d="M12 3C8 8 5 12 5 15a7 7 0 0 0 14 0c0-3-3-7-7-12Z"/>',sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10 2 2m0-14-2 2M7 17l-2 2"/>',temperature:'<path d="M10 14V5a2 2 0 0 1 4 0v9a5 5 0 1 1-4 0ZM12 10v7"/>',check:'<path d="m5 12 4 4 10-10"/>',trash:'<path d="M3 6h18M9 6V3h6v3m4 0-1 15H6L5 6m5 4v7m4-7v7"/>',download:'<path d="M12 3v12m-5-5 5 5 5-5M4 17v4h16v-4"/>',upload:'<path d="M12 16V4m-5 5 5-5 5 5M4 17v4h16v-4"/>',edit:'<path d="M5 19h4L20 8l-4-4L5 15v4Zm9-13 4 4"/>',book:'<path d="M12 7C8 3 4 3 3 5v15c3-2 6-2 9 0 3-2 6-2 9 0V5c-1-2-5-2-9 2Zm0 0v13"/>',wifi:'<path d="M3 8a14 14 0 0 1 18 0M6 12a9 9 0 0 1 12 0m-9 4a4 4 0 0 1 6 0m-3 4h.01"/>',arrow:'<path d="m9 18 6-6-6-6"/>'};
function icon(n){return '<svg viewBox="0 0 24 24" aria-hidden="true">'+(paths[n]||paths.leaf)+'</svg>'}
function hydrate(){ $$('[data-icon]').forEach(x=>x.innerHTML=icon(x.dataset.icon));}
function esc(s){return String(s??'').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));}
function pic(s){return /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/i.test(s||'')?s:''}
function read(k,d){try{return JSON.parse(localStorage.getItem('roslinja:'+k))??d}catch{return d}}
function write(k,v){try{localStorage.setItem('roslinja:'+k,JSON.stringify(v));return true}catch{toast('Nie udało się zapisać danych. Sprawdź wolne miejsce w pamięci.');return false}}
function uid(){return globalThis.crypto?.randomUUID?.()||Date.now().toString(36)+Math.random().toString(36).slice(2)}
const localDay=d=>new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,10);
function addDays(date,days){const d=new Date(date+'T12:00:00');d.setDate(d.getDate()+days);return localDay(d)}
function niceDate(s){if(!s)return 'Nie ustawiono';return new Date(s.length===10?s+'T12:00:00':s).toLocaleDateString('pl-PL',{day:'numeric',month:'long',year:'numeric'})}
const state={page:'scan',mode:'plant',photos:[],result:null,busy:false,stage:'',preparing:false,healthPhotos:[],healthTarget:null,healthForced:false,error:'',plants:read('plants',[]),history:read('history',[]),settings:read('plantnet-settings',{consent:false,remember:false}),install:null,quota:null,apiStatus:'',apiChecking:false,pendingKey:null};
if(!Array.isArray(state.plants))state.plants=[];if(!Array.isArray(state.history))state.history=[];
let plantnetKey='';try{plantnetKey=sessionStorage.getItem('roslinja:plantnet-session')||localStorage.getItem('roslinja:plantnet-key')||''}catch{}
let toastTimer;
function toast(msg){const t=$('#toast');t.textContent=msg;t.style.display='block';clearTimeout(toastTimer);toastTimer=setTimeout(()=>t.style.display='none',3300)}
function btn(t,a,cl='primary',i='',attr=''){return '<button class="'+cl+'" data-action="'+a+'" '+attr+'>'+ (i?icon(i):'')+esc(t)+'</button>'}
function note(msg,type='',i='info'){return '<div class="notice '+type+'">'+icon(i)+'<div>'+msg+'</div></div>'}
function head(title,sub='',button=''){return '<div class="page-head"><div><h1>'+esc(title)+'</h1>'+(sub?'<p>'+esc(sub)+'</p>':'')+'</div>'+button+'</div>'}
function empty(i,title,msg,button=''){return '<div class="panel empty"><div class="big-icon">'+icon(i)+'</div><h2>'+esc(title)+'</h2><p>'+esc(msg)+'</p>'+button+'</div>'}
function tile(title,desc,i,action){return '<button class="tile" data-action="'+action+'"><div class="tile-icon">'+icon(i)+'</div><div><strong>'+esc(title)+'</strong><small>'+esc(desc)+'</small></div></button>'}
function todayDue(){return state.plants.filter(p=>p.next&&p.next<=localDay(new Date()))}
function home(){return scan()}
function apiQuick(){
 if(!plantnetKey)return '<div class="api-quick activation-quick"><div class="tile-icon">'+icon('settings')+'</div><div class="api-copy"><strong>Aktywuj RoślinJa</strong><small>Wczytaj plik z innego urządzenia lub wpisz klucz API.</small></div><div class="activation-actions">'+btn('Wczytaj aktywację','importActivation','primary','upload')+btn('Wpisz klucz','settings','ghost','settings')+'</div></div>';
 return '<div class="api-ready">'+icon('check')+'<span>Klucz API zapisany'+(state.quota&&Number.isFinite(state.quota.remaining)?' • '+esc(quotaText()):'')+'</span><button data-page="settings">Ustawienia</button></div>';
}
function scan(){
 if(state.result)return results(state.result);
 return '<div class="scan-heading"><h1>Rozpoznaj roślinę</h1><p>Zrób zdjęcie, rozpoznaj gatunek i sprawdź pielęgnację.</p></div>'+apiQuick()+
 '<div class="panel scan-panel"><div class="upload">'+
 '<div class="big-icon">'+icon('camera')+'</div><h2>Zrób zdjęcie rośliny</h2><p>Najlepiej w dobrym świetle. Możesz dodać do 5 zdjęć tej samej rośliny.</p><div class="button-row">'+btn('Aparat','camera','primary','camera',(state.busy||state.preparing)?'disabled':'')+btn('Galeria','gallery','secondary','image',(state.busy||state.preparing)?'disabled':'')+'</div></div>'+
 (state.photos.length?'<div class="photos">'+state.photos.map((p,i)=>'<div class="photo"><img alt="Zdjęcie '+(i+1)+'" src="'+p.image+'"><button data-action="removePhoto" data-i="'+i+'" aria-label="Usuń zdjęcie" '+((state.busy||state.preparing)?'disabled':'')+'>'+icon('close')+'</button></div>').join('')+'</div>':'')+
 (state.error?note(esc(state.error),'err','alert'):'')+
 '<button class="primary wide analyze-btn" data-action="analyze" '+(!state.photos.length||state.busy||state.preparing?'disabled':'')+'>'+(state.preparing?'Przygotowuję zdjęcia…':state.busy?'<span class="loader"></span> '+esc(state.stage||'Analizuję zdjęcia…'):icon('scan')+' Rozpoznaj roślinę')+'</button>'+
 '<div class="web-quick"><div class="web-quick-icon">'+icon('health')+'</div><div><strong>Choroby i szkodniki</strong><small>Sprawdź uszkodzenia rośliny także bez rozpoznawania gatunku.</small></div>'+btn('Przejdź do chorób','openHealth','secondary','arrow',(state.busy||state.preparing)?'disabled':'')+'</div>'+
 '<p class="scan-detail">Wykorzystanie limitu: 1 zapytanie. Zdjęcia zostaną wysłane do Pl@ntNet dopiero po kliknięciu powyższego przycisku. Do Wikipedii wysyłana jest tylko nazwa rozpoznanego gatunku.</p></div>'+
 '<div class="footer-text">RoślinJa • v1009 • Powered by Pl@ntNet</div>'
}
const demo={demo:true,at:'',mode:'both',photo:'',isPlant:{binary:true,probability:.99},healthy:{binary:false,probability:.13},species:[{name:'Monstera deliciosa',details:{common_names:['Monstera dziurawa'],watering:{min:2,max:2}},probability:.94},{name:'Monstera adansonii',details:{common_names:['Monstera Adansona']},probability:.045},{name:'Rhaphidophora tetrasperma',probability:.015}],disease:[{name:'Nadmierne podlewanie',probability:.78,details:{description:'Żółknące liście i stale wilgotna ziemia mogą wskazywać na nadmiar wody.',treatment:{prevention:['Sprawdzaj wilgotność podłoża przed podlewaniem.','Upewnij się, że doniczka ma odpływ.'],biological:['Pozwól podłożu przeschnięć; sprawdź stan korzeni.']}}}],care:{water:'Gdy wierzchnia warstwa ziemi przeschnie.',light:'Jasne, rozproszone światło.',temp:'18–27°C',fert:'W okresie aktywnego wzrostu.'}};
function common(s){const c=s?.details?.common_names;if(Array.isArray(c))return c.find(x=>typeof x==='string')||s?.name||'Nieznany gatunek';if(typeof c==='string')return c;return s?.name||'Nieznany gatunek'}
function prob(n){return typeof n==='number'&&Number.isFinite(n)?Math.min(100,Math.max(0,n*100)):null}
function bar(label,p,warning=false){const n=prob(p);return '<div class="prob"><div class="prob-label"><span>'+esc(label)+'</span><strong>'+(n===null?'Brak danych':n.toLocaleString('pl-PL',{maximumFractionDigits:1})+'%')+'</strong></div>'+(n===null?'':'<div class="track '+(warning?'warning-fill':'')+'"><div style="width:'+n+'%"></div></div>')+'</div>'}
function readableValue(v){if(typeof v==='string'||typeof v==='number')return String(v);if(Array.isArray(v))return v.map(readableValue).filter(Boolean).join(' • ');return ''}
function description(d){return typeof d==='string'?d:readableValue(d?.value);}
function careName(s,r){const p=PlantKnowledge.profile(s?.name);if(p)return p;if(r?.care)return r.care;const w=s?.details?.watering,c={};if(w&&typeof w==='object'&&Number.isFinite(w.min)&&Number.isFinite(w.max)){const names={1:'niewielkie',2:'umiarkowane',3:'duże'};c.water=(names[w.min]||'brak danych')+(w.max!==w.min?' – '+(names[w.max]||'brak danych'):'')+' zapotrzebowanie na wodę (wg API).'}else if(typeof w==='string')c.water=w;return c}
function wikiLink(a){return 'https://'+(a.lang==='pl'?'pl':'en')+'.wikipedia.org/wiki/'+encodeURIComponent(String(a.title||'').replace(/ /g,'_'))}
function wikiSource(a){return '<p class="knowledge-source">Źródło: <a href="'+esc(wikiLink(a))+'" target="_blank" rel="noopener noreferrer">Wikipedia – '+esc(a.title)+'</a> ('+(a.lang==='pl'?'PL':'EN')+'), <a href="https://creativecommons.org/licenses/by-sa/4.0/deed.pl" target="_blank" rel="noopener noreferrer">CC BY-SA 4.0</a>. Fragment artykułu.</p>'}
function careCard(c,knowledge=null,name='',loading=false,retry='retryKnowledge',id=''){
 c=c||{};const articles=Array.isArray(knowledge?.articles)?knowledge.articles.filter(a=>a&&typeof a.title==='string'&&['pl','en'].includes(a.lang)):[],pl=articles.find(a=>a.lang==='pl'),en=articles.find(a=>a.lang==='en'),desc=pl?.description||c.desc||en?.description;
 const fields=[['water','Podlewanie','drop'],['light','Stanowisko i światło','sun'],['soil','Podłoże i drenaż','sprout'],['temp','Temperatura','temperature'],['humidity','Wilgotność','drop'],['fert','Nawożenie','sprout'],['repot','Przesadzanie / cięcie','leaf'],['winter','Zimowanie','calendar'],['extra','Wskazówki praktyczne','info']].filter(([k])=>typeof c[k]==='string'&&c[k]);
 let h='<section class="panel knowledge-panel"><h2 class="knowledge-heading">'+icon('book')+' O roślinie</h2>';
 if(desc){h+=(desc===en?.description&&!pl?.description&& !c.desc?'<p class="small muted">Opis dostępny po angielsku:</p>':'')+'<p class="species-description">'+esc(desc)+'</p>';if(pl?.description)h+=wikiSource(pl);else if(desc===en?.description)h+=wikiSource(en);}
 else h+='<p class="muted">'+(loading?'Pobieram opis gatunku…':knowledge?.status==='error'?'Nie udało się pobrać opisu z internetu.':'Nie znaleziono potwierdzonego opisu dla tego gatunku.')+'</p>';
 if(c.desc&&pl?.description)h+='<details class="knowledge-more"><summary>Krótka charakterystyka</summary><p>'+esc(c.desc)+'</p></details>';
 if(loading)h+='<p class="knowledge-loading" role="status"><span class="knowledge-spinner"></span> Uzupełniam informacje z internetu…</p>';
 if(!loading&&knowledge?.status==='error'&&name)h+=btn('Ponów pobieranie',retry,'secondary','wifi',id?'data-id="'+esc(id)+'"':'');
 if(!desc&&!loading&&name)h+='<p class="small"><a href="https://pl.wikipedia.org/w/index.php?search='+encodeURIComponent(name)+'" target="_blank" rel="noopener noreferrer">Wyszukaj gatunek w Wikipedii</a></p>';
 h+='</section><section class="panel knowledge-panel"><h2 class="knowledge-heading">'+icon('sprout')+' Pielęgnacja i uprawa</h2>';
 if(fields.length){if(c.label)h+='<p class="profile-scope">Poradnik: <strong>'+esc(c.label)+'</strong> · '+esc(c.scope||'grupa roślin')+'</p>';h+='<div class="care-grid">'+fields.map(([k,t,i])=>'<div class="care-box">'+icon(i)+'<div><strong>'+t+'</strong><span>'+esc(c[k])+'</span></div></div>').join('')+'</div>';if(typeof c.source==='string'&&c.source.startsWith('https://www.rhs.org.uk/'))h+='<p class="knowledge-source">Opracowanie własne na podstawie <a href="'+esc(c.source)+'" target="_blank" rel="noopener noreferrer">RHS – poradnik uprawy</a>.</p>';}
 const cultivation=articles.filter(a=>typeof a.cultivation==='string'&&a.cultivation.trim().length);
 if(cultivation.length){h+=cultivation.map(a=>'<details class="knowledge-more" '+(!fields.length?'open':'')+'><summary>Informacje o uprawie z Wikipedii'+(a.lang==='en'?' (po angielsku)':'')+'</summary><p class="species-description">'+esc(a.cultivation)+'</p>'+wikiSource(a)+'</details>').join('');}
 else if(!fields.length){h+='<p class="muted">'+(loading?'Szukam informacji o uprawie…':'Brak zweryfikowanych zaleceń pielęgnacyjnych dla tego gatunku. Nie podaję przypadkowego harmonogramu podlewania ani nawożenia.')+'</p>';}
 if(name&&!loading&&!fields.length&&!cultivation.length)h+='<p class="small"><a href="https://www.google.com/search?q='+encodeURIComponent(name+' uprawa pielęgnacja')+'" target="_blank" rel="noopener noreferrer">Znajdź szczegółowy poradnik dla tego gatunku</a></p>';
 h+='<p class="small muted">Dostosuj pielęgnację do gatunku, odmiany, pory roku i warunków. Nie stosuj sztywnych terminów podlewania.</p></section>';
 return h
}
const pendingKnowledge=new WeakSet();
function resultKnowledgeHTML(r){const s=r?.species?.[0];return s?careCard(careName(s,r),r.knowledge,s.name,pendingKnowledge.has(r)):''}
async function enrichResult(r,force=false){
 const s=r?.species?.[0];if(!s?.name||r.demo||r.isPlant?.binary===false||pendingKnowledge.has(r)||(!force&&r.knowledge&&r.knowledge.status!=='error'))return;
 pendingKnowledge.add(r);
 const refresh=()=>{if(state.page==='scan'&&state.result===r){const target=$('#resultKnowledge');if(target)target.innerHTML=resultKnowledgeHTML(r)}};
 refresh();
 try{r.knowledge=await PlantKnowledge.lookup(s.name,s.details?.common_names||[])}catch{r.knowledge={articles:[],status:'error'}}finally{pendingKnowledge.delete(r)}
 if(!r.demo&&state.history.some(x=>x.id===r.id)){const next=state.history.map(x=>x.id===r.id?{...x,knowledge:r.knowledge}:x);if(write('history',next))state.history=next;}
 refresh();
}
const pendingPlants=new Set();
function plantKnowledgeHTML(p){return careCard(PlantKnowledge.profile(p.scientific)||p.care||{},p.knowledge,p.scientific,pendingPlants.has(p.id),'retryPlantKnowledge',p.id)}
async function enrichPlant(p,force=false){
 if(!p.scientific||p.demo||pendingPlants.has(p.id)||(!force&&p.knowledge&&p.knowledge.status!=='error'))return;
 pendingPlants.add(p.id);
 const refresh=()=>{const target=$('#collectionKnowledge'),current=findPlant(p.id);if(target&&target.dataset.plant===p.id&&current)target.innerHTML=plantKnowledgeHTML(current)};
 refresh();
 let result;try{result=await PlantKnowledge.lookup(p.scientific,[p.name])}catch{result={articles:[],status:'error'}}finally{pendingPlants.delete(p.id)}
 const current=findPlant(p.id);if(current&&current.scientific===p.scientific){const next=state.plants.map(x=>x.id===p.id?{...x,knowledge:result}:x);if(write('plants',next))state.plants=next;}
 refresh()
}
const pestNotes={
 APHISP:{description:'Mszyce żywią się sokiem roślin. Mogą powodować deformację młodych pędów, osłabienie wzrostu oraz lepką wydzielinę na liściach.',action:'Obejrzyj młode pędy i spody liści. Niewielką kolonię można delikatnie usunąć ręcznie lub strumieniem wody, jeżeli roślina to znosi. W domu odizoluj porażony okaz i kontroluj sąsiednie rośliny.',source:'https://www.rhs.org.uk/biodiversity/aphids'},
 '1COCCF':{description:'Czerwce mogą wyglądać jak drobne brązowe lub jasne tarczki na pędach i liściach; niektóre wytwarzają lepką spadź.',action:'Sprawdź nerwy, ogonki i łodygi. Roślinę doniczkową odizoluj. Niewielką liczbę widocznych owadów usuń delikatnie mechanicznie; ponawiaj obserwacje. Przy licznej kolonii skonsultuj właściwy sposób zwalczania.',source:'https://www.rhs.org.uk/biodiversity/scale-insects'}
};
function diseaseName(d){return PlantNet.knownLabel(d.code)||d.details?.local_name||d.name||'Możliwy problem'}
function detailsCard(d){
 const g=PlantDiagnosis.guide(PlantNet.causeId(d.code)||d.details?.guide),local=pestNotes[d.code],de=d.details||{},tr=de.treatment||{};
 const dc=g?.description||description(de.description)||local?.description;
 const items=[['Jak sprawdzić',g?.check],['Co możesz zrobić',g?.action||local?.action||tr.biological],['Profilaktyka',g?.prevention||tr.prevention]].map(([k,v])=>[k,readableValue(v)]).filter(x=>x[1]);
 const sources=g?.source||local?.source;
 return '<details class="result-details health-guide" open><summary>'+esc(diseaseName(d))+'</summary>'+(g?'<p class="small muted">Wskazówki ogólne dla tej grupy problemów.</p>':'')+(dc?'<p>'+esc(dc)+'</p>':'')+items.map(([t,v])=>'<h4>'+t+'</h4><p>'+esc(v)+'</p>').join('')+(!dc&&!items.length?'<p class="small muted">Pl@ntNet nie zwraca zaleceń leczenia. Porównaj objawy i potwierdź przyczynę, zanim zastosujesz środki ochrony.</p>':'')+(sources?'<p class="knowledge-source">Źródło: <a href="'+esc(sources)+'" target="_blank" rel="noopener noreferrer">Poradnik ochrony roślin</a>.</p>':'')+(/^[A-Z0-9]{4,12}$/.test(d.code||'')?'<p class="small"><a href="https://gd.eppo.int/taxon/'+encodeURIComponent(d.code)+'" target="_blank" rel="noopener noreferrer">Sprawdź kod EPPO: '+esc(d.code)+'</a></p>':'')+'</details>';
}
function originalHealthPhotos(r){return state.photos.length&&state.photos[0].thumb===r.photo?state.photos:[]}
function healthPhotosFor(r){return state.healthTarget===r.id?state.healthPhotos:[]}
function plantHealthPanel(r){
 const d=r.disease||[],c=r.checks?.disease,chosen=healthPhotosFor(r),original=originalHealthPhotos(r),photos=chosen.length?chosen:original;
 const disabled=state.busy||state.preparing?'disabled':'',hasKey=!!plantnetKey&&state.settings.consent;
 const status=c?.status||(d.length?'ok':r.mode==='plant'?'not_requested':'old');
 let h='<section class="panel plant-health"><h2>'+icon('camera')+' Zdjęcie do badania</h2>';
 h+='<p class="small muted">'+(chosen.length?'Wybrano nowe zbliżenie objawów.':original.length?'Możesz zbadać zdjęcie użyte do rozpoznania lub dodać zbliżenie objawów.':'Dodaj ostre zbliżenie plam, nalotu, spodu liścia lub owada.')+'</p>';
 if(photos.length)h+='<div class="photos health-source-photos">'+photos.map((p,i)=>'<div class="photo"><img alt="Zdjęcie do badania '+(i+1)+'" src="'+p.thumb+'">'+(chosen.length?'<button data-action="healthRemove" data-i="'+i+'" aria-label="Usuń zbliżenie" '+disabled+'>'+icon('close')+'</button>':'')+'</div>').join('')+'</div>';
 h+='<div class="button-row health-capture">'+btn('Aparat','healthCamera','secondary','camera',disabled)+btn('Galeria','healthGallery','secondary','image',disabled)+'</div>';
 if(chosen.length&&original.length)h+=btn('Użyj zdjęcia rośliny','healthOriginal','ghost wide','image',disabled);
 if(!hasKey)h+=note('Do automatycznego rozpoznawania zdjęcia potrzebny jest dotychczasowy klucz Pl@ntNet. Poniżej możesz sprawdzić objawy bez API.','warn');
 h+='<details class="health-options"><summary>Opcje analizy</summary><label class="health-force"><input type="checkbox" id="healthForced" '+(state.healthTarget===r.id&&state.healthForced?'checked':'')+' '+disabled+'> <span>Tryb zbliżenia owada – bez automatycznego odrzucania zdjęcia <small>Opcjonalnie. Może zwracać nietrafne sugestie.</small></span></label></details>';
 h+=btn(state.preparing?'Przygotowuję zdjęcia…':state.busy?(state.stage||'Analizuję…'):'Zbadaj choroby i szkodniki','healthAnalyze','primary wide health-analyze','scan',disabled||(!photos.length||!hasKey?'disabled':''))+'<p class="small muted">1 zapytanie do Pl@ntNet. Nie rozpoznajemy ponownie gatunku. Zdjęcie zostanie wysłane dopiero po kliknięciu przycisku.</p>';
 h+='</section><section class="panel plant-health health-result" id="plantHealth" aria-live="polite"><h2>'+icon('health')+' Wynik badania</h2>';
 if(state.busy&&state.page==='diseases')h+='<div class="notice"><span class="loader health-loader"></span><div>Trwa osobna analiza chorób i szkodników. Poczekaj na odpowiedź Pl@ntNet.</div></div>';
 else if(d.length)h+='<h3>Możliwe problemy</h3>'+d.slice(0,5).map(x=>bar(diseaseName(x),x.probability,true)).join('')+detailsCard(d[0]);
 else if(status==='empty')h+=note('Pl@ntNet zwrócił 0 sugestii (HTTP 200). To nie znaczy, że roślina jest zdrowa. Spróbuj zbliżenia objawów albo wyszukiwania poniżej.','warn');
 else if(status==='format')h+=note('Odpowiedź modelu nie została poprawnie odczytana. '+esc(c?.error||('Odebrano '+(c?.received??'?')+' pozycji, ale nie odczytano ich nazw.')),'warn');
 else if(['error','rejected','skipped'].includes(status))h+=note(esc(c?.error||'Nie udało się wykonać analizy chorób.'),'warn','alert');
 else if(status==='not_requested'||!c&&!d.length)h+='<p class="muted">Kliknij „Zbadaj choroby i szkodniki”, aby otrzymać wynik.</p>';
 else h+=note('W poprzedniej analizie nie zapisano sugestii chorób. Wykonaj nowe badanie.','warn');
 if(!state.busy&&pic(r.healthPhoto)&&r.healthPhoto!==r.photo)h+='<div class="web-photo"><img src="'+r.healthPhoto+'" alt="Ostatnie zbadane zdjęcie objawów"><div><strong>Ostatnie zbadane zdjęcie</strong></div></div>';
 if(!state.busy&&c&&c.status!=='not_requested')h+='<details class="api-help health-info"><summary>Informacje o analizie • v1009</summary><dl><dt>Odpowiedź</dt><dd>'+esc(c.status)+'</dd><dt>HTTP</dt><dd>'+esc(c.http??'—')+'</dd><dt>Odebrano / wyświetlono</dt><dd>'+esc(c.received??'—')+' / '+esc(c.displayed??'—')+'</dd><dt>Wersja modelu</dt><dd>'+esc(c.version||'—')+'</dd><dt>Zdjęcia</dt><dd>'+esc(c.images??'—')+'</dd><dt>Bez odrzucania</dt><dd>'+(c.forced?'Tak':'Nie')+'</dd></dl></details>';
 h+='<p class="small muted">Model rozpoznaje tylko wybrane choroby i szkodniki. Wynik nie jest pewną diagnozą.</p>';
 h+='<div class="web-search-actions">'+webAnchor('Porównaj na stronie Pl@ntNet','https://identify.plantnet.org/diseases-and-pests','secondary','wifi')+'</div></section>';
 return h;
}
function diseases(){
 const r=state.result;
 if(!r)return head('Choroby i szkodniki','')+empty('health','Nie wybrano rośliny','Wróć do rozpoznawania lub dodaj zdjęcie objawów.',btn('Wróć','backHealth','primary','arrow'));
 const s=r.species?.[0],disabled=state.busy||state.preparing?'disabled':'';
 return '<div class="health-page-back">'+btn(s?'Wróć do rośliny':'Wróć do rozpoznawania','backHealth','ghost','arrow',disabled)+'</div>'+head('Choroby i szkodniki','')+
 (s?'<section class="panel health-plant-context"><div class="result-top">'+(pic(r.photo)?'<img alt="Rozpoznana roślina" src="'+r.photo+'">':'<div class="result-placeholder">'+icon('leaf')+'</div>')+'<div><div class="small muted">Rozpoznana roślina</div><h2>'+esc(common(s))+'</h2><i>'+esc(s.name)+'</i></div></div></section>':'')+
 plantHealthPanel(r)+webDiagnosisForm(r);
}
function openHealthPage(){
 if(state.busy||state.preparing)return;
 if(!state.result){const photo=state.photos[0]?.thumb||'';state.result={id:uid(),demo:false,at:new Date().toISOString(),mode:'health',photo,source:'web',species:[],disease:[],issues:[]};}
 const r=state.result;
 if(r.demo){toast('Najpierw rozpoznaj prawdziwe zdjęcie rośliny.');return;}
 if(state.healthTarget!==r.id){state.healthTarget=r.id;state.healthPhotos=[];state.healthForced=false;}
 ensureWebDiagnosis(r);go('diseases');
}
function backHealth(){
 if(state.busy||state.preparing)return;
 if(state.result?.species?.length||state.result?.mode==='plant')go('scan');
 else reset('plant');
}
const symptomGroups=[
 ['Plamy, naloty i zmiany na liściach',['white_powder','gray_fuzz','brown_spots','yellow_halo','orange_pustules','watery','angular','bottom_mold','mosaic','sun_exposed']],
 ['Przebarwienia i więdnięcie',['yellow','veins_green','dry_tips','wilting','curl','rapid']],
 ['Szkodniki i ślady żerowania',['webbing','speckles','silver','cotton','scales','sticky','aphids','whiteflies','holes']],
 ['Stan podłoża i korzeni',['wet_soil','dry_soil','dark_roots']]
];
function ensureWebDiagnosis(r){
 const s=r.species?.[0];
 if(!r.webDiagnosis||typeof r.webDiagnosis!=='object')r.webDiagnosis={plant:s?common(s):'',scientific:s?.name||'',selected:[],notes:'',checked:false,changed:false};
 const w=r.webDiagnosis;
 if(!Array.isArray(w.selected))w.selected=[];
 w.selected=w.selected.filter(x=>PlantDiagnosis.label(x));
 if(typeof w.plant!=='string')w.plant='';
 if(typeof w.scientific!=='string')w.scientific='';
 if(typeof w.notes!=='string')w.notes='';
 return w;
}
function webAnchor(label,url,cls='secondary',i='wifi'){
 return '<a class="web-link '+cls+'" href="'+esc(url)+'" target="_blank" rel="noopener noreferrer">'+icon(i)+esc(label)+'</a>';
}
function webSearchActions(q,withPictures=true){
 return '<div class="web-search-actions">'+webAnchor('Wyniki w internecie',PlantDiagnosis.searchUrl(q),'primary','wifi')+(withPictures?webAnchor('Porównaj zdjęcia',PlantDiagnosis.searchUrl(q,true),'secondary','image'):'')+'</div>'
}
function webDiagnosisForm(r){
 const w=ensureWebDiagnosis(r),d=r.disease||[],s=r.species?.[0],name=w.plant.trim();
 const speciesContext=name+(w.scientific&&w.plant===(s?common(s):'')?' '+w.scientific:'');
 const scientific=w.plant===(s?common(s):'')?w.scientific:'';
 const extra=w.notes.trim();
 const q=PlantDiagnosis.query(name,scientific,w.selected,extra);
 const matches=w.checked&&!w.changed?PlantDiagnosis.diagnose(w.selected,speciesContext):[];
 let h='<section class="panel web-diagnosis" id="webDiagnosis"><div class="web-heading"><span class="web-quick-icon">'+icon('health')+'</span><div><h2>Sprawdź objawy bez API</h2><p>Poradnik i wyszukiwanie w internecie</p></div></div>';
 if(r.source==='web'&&pic(r.photo))h+='<div class="web-photo"><img src="'+r.photo+'" alt="Zdjęcie analizowanej rośliny"><div><strong>Twoje zdjęcie</strong><small>Do wyszukiwania obrazem możesz użyć Google Lens.</small></div></div>';
 if(d.length){
  h+='<div class="web-identified"><strong>Problemy wskazane na zdjęciu przez Pl@ntNet</strong><p class="small muted">Otwórz wyszukiwanie dla wybranej sugestii, by znaleźć opis, zdjęcia porównawcze oraz informacje o ochronie.</p>'+d.slice(0,5).map(x=>{
   const n=diseaseName(x),sq=PlantDiagnosis.query(name,scientific,[], '', n);
   return '<div class="web-detected"><strong>'+esc(n)+'</strong><div>'+webAnchor('Opis i leczenie',PlantDiagnosis.searchUrl(sq),'secondary','book')+webAnchor('Zdjęcia',PlantDiagnosis.searchUrl(sq,true),'ghost','image')+'</div></div>';
  }).join('')+'</div>';
 }
 h+='<label class="field"><span>Nazwa rośliny</span><input id="webPlant" value="'+esc(w.plant)+'" maxlength="120" placeholder="Np. monstera, róża, pomidor"></label>'+
 '<h3>Co widzisz na roślinie?</h3><p class="small muted">Wybierz zaobserwowane objawy. Poradnik korzysta z '+PlantDiagnosis.count+' opracowanych możliwych przyczyn, ale nie rozpoznaje zdjęcia samodzielnie.</p>'+
 symptomGroups.map(([title,ids],i)=>'<details class="symptom-group" '+((i===0||ids.some(id=>w.selected.includes(id)))?'open':'')+'><summary>'+esc(title)+' <span>'+ids.filter(id=>w.selected.includes(id)).length+'/'+ids.length+'</span></summary><div class="symptom-grid">'+ids.map(id=>'<label class="symptom-chip"><input type="checkbox" class="symptom-input" value="'+esc(id)+'" '+(w.selected.includes(id)?'checked':'')+'><span>'+esc(PlantDiagnosis.label(id))+'</span></label>').join('')+'</div></details>').join('')+
 '<label class="field web-notes"><span>Inne objawy (opcjonalnie)</span><textarea id="webNotes" maxlength="220" rows="2" placeholder="Np. plamy tylko na młodych liściach, pojawiły się po przesadzeniu…">'+esc(w.notes)+'</textarea><small>Tekst posłuży do przygotowania zapytania w wyszukiwarce.</small></label>'+
 btn('Sprawdź możliwe przyczyny','webApply','primary wide','scan');
 if(w.checked&&!w.changed){
  h+='<div class="web-local"><h3>Możliwe przyczyny według objawów</h3>';
  if(matches.length){
   h+='<p class="small muted">To dopasowanie zaznaczonych objawów, nie ocena zdjęcia i nie statystyczne prawdopodobieństwo.</p>'+matches.map(x=>{
    const sq=PlantDiagnosis.query(name,scientific,[], '',x.name);
    const eq=[scientific||name,x.en,'symptoms management','site:rhs.org.uk'].filter(Boolean).join(' ');
    return '<article class="web-cause"><div class="web-cause-top"><div><span class="web-kind">'+esc(x.kind)+'</span><h3>'+esc(x.name)+'</h3></div><span class="web-matches">'+x.matches.length+' '+(x.matches.length===1?'objaw':x.matches.length<5?'objawy':'objawów')+'</span></div><p class="small muted"><strong>Pasujące obserwacje:</strong> '+esc(x.matches.map(PlantDiagnosis.label).join(', '))+'</p><p>'+esc(x.description)+'</p><h4>Jak sprawdzić?</h4><p>'+esc(x.check)+'</p><h4>Co zrobić?</h4><p>'+esc(x.action)+'</p><h4>Jak zapobiegać?</h4><p>'+esc(x.prevention)+'</p><div class="web-cause-links">'+webAnchor('Szukaj informacji',PlantDiagnosis.searchUrl(sq),'secondary','wifi')+webAnchor('Porównaj zdjęcia',PlantDiagnosis.searchUrl(sq,true),'ghost','image')+'</div><p class="knowledge-source">Opracowanie na podstawie <a href="'+esc(x.source)+'" target="_blank" rel="noopener noreferrer">poradnika ochrony roślin</a>. <a href="'+esc(PlantDiagnosis.searchUrl(eq))+'" target="_blank" rel="noopener noreferrer">Dalsze źródła RHS</a>.</p></article>';
   }).join('');
  }else h+='<p class="muted">'+(w.selected.length?'Nie ma wystarczających przesłanek w poradniku. Użyj wyszukiwania poniżej, nie zgaduj diagnozy.':'Nie wybrano objawów. Podaj je lub przejdź bezpośrednio do wyszukiwania opisu rośliny.')+'</p>';
  h+='</div>';
 }
 h+='<div class="web-search" id="webSearch"><h3>Wyniki internetowe</h3><p class="small muted">Aktualne strony i zdjęcia otworzą się w nowej karcie. RoślinJa nie pobiera treści wyszukiwarki – przygotowuje dokładne zapytanie dla wskazanej rośliny i objawów.</p><div class="web-query" id="webQuery">'+esc(q)+'</div><div id="webSearchActions">'+webSearchActions(q)+'</div><p class="small"><a id="webExpertLink" href="'+esc(PlantDiagnosis.searchUrl((name+' '+scientific+' '+PlantDiagnosis.searchTerms(w.selected)+' choroby roślin site:gov.pl').trim()))+'" target="_blank" rel="noopener noreferrer">Sprawdź informacje na polskich stronach urzędowych</a></p></div>';
 h+='<details class="web-lens"><summary>'+icon('image')+' Wyszukaj chorobę za pomocą zdjęcia (Google Lens)</summary><p class="small muted">Otwórz Google i wybierz ikonę wyszukiwania obrazem. W aplikacji Google na telefonie dotknij ikony Lens. Wskaż zdjęcie z galerii, następnie możesz dopisać nazwę rośliny lub objawy. Zdjęcie wybierasz samodzielnie – RoślinJa nie wysyła go do Google.</p><div class="web-search-actions">'+((pic(r.healthPhoto)||pic(r.photo)||healthPhotosFor(r).length)?btn('Zapisz zdjęcie','webDownloadPhoto','secondary','download'):'')+webAnchor('Otwórz Google (Lens)','https://www.google.com/','secondary','image')+'</div></details>';
 h+='<p class="small muted">Nie stosuj środków ochrony wyłącznie na podstawie zdjęcia lub podobieństwa objawów. W razie szybko postępujących zmian potwierdź przyczynę u specjalisty.</p></section>';
 return h;
}
function updateWebLinks(){
 const r=state.result;if(!r||!$('#webQuery'))return;
 const w=ensureWebDiagnosis(r),s=r.species?.[0],science=w.plant===(s?common(s):'')?w.scientific:'',q=PlantDiagnosis.query(w.plant,science,w.selected,w.notes);
 $('#webQuery').textContent=q;const a=$('#webSearchActions');if(a)a.innerHTML=webSearchActions(q);
 const expert=$('#webExpertLink');if(expert)expert.href=PlantDiagnosis.searchUrl((w.plant+' '+science+' '+PlantDiagnosis.searchTerms(w.selected)+' choroby roślin site:gov.pl').trim());
}
function openWebDiagnosis(issue=''){
 if(state.busy||state.preparing)return;
 openHealthPage();
 if(issue&&state.result){state.result.issues=[issue];render();}
}
function applyWebDiagnosis(){
 const r=state.result;if(!r)return;const w=ensureWebDiagnosis(r);
 w.checked=true;w.changed=false;
 const exists=state.history.some(x=>x.id===r.id),next=(exists?state.history.map(x=>x.id===r.id?{...x,webDiagnosis:w}:x):[r,...state.history]).slice(0,20);
 if(write('history',next))state.history=next;
 render();const result=$('.web-local');if(result?.scrollIntoView)result.scrollIntoView({behavior:'smooth',block:'start'});
}
function downloadWebPhoto(){
 const r=state.result;if(!r)return;
 const data=healthPhotosFor(r)[0]?.image||r.healthPhoto||originalHealthPhotos(r)[0]?.image||r.photo;
 if(!pic(data)){toast('Dodaj najpierw zdjęcie.');return;}
 const a=document.createElement('a');a.href=data;a.download='RoslinJa_objawy.jpg';a.click();toast('Zdjęcie przygotowane do pobrania.');
}
function results(r){
 const s=r.species?.[0],d=r.disease||[],disabled=state.busy||state.preparing?'disabled':'';
 let h=head(s?'Wynik rozpoznania':r.mode==='health'||r.source==='web'?'Badanie objawów':'Wynik rozpoznania',r.demo?'Przykładowe dane – nie analiza zdjęcia':'',btn('Nowa analiza','reset','ghost','plus',disabled));
 const speciesError=r.checks?.species?.error;
 if(speciesError)h+=note(esc(speciesError),'warn','alert');
 if(r.isPlant?.binary===false)h+=note('Model nie potwierdził obecności rośliny. Zrób wyraźniejsze zdjęcie i spróbuj ponownie.','warn','alert');
 h+='<section class="panel identified-panel"><div class="identified-head"><div class="result-top">'+(pic(r.photo)?'<img alt="Zdjęcie rośliny" src="'+r.photo+'">':'<div class="result-placeholder">'+icon('leaf')+'</div>')+'<div><span class="badge '+(r.demo?'badge-demo':'')+'">'+(r.demo?'PRZYKŁAD':s?'SUGESTIA GATUNKU':'BADANIE')+'</span><h2>'+esc(s?common(s):r.mode==='health'||r.source==='web'?'Choroby i szkodniki':'Nie rozpoznano gatunku')+'</h2>'+(s?.name?'<i>'+esc(s.name)+'</i>':'')+'</div></div>'+btn('Choroby i szkodniki','openHealth','primary disease-link','health',r.demo?'disabled':disabled)+'</div>';
 if(s)h+='<h3 class="plant-confidence-title">Wskaźnik pewności modelu</h3>'+(r.species||[]).slice(0,5).map(x=>bar(common(x),x.probability)).join('');
 else if(r.mode!=='health'&&r.source!=='web')h+='<p class="muted">Nie znaleziono sugestii gatunku. Możesz nadal sprawdzić choroby.</p>';
 if(d.length&&!r.demo)h+='<p class="small muted">W historii tego badania zapisano '+d.length+' sugestii chorób lub szkodników. Otwórz przycisk powyżej, aby je zobaczyć.</p>';
 h+='</section>';
 if(s)h+='<div id="resultKnowledge">'+resultKnowledgeHTML(r)+'</div>';
 if(s&&r.isPlant?.binary!==false)h+=btn(r.demo?'Dodaj roślinę przykładową':'Dodaj do moich roślin','saveResult','primary wide','plus');
 if(r.source==='plantnet')h+='<p class="footer-text">Powered by Pl@ntNet'+(Number.isFinite(r.quotaRemaining)?' • Pozostało '+r.quotaRemaining+' zapytań':'')+'</p>';
 return h;
}
function plants(){return head('Moje rośliny','Twoja osobista kolekcja',btn('Dodaj','addPlant','primary','plus'))+'<div class="collection-tools">'+btn('Kalendarz podlewania','calendar','secondary','calendar')+'</div>'+(state.plants.length?'<div class="plant-list">'+state.plants.map(p=>'<article class="panel plant-card"><div class="plant-photo">'+(pic(p.photo)?'<img alt="'+esc(p.name)+'" src="'+p.photo+'">':icon('leaf'))+'</div><div class="plant-info">'+(p.demo?'<span class="badge badge-demo">PRZYKŁAD</span>':'')+'<h3>'+esc(p.name)+'</h3>'+(p.scientific?'<p class="small muted"><i>'+esc(p.scientific)+'</i></p>':'')+'<p class="small muted">Podlewanie: '+esc(niceDate(p.next))+'</p>'+(p.notes?'<p>'+esc(p.notes)+'</p>':'')+'</div><div class="plant-buttons">'+btn('Szczegóły','plantDetail','secondary','leaf','data-id="'+esc(p.id)+'"')+btn('Edytuj','editPlant','ghost','edit','data-id="'+esc(p.id)+'"')+'</div></article>').join('')+'</div>':empty('sprout','Tu wyrośnie Twoja kolekcja','Dodaj pierwszą roślinę samodzielnie lub po rozpoznaniu zdjęcia.',btn('Dodaj roślinę','addPlant','primary','plus')))}
function calendar(){const p=state.plants.filter(p=>p.next).sort((a,b)=>a.next.localeCompare(b.next));return head('Kalendarz pielęgnacji','Twój plan podlewania roślin')+(p.length?'<div class="panel"><h2>Zaplanowane podlewanie</h2>'+p.map(x=>'<div class="list-item"><div class="tile-icon">'+icon('drop')+'</div><div class="summary"><strong>'+esc(x.name)+'</strong><span class="small muted">'+esc(niceDate(x.next))+'</span>'+(x.next<=localDay(new Date())?'<span class="badge badge-demo">Do wykonania</span>':'')+'</div>'+btn('Podlano','water','secondary','check','data-id="'+esc(x.id)+'"')+'</div>').join('')+'</div>':empty('calendar','Nie masz jeszcze zadań','Ustaw datę kolejnego podlewania podczas dodawania lub edycji rośliny.',btn('Moje rośliny','plants','primary','leaf')))+note('Harmonogram działa lokalnie i jest widoczny po uruchomieniu aplikacji. Nie wysyła powiadomień w tle.','')}
function history(){return head('Historia analiz','Zapisane wyniki rozpoznawania')+(state.history.length?'<div class="panel">'+state.history.map(r=>'<div class="list-item">'+(pic(r.photo)?'<img src="'+r.photo+'" alt="">':'<div class="tile-icon">'+icon('scan')+'</div>')+'<div class="summary"><strong>'+esc(r.species?.length?common(r.species[0]):r.webDiagnosis?.plant||r.disease?.[0]?.name||'Ocena zdrowia')+'</strong><span class="small muted">'+esc(niceDate(r.at))+'</span></div>'+btn('Otwórz','historyDetail','secondary','','data-id="'+esc(r.id)+'"')+'<button class="danger" data-action="deleteHistory" data-id="'+esc(r.id)+'" aria-label="Usuń analizę">'+icon('trash')+'</button></div>').join('')+'</div>':empty('history','Brak zapisanych analiz','Prawdziwe analizy zostaną tutaj zapisane po otrzymaniu wyników.',btn('Rozpoznaj roślinę','identify','primary','camera')))}
function quotaText(){return state.quota&&state.quota.day===new Date().toISOString().slice(0,10)?'Pozostało '+state.quota.remaining+' / '+(state.quota.total??'…')+' zapytań dzisiaj.':'Limit sprawdzisz w ustawieniach.'}
function activationPanel(){
 return '<div class="panel"><h2>Aktywacja na innym urządzeniu</h2><p class="muted small">Pobierz plik z tego urządzenia i wczytaj go na telefonie, tablecie lub komputerze. Nie trzeba ponownie wpisywać klucza.</p><div class="activation-buttons">'+btn('Pobierz plik aktywacji','exportActivation','primary','download',(!plantnetKey||!state.settings.consent||state.busy||state.apiChecking)?'disabled':'')+btn('Wczytaj plik aktywacji','importActivation','secondary','upload',(state.busy||state.apiChecking)?'disabled':'')+'</div><div class="notice warn">'+icon('alert')+'<div>Plik zawiera Twój prywatny klucz API. Nie umieszczaj go na GitHubie i nie udostępniaj obcym osobom.</div></div></div>'
}
function activationObject(key){
 return {format:'roslinja-activation-v1',provider:'plantnet',apiKey:key,origin:location.origin};
}
function parseActivation(text){
 const d=JSON.parse(text);
 if(!d||!['roslinja-activation-v1','roslinja-activation-v2'].includes(d.format)||d.provider!=='plantnet'||typeof d.apiKey!=='string')throw Error('To nie jest plik aktywacji RoślinJa.');
 const key=d.apiKey.trim();
 if(!key||/\s/.test(key)||key.length>500||/[\u0000-\u001f\u007f]/.test(key))throw Error('Plik nie zawiera prawidłowego klucza API.');
 if(typeof d.origin!=='string'||!d.origin.startsWith('https://'))throw Error('Nieprawidłowy adres w pliku aktywacji.');
 if(d.origin!==location.origin)throw Error('Plik jest przeznaczony dla innego adresu RoślinJa: '+d.origin+'. Użyj tego samego adresu lub skonfiguruj klucz samodzielnie.');
 return key;
}
function exportActivation(){
 if(!plantnetKey||!state.settings.consent){toast('Najpierw podłącz działający klucz API.');return}
 if(!confirm('Plik aktywacji zawiera Twój klucz API w czytelnej postaci. Przechowuj go prywatnie i nie wgrywaj na GitHub. Pobrać plik?'))return;
 const data=JSON.stringify(activationObject(plantnetKey),null,2);
 const url=URL.createObjectURL(new Blob([data],{type:'application/json'}));
 const a=document.createElement('a');a.href=url;a.download='RoslinJa_aktywacja.json';document.body.appendChild(a);a.click();a.remove();
 setTimeout(()=>URL.revokeObjectURL(url),30000);toast('Plik aktywacji przygotowany do pobrania.');
}
async function importActivationFile(file){
 if(!file||state.apiChecking||state.busy)return;
 try{
  if(file.size>16384)throw Error('Plik aktywacji jest zbyt duży.');
  const key=parseActivation(await file.text());
  if(!confirm((plantnetKey?'Zastąpić klucz API na tym urządzeniu? ':'Aktywować RoślinJa na tym urządzeniu? ')+'Wybrane zdjęcia będą przesyłane do Pl@ntNet dopiero podczas analizy.'))return;
  go('settings');await checkPlantNet(key);
 }catch(e){toast(String(e.message||'Nie udało się wczytać pliku aktywacji.'))}
}
function settings(){return head('Ustawienia','')+'<div class="panel"><h2>RoślinJa v1009</h2><p class="small muted">Po podmianie plików możesz odświeżyć wersję aplikacji bez usuwania zapisanego klucza i roślin.</p>'+btn('Sprawdź aktualizację','refreshApp','secondary wide','wifi',(state.busy||state.preparing)?'disabled':'')+'</div>'+note('Wyszukiwanie chorób w internecie działa bez nowych kluczy i kont. Dotychczasowy klucz Pl@ntNet służy wyłącznie do automatycznego rozpoznawania zdjęć.')+activationPanel()+'<div class="panel"><h2>Klucz API Pl@ntNet</h2><p class="muted small">Wklej klucz jeden raz. Zostanie zapisany tylko w tej przeglądarce – nie w kodzie ani w kopii danych.</p><form id="apiForm"><label class="field"><span>Klucz API</span><input name="key" type="password" autocomplete="off" spellcheck="false" placeholder="Wklej klucz Pl@ntNet" value="'+esc(state.pendingKey??plantnetKey)+'" '+(state.apiChecking?'disabled':'')+' required></label><p class="small muted">Zapisując klucz, zezwalasz na przesłanie wybranych przez Ciebie zdjęć do Pl@ntNet po kliknięciu „Rozpoznaj roślinę”.</p><button class="primary wide" type="submit" '+(state.apiChecking?'disabled':'')+'>'+(state.apiChecking?'Sprawdzam połączenie…':'Zapisz i połącz')+'</button></form>'+(state.apiStatus?note(esc(state.apiStatus),state.quota?'':'warn'):'')+(state.quota?'<p><strong>'+esc(quotaText())+'</strong></p>':'')+
 '<details class="api-help" '+(!plantnetKey?'open':'')+'><summary>Jednorazowe ustawienie domeny Pl@ntNet</summary><p class="small muted">Na koncie Pl@ntNet włącz <strong>Expose my API key</strong> i w sekcji <strong>Authorized domains</strong> dodaj dokładny adres poniżej. Zapisz tam ustawienia, wróć tutaj i wklej klucz.</p><div class="notice"><div style="overflow-wrap:anywhere;flex:1"><strong>Adres Twojej aplikacji</strong><br><span id="originValue">'+esc(location.origin)+'</span></div>'+btn('Kopiuj','copyOrigin','secondary','','aria-label="Kopiuj adres aplikacji"')+'</div><p><a href="https://my.plantnet.org/settings/api-key" target="_blank" rel="noopener noreferrer">Ustawienia Pl@ntNet</a></p><p class="small muted">Nie dodawaj klucza do plików GitHub. Jeśli aplikacja jest otwarta jako lokalny plik, najpierw uruchom ją przez GitHub Pages.</p></details>'+(plantnetKey?btn('Usuń zapisany klucz','forgetKey','ghost wide','trash',state.apiChecking?'disabled':''):'')+'</div><div class="panel"><h2>Dane i kopia zapasowa</h2><p class="muted small">Kolekcja i historia są przechowywane w pamięci tego urządzenia. Eksport pozwala zachować kopię przed zmianą telefonu lub wyczyszczeniem przeglądarki.</p><div class="button-row">'+btn('Eksportuj JSON','export','secondary','download')+btn('Wczytaj kopię','import','ghost','upload')+'</div></div><div class="panel"><h2>Instalacja PWA</h2><p class="muted small">Na Androidzie użyj menu przeglądarki Chrome → „Dodaj do ekranu głównego” / „Zainstaluj aplikację”. Na iOS: Safari → Udostępnij → „Do ekranu początkowego”.</p>'+(state.install?btn('Zainstaluj aplikację','install','primary','download'):'')+'<p class="small muted">Po pierwszym wczytaniu większość funkcji lokalnych działa offline; analiza zdjęć wymaga internetu.</p></div><p class="footer-text">RoślinJa v1009 • Wersja testowa</p>'}
const pages={home,scan,diseases,plants,calendar,history,settings};
function render(){const root=$('#app');root.innerHTML=(pages[state.page]||home)();hydrate();$$('.bottom [data-page]').forEach(b=>{b.classList.toggle('active',b.dataset.page===(state.page==='diseases'?'scan':state.page));if(b.dataset.page===(state.page==='diseases'?'scan':state.page))b.setAttribute('aria-current','page');else b.removeAttribute('aria-current')})}
function go(p){if(!pages[p])return;state.page=p;render();window.scrollTo(0,0)}
function reset(mode='plant'){if(state.busy||state.preparing){toast('Poczekaj na zakończenie analizy.');return false}state.mode='plant';state.photos=[];state.healthPhotos=[];state.healthTarget=null;state.healthForced=false;state.result=null;state.error='';go('scan');return true}
async function preparePhoto(file){
 if(!file.type.startsWith('image/')&&file.type!=='')throw Error('Wybierz plik graficzny.');
 if(file.size>35*1024*1024)throw Error('Plik jest zbyt duży (maks. 35 MB).');
 const url=URL.createObjectURL(file);
 try{
  const img=new Image();
  await new Promise((resolve,reject)=>{img.onload=resolve;img.onerror=()=>reject(Error('Nie udało się odczytać zdjęcia.'));img.src=url});
  if(!img.naturalWidth||!img.naturalHeight)throw Error('Nieprawidłowy obraz.');
  function encode(max,quality){const scale=Math.min(1,max/Math.max(img.naturalWidth,img.naturalHeight)),canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(img.naturalWidth*scale));canvas.height=Math.max(1,Math.round(img.naturalHeight*scale));const ctx=canvas.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(img,0,0,canvas.width,canvas.height);const data=canvas.toDataURL('image/jpeg',quality);canvas.width=canvas.height=1;if(!pic(data))throw Error('Nie udało się przygotować obrazu.');return data}
  return {image:encode(1600,.90),thumb:encode(420,.72)};
 }finally{URL.revokeObjectURL(url)}
}
async function handlePhotos(input,health=false){
 const files=Array.from(input.files);input.value='';if(!files.length||state.busy||state.preparing)return;
 const r=state.result;if(health&&(!r||state.page!=='diseases'))return;
 if(health&&state.healthTarget!==r.id){state.healthPhotos=[];state.healthTarget=r.id;state.healthForced=false;}
 const photos=health?state.healthPhotos:state.photos;
 state.preparing=true;state.error='';render();
 try{const available=Math.max(0,5-photos.length);if(files.length>available)toast('Można dodać maksymalnie pięć zdjęć.');
  for(const file of files.slice(0,available)){try{const p=await preparePhoto(file);if(health&&state.result!==r)break;photos.push(p);}catch{const msg='Nie udało się wczytać zdjęcia. Użyj JPG, PNG lub WebP.';if(health)toast(msg);else state.error=msg;}}
 }finally{state.preparing=false;if(!health)go('scan');else render()}
}
function saveAnalysis(r){const next=[r,...state.history.filter(x=>x.id!==r.id)].slice(0,20);if(write('history',next))state.history=next;}
function updateQuota(raw){
 const remaining=Number.isFinite(raw.remaining)?raw.remaining:Object.values(raw.checks||{}).some(c=>c.http===429)?0:null;
 if(remaining!==null)state.quota={day:new Date().toISOString().slice(0,10),remaining,total:state.quota?.total??null};
 return remaining;
}
function progress(field){state.stage=field==='species'?'Rozpoznaję gatunek…':'Rozpoznaję choroby i szkodniki…';if(state.page==='scan'||state.page==='diseases')render();}
async function analyze(){
 if(state.busy||state.preparing||!state.photos.length)return;
 if(!plantnetKey){toast('Podłącz najpierw klucz Pl@ntNet. Choroby możesz sprawdzić również bez API.');go('settings');return}
 if(!state.settings.consent){toast('Zapisz klucz API i potwierdź dostęp.');go('settings');return}
 if(navigator.onLine===false){state.error='Brak internetu. Połącz się z siecią i spróbuj ponownie.';render();return}
 state.busy=true;state.error='';const mode='plant',photos=state.photos.slice(),key=plantnetKey;render();
 try{
  const raw=await PlantNet.analyze(key,photos.map(p=>p.image),mode,undefined,{onProgress:progress});
  const r={id:uid(),demo:false,at:new Date().toISOString(),mode,photo:photos[0].thumb,healthPhoto:mode!=='plant'?photos[0].thumb:'',source:'plantnet',species:raw.species,disease:raw.disease,checks:raw.checks,issues:raw.issues,quotaRemaining:updateQuota(raw)};
  state.result=r;state.healthTarget=r.id;state.healthPhotos=[];state.healthForced=false;
  if(raw.completed>0)saveAnalysis(r);
  go('scan');enrichResult(r);
 }catch(e){state.error='Analiza nie powiodła się. Spróbuj ponownie.';go('scan')}
 finally{state.busy=false;state.stage='';render()}
}
async function retryHealth(){
 const r=state.result;if(state.busy||state.preparing||!r||state.page!=='diseases')return;
 const chosen=healthPhotosFor(r),photos=(chosen.length?chosen:originalHealthPhotos(r)).slice();
 if(!photos.length)return;
 if(!plantnetKey||!state.settings.consent){toast('Podłącz klucz API Pl@ntNet w ustawieniach.');go('settings');return}
 if(navigator.onLine===false){toast('Brak internetu.');return}
 state.busy=true;state.stage='Rozpoznaję choroby i szkodniki…';render();
 try{
  const raw=await PlantNet.analyze(plantnetKey,photos.map(p=>p.image),'health',undefined,{noReject:state.healthTarget===r.id&&state.healthForced,onProgress:progress});
  r.source='plantnet';r.checks={...r.checks,disease:raw.checks.disease};r.disease=raw.disease;r.healthPhoto=photos[0].thumb;if(!r.photo&&!r.species?.length)r.photo=r.healthPhoto;r.healthAnalyzedAt=new Date().toISOString();r.mode=r.species?.length?'both':'health';
  r.issues=[...(r.checks.species?.error?['Rozpoznawanie gatunku: '+r.checks.species.error]:[]),...raw.issues];
  const remaining=updateQuota(raw);if(remaining!==null)r.quotaRemaining=remaining;
  if(raw.completed>0||state.history.some(x=>x.id===r.id))saveAnalysis(r);
  if(state.result===r){state.healthForced=false;toast(raw.disease.length?'Zaktualizowano sugestie chorób.':'Zakończono badanie. Sprawdź komunikat modelu.');}
 }catch{toast('Nie udało się przeprowadzić badania. Spróbuj ponownie.')}
 finally{state.busy=false;state.stage='';render();if(state.page==='diseases'&&state.result===r)$('#plantHealth')?.scrollIntoView?.({behavior:'smooth',block:'start'});}
}
async function refreshApp(){
 if(state.busy||state.preparing||state.apiChecking)return;
 if('serviceWorker' in navigator){try{const reg=await navigator.serviceWorker.getRegistration();if(reg)await reg.update()}catch{}}
 location.reload();
}
async function checkPlantNet(key){
 state.apiChecking=true;state.apiStatus='';state.quota=null;state.pendingKey=key;render();
 const c=new AbortController(),timer=setTimeout(()=>c.abort(),20000);let success=false;
 try{
  state.quota=await PlantNet.quota(key,c.signal);
  savePlantNetKey(key,true);state.settings={consent:true,remember:true};write('plantnet-settings',state.settings);
  state.pendingKey=null;state.apiStatus='Połączono z Pl@ntNet. Możesz rozpoznawać rośliny.';toast('Połączono! Klucz zapisany.');success=true
 }catch(e){state.apiStatus=e.name==='AbortError'?'Przekroczono czas sprawdzania połączenia.':String(e.message||'Nie udało się połączyć.')}
 finally{clearTimeout(timer);state.apiChecking=false;if(success)go('scan');else render()}
}
function savePlantNetKey(key,remember){
 plantnetKey=key;
 try{sessionStorage.removeItem('roslinja:plantnet-session');localStorage.removeItem('roslinja:plantnet-key');if(key){sessionStorage.setItem('roslinja:plantnet-session',key);if(remember)localStorage.setItem('roslinja:plantnet-key',key)}return true}
 catch{toast('Klucz pozostanie tylko w pamięci otwartej aplikacji.');return false}
}
function showDialog(title,html){const d=$('#dialog');d.innerHTML='<div class="dialog-top"><h2>'+esc(title)+'</h2><button class="icon-btn" data-action="closeDialog" aria-label="Zamknij">'+icon('close')+'</button></div>'+html;if(!d.open)d.showModal()}
function editPlant(p=null,r=null){const s=r?.species?.[0];const plant=p||{id:'',name:s?common(s):'',scientific:s?.name||'',next:'',interval:7,notes:'',photo:r?.photo||'',care:r?careName(s,r):{},knowledge:r?.knowledge,demo:!!r?.demo};showDialog(p?'Edytuj roślinę':'Dodaj roślinę','<form id="plantForm"><label class="field"><span>Nazwa rośliny</span><input name="name" required maxlength="100" value="'+esc(plant.name)+'" placeholder="Np. monstera"></label><label class="field"><span>Nazwa łacińska (opcjonalnie)</span><input name="scientific" maxlength="100" value="'+esc(plant.scientific)+'"></label><label class="field"><span>Data następnego podlewania (opcjonalnie)</span><input name="next" type="date" value="'+esc(plant.next)+'"></label><label class="field"><span>Powtarzaj co (dni)</span><input name="interval" required type="number" min="1" max="365" value="'+Math.max(1,Number(plant.interval)||7)+'"><small>Ustal samodzielnie właściwą częstotliwość dla tej rośliny.</small></label><label class="field"><span>Notatki</span><textarea name="notes" maxlength="1000" placeholder="Stanowisko, obserwacje…">'+esc(plant.notes)+'</textarea></label><button type="submit" class="primary wide">Zapisz roślinę</button></form>');$('#plantForm').addEventListener('submit',e=>{e.preventDefault();const f=new FormData(e.target);const name=String(f.get('name')).trim();if(!name){toast('Wpisz nazwę rośliny.');return}const next={...plant,id:plant.id||uid(),name,scientific:String(f.get('scientific')).trim(),next:String(f.get('next')),interval:Math.min(365,Math.max(1,Number(f.get('interval'))||7)),notes:String(f.get('notes')).trim()};if(next.scientific!==plant.scientific){next.care={};delete next.knowledge;}else if(r?.knowledge){next.knowledge=r.knowledge;}const arr=p?state.plants.map(x=>x.id===p.id?next:x):[next,...state.plants];if(write('plants',arr)){state.plants=arr;$('#dialog').close();go('plants');toast('Roślina zapisana')}})}
function plantDetail(p){showDialog(p.name,(pic(p.photo)?'<img alt="'+esc(p.name)+'" src="'+p.photo+'" style="max-height:220px;width:100%;object-fit:cover;border-radius:14px">':'')+(p.demo?'<p><span class="badge badge-demo">PRZYKŁAD</span></p>':'')+'<p><i>'+esc(p.scientific)+'</i></p><p><strong>Następne podlewanie:</strong> '+esc(niceDate(p.next))+'</p>'+(p.last?'<p><strong>Ostatnie podlewanie:</strong> '+esc(niceDate(p.last))+'</p>':'')+(p.notes?'<p>'+esc(p.notes)+'</p>':'')+(p.scientific||Object.keys(p.care||{}).length?'<div id="collectionKnowledge" data-plant="'+esc(p.id)+'">'+plantKnowledgeHTML(p)+'</div>':'')+'<div class="button-row">'+btn('Edytuj','editPlant','secondary','edit','data-id="'+esc(p.id)+'"')+btn('Usuń','deletePlant','danger','trash','data-id="'+esc(p.id)+'"')+'</div>');enrichPlant(p)}
function updatePlants(arr){if(write('plants',arr)){state.plants=arr;render();return true}return false}
function backup(){const data=JSON.stringify({format:'roslinja-backup-v1',exportedAt:new Date().toISOString(),plants:state.plants,history:state.history},null,2);const u=URL.createObjectURL(new Blob([data],{type:'application/json'}));const a=document.createElement('a');a.href=u;a.download='RoslinJa_kopia_'+localDay(new Date())+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(u),1000)}
function validBackup(d){return d?.format==='roslinja-backup-v1'&&Array.isArray(d.plants)&&Array.isArray(d.history)&&d.plants.every(p=>p&&typeof p.id==='string'&&typeof p.name==='string'&&(!p.next||/^\d{4}-\d{2}-\d{2}$/.test(p.next)))&&d.history.every(r=>r&&typeof r.id==='string'&&Array.isArray(r.species)&&Array.isArray(r.disease))}
function mergeBackup(d){const merge=(a,b)=>[...new Map([...a,...b].map(x=>[x.id,x])).values()];const plants=merge(state.plants,d.plants),hist=merge(state.history,d.history).slice(0,20);const oldP=state.plants;if(!write('plants',plants))return;if(!write('history',hist)){write('plants',oldP);return}state.plants=plants;state.history=hist;toast('Kopia została wczytana.');render()}
function findPlant(id){return state.plants.find(x=>x.id===id)}
document.addEventListener('click',async e=>{const b=e.target.closest('button[data-page],button[data-action]');if(!b||b.disabled)return;if(b.dataset.page){if(state.busy||state.preparing){toast('Poczekaj na zakończenie badania.');return}go(b.dataset.page);return}const a=b.dataset.action,id=b.dataset.id,p=findPlant(id);switch(a){case'quick':if(reset('both'))$('#camera').click();break;case'identify':reset('plant');break;case'health':if(reset('plant'))openHealthPage();break;case'reset':reset(state.mode);break;case'camera':$('#camera').click();break;case'gallery':$('#gallery').click();break;case'removePhoto':state.photos.splice(Number(b.dataset.i),1);render();break;case'analyze':analyze();break;case'openHealth':openHealthPage();break;case'backHealth':backHealth();break;case'healthOriginal':if(!state.busy&&!state.preparing){state.healthPhotos=[];state.healthForced=false;render()}break;case'healthCamera':$('#healthCamera').click();break;case'healthGallery':$('#healthGallery').click();break;case'healthRemove':if(!state.busy&&!state.preparing&&state.result?.id===state.healthTarget){state.healthPhotos.splice(Number(b.dataset.i),1);render()}break;case'healthAnalyze':retryHealth();break;case'refreshApp':refreshApp();break;case'webDisease':openWebDiagnosis();break;case'webApply':applyWebDiagnosis();break;case'webDownloadPhoto':downloadWebPhoto();break;case'exportActivation':exportActivation();break;case'importActivation':if(!state.busy&&!state.apiChecking)$('#activationFile').click();break;case'copyOrigin':try{await navigator.clipboard.writeText(location.origin);toast('Adres skopiowany.')}catch{toast('Skopiuj wyświetlony adres ręcznie.')}break;case'forgetKey':if(!state.busy&&!state.apiChecking){savePlantNetKey('',false);state.pendingKey=null;state.settings={consent:false,remember:false};write('plantnet-settings',state.settings);state.quota=null;state.apiStatus='Klucz usunięto z tego urządzenia.';render()}break;case'demo':state.result={...demo,mode:state.mode};render();window.scrollTo(0,0);break;case'plants':case'calendar':case'settings':go(a);break;case'addPlant':editPlant();break;case'saveResult':editPlant(null,state.result);break;case'editPlant':if(p)editPlant(p);break;case'plantDetail':if(p)plantDetail(p);break;case'closeDialog':$('#dialog').close();break;case'deletePlant':if(p&&confirm('Usunąć roślinę „'+p.name+'”?')){if(updatePlants(state.plants.filter(x=>x.id!==id))){$('#dialog').close();toast('Roślina usunięta.')}}break;case'water':if(p){const day=localDay(new Date());if(updatePlants(state.plants.map(x=>x.id===id?{...x,last:day,next:addDays(day,Math.min(365,Math.max(1,Number(x.interval)||7)))}:x)))toast('Podlewanie zapisane. Kolejny termin został wyznaczony.')}break;case'historyDetail':{if(state.busy||state.preparing)break;const r=state.history.find(x=>x.id===id);if(r){state.result=r;state.healthTarget=r.id;state.healthPhotos=[];state.healthForced=false;go(r.species?.length||r.mode==='plant'?'scan':'diseases');enrichResult(r)}break}case'retryKnowledge':if(state.result)enrichResult(state.result,true);break;case'retryPlantKnowledge':if(p)enrichPlant(p,true);break;case'deleteHistory':if(confirm('Usunąć tę analizę z historii?')){const arr=state.history.filter(x=>x.id!==id);if(write('history',arr)){state.history=arr;render();toast('Analiza usunięta.')}}break;case'export':backup();break;case'import':$('#import').click();break;case'install':if(state.install){await state.install.prompt();state.install=null;render()}break}});
document.addEventListener('submit',e=>{
 if(e.target.id!=='apiForm')return;e.preventDefault();
 if(state.apiChecking||state.busy){toast('Poczekaj na zakończenie operacji.');return}
 const f=new FormData(e.target),key=String(f.get('key')||'').trim();
 if(!key||/\s/.test(key)||key.length>500){toast('Wklej prawidłowy klucz API Pl@ntNet.');return}
 checkPlantNet(key)
});
function invalidateWebMatches(w){
 w.changed=true;const old=$('.web-local');if(old)old.innerHTML='<p class="small muted">Zmieniono objawy. Kliknij ponownie „Sprawdź możliwe przyczyny”, aby odświeżyć dopasowanie.</p>';
}
document.addEventListener('change',e=>{
 if(e.target.id==='healthForced'&&state.result&&state.page==='diseases'){if(state.healthTarget!==state.result.id){state.healthTarget=state.result.id;state.healthPhotos=[];}state.healthForced=e.target.checked;return}
 if(!e.target.classList?.contains('symptom-input')||!state.result)return;
 const w=ensureWebDiagnosis(state.result),id=e.target.value;if(!PlantDiagnosis.label(id))return;
 w.selected=e.target.checked?[...new Set([...w.selected,id])]:w.selected.filter(x=>x!==id);invalidateWebMatches(w);
 const g=e.target.closest('details');const count=g?.querySelector('summary span');if(count){const all=g.querySelectorAll('input.symptom-input');count.textContent=Array.from(all).filter(x=>x.checked).length+'/'+all.length;}
 updateWebLinks();
});
document.addEventListener('input',e=>{
 if(!state.result||!['webPlant','webNotes'].includes(e.target.id))return;const w=ensureWebDiagnosis(state.result);
 if(e.target.id==='webPlant')w.plant=String(e.target.value||'').slice(0,120);else w.notes=String(e.target.value||'').slice(0,220);
 invalidateWebMatches(w);updateWebLinks();
});
$('#healthCamera').addEventListener('change',()=>handlePhotos($('#healthCamera'),true));$('#healthGallery').addEventListener('change',()=>handlePhotos($('#healthGallery'),true));
$('#camera').addEventListener('change',()=>handlePhotos($('#camera')));$('#gallery').addEventListener('change',()=>handlePhotos($('#gallery')));$('#import').addEventListener('change',async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;try{if(f.size>10*1024*1024)throw Error();const d=JSON.parse(await f.text());if(!validBackup(d))throw Error();if(confirm('Wczytać '+d.plants.length+' roślin i '+d.history.length+' analiz? Kopia zostanie połączona z obecnymi danymi.'))mergeBackup(d)}catch{toast('Nieprawidłowy plik kopii zapasowej.')}});
$('#activationFile').addEventListener('change',async e=>{const f=e.target.files[0];e.target.value='';if(f)await importActivationFile(f)});
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();state.install=e;if(state.page==='settings')render()});window.addEventListener('appinstalled',()=>{state.install=null;toast('Aplikacja zainstalowana.')});
if('serviceWorker'in navigator&&location.protocol!=='file:')window.addEventListener('load',()=>navigator.serviceWorker.register('./sw.js').catch(()=>{}));render();
