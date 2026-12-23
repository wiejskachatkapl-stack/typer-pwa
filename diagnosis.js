'use strict';
// Hand-written differential symptom guide. No image inference, API call, or search scraping.
const PlantDiagnosis=(()=>{
 const symptoms=[
  ['white_powder','Biały, mączysty nalot','Biały nalot'],
  ['gray_fuzz','Szary, puszysty nalot / pleśń','Szara pleśń'],
  ['brown_spots','Brązowe lub czarne plamy','Brązowe czarne plamy'],
  ['yellow_halo','Plamy z żółtą obwódką','Plamy z żółtą obwódką'],
  ['orange_pustules','Pomarańczowe lub rdzawe wypukłe krostki','Rdzawe krostki'],
  ['watery','Wodniste, miękkie plamy','Wodniste miękkie plamy'],
  ['angular','Kanciaste plamy ograniczone nerwami','Kanciaste plamy'],
  ['bottom_mold','Nalot na spodzie liści','Nalot pod liściem'],
  ['yellow','Żółknące liście','Żółknięcie liści'],
  ['veins_green','Żółta blaszka, zielone nerwy','Chloroza zielone nerwy'],
  ['dry_tips','Suche brązowe końcówki / brzegi','Suche brązowe końcówki'],
  ['wilting','Więdnięcie i opadanie liści','Więdnięcie'],
  ['wet_soil','Ziemia długo mokra / woda w osłonce','Mokre podłoże'],
  ['dry_soil','Podłoże bardzo suche','Suche podłoże'],
  ['dark_roots','Ciemne, miękkie korzenie','Miękkie brązowe korzenie'],
  ['sun_exposed','Jasne, suche plamy od strony okna / słońca','Poparzenia słoneczne'],
  ['webbing','Drobna pajęczynka na liściach','Pajęczynka przędziorki'],
  ['speckles','Mnóstwo drobnych jasnych punktów','Jasne punkty na liściach'],
  ['silver','Srebrzyste smugi i czarne kropki','Srebrzyste smugi czarne kropki'],
  ['cotton','Białe kłaczki przypominające watę','Białe kłaczki'],
  ['scales','Nieruchome brązowe lub jasne tarczki','Tarczki na liściu'],
  ['sticky','Lepka wydzielina na liściach','Lepka spadź'],
  ['aphids','Skupiska małych owadów na pędach','Owady na pędach'],
  ['whiteflies','Małe białe owady odlatują przy dotknięciu','Białe latające owady'],
  ['holes','Dziury i wygryzione brzegi','Dziury w liściach'],
  ['mosaic','Mozaika jasnych i ciemnych pól','Mozaika liści'],
  ['curl','Zwijanie lub deformacja młodych liści','Deformacja liści'],
  ['rapid','Zmiany bardzo szybko się rozprzestrzeniają','Szybkie zamieranie'],
 ];
 const dictionary=Object.fromEntries(symptoms.map(x=>[x[0],x]));
 const common='https://www.rhs.org.uk/plants/types/houseplants/how-to-help-a-poorly-houseplant';
 const uc='https://ipm.ucanr.edu/home-and-landscape/houseplant-problems/';
 const umd='https://www.extension.umd.edu/resource/diagnose-indoor-plant-problems';
 const list=[];
 function add(id,name,kind,primary,secondary,description,check,action,prevention,source,en,hosts=[]){
  list.push({id,name,kind,primary,secondary,description,check,action,prevention,source,en,hosts});
 }
 add('mildew','Mączniak prawdziwy','Choroba grzybowa',['white_powder'],['curl','yellow','brown_spots'],
 'Przy wielu gatunkach może wystąpić narastający, jasny, pylisty nalot. Odróżnij go od osadu mineralnego i skupisk owadów.',
 'Sprawdź, czy jasne plamy stopniowo powiększają się i czy są też na pędach lub spodzie liści.',
 'Odsuń porażoną roślinę od innych, zapewnij przewiew i właściwą wilgotność gleby. Przy małym porażeniu ostrożnie usuń mocno zaatakowane części, jeśli roślina to znosi.',
 'Zadbaj o odstępy, przewietrzanie i podlewanie dostosowane do gatunku.','https://www.rhs.org.uk/disease/powdery-mildews','powdery mildew');
 add('botrytis','Szara pleśń (Botrytis)','Choroba grzybowa',['gray_fuzz'],['watery','rapid','brown_spots'],
 'Puszysty szarobrązowy nalot na zamierających tkankach może oznaczać porażenie grzybem, szczególnie przy dużej wilgotności.',
 'Sprawdź, czy nalot występuje na gnijących kwiatach, liściach, łodygach albo owocach.',
 'Oddziel porażony okaz, usuń gnijące części bez rozsiewania nalotu i oczyść narzędzia. Popraw wymianę powietrza.',
 'Unikaj zastoin wilgotnego powietrza i długiego zwilżania liści.','https://www.rhs.org.uk/disease/grey-mould','botrytis grey mould');
 add('rust','Rdza roślin','Choroba grzybowa',['orange_pustules'],['yellow','brown_spots'],
 'Wypukłe, pylące skupiska zarodników mogą mieć rdzawą, żółtą albo brunatną barwę. Poszczególne rdze atakują różne rośliny.',
 'Obejrzyj obie powierzchnie liścia i sprawdź, czy krostki pozostawiają kolorowy pył.',
 'Usuń silnie porażone liście, jeśli jest to możliwe bez nadmiernego osłabienia rośliny; oczyść narzędzia i obserwuj nowe przyrosty.',
 'Zapewnij odpowiedni rozstaw i przewiew; wybieraj odmiany odporne, kiedy są dostępne.','https://www.rhs.org.uk/disease/rust-diseases','rust disease');
 add('leafspot','Plamistość liści (możliwa infekcja)','Choroba lub uszkodzenie fizjologiczne',['brown_spots','yellow_halo'],['watery','rapid','yellow'],
 'Ciemne plamy, czasem z żółtą obwódką, mogą powstawać na skutek infekcji grzybowej lub bakteryjnej. Fotografia sama nie pozwala ich pewnie rozróżnić.',
 'Zwróć uwagę na kształt i obwódkę plam, wodnistość tkanek oraz to, czy zmiany pojawiają się także na nowych liściach. Sprawdź również podlewanie i temperaturę.',
 'Oddziel objawową roślinę, unikaj rozchlapywania wody, popraw przewiew. Nie stosuj preparatu przed ustaleniem dokładnej przyczyny.',
 'Kontroluj wilgotność, higienę narzędzi i stan nowych roślin.',common,'leaf spot fungal bacterial');
 add('downy','Mączniak rzekomy','Możliwa choroba infekcyjna',['angular','bottom_mold'],['yellow_halo','yellow','rapid'],
 'U części roślin kanciaste przebarwienia powierzchni liścia i nalot pod nim mogą wskazywać na mączniaka rzekomego. Zakres zależy od gatunku.',
 'Sprawdź, czy plamy ograniczają nerwy i czy jasny lub szarawy nalot występuje dokładnie pod plamą.',
 'Ogranicz zwilżanie liści, popraw przewiew i skorzystaj z poradnika dla konkretnego gatunku.',
 'Unikaj nadmiernego zagęszczenia roślin i długotrwałego zwilżenia liści.','https://www.rhs.org.uk/disease/grapevine-diseases','downy mildew',['vitis','cucumis','cucurbita','rosa','impatiens','ocimum','brassica','winorośl','ogórek','dynia','róża','bazylia']);
 add('rootrot','Przelanie / uszkodzenie lub zgnilizna korzeni','Podłoże i możliwa choroba',['wet_soil','dark_roots'],['wilting','yellow','watery','rapid'],
 'Nawet mokra roślina może więdnąć, gdy niedotlenione lub chore korzenie nie pobierają wody. Różne patogeny powodują podobne objawy.',
 'Sprawdź odpływ z doniczki; zdrowe korzenie zwykle są jędrne, natomiast uszkodzone mogą być miękkie i ciemne. Nie oceniaj zdrowia na podstawie samego koloru.',
 'Wylej stojącą wodę i sprawdź wymagania gatunku. Jeśli korzenie gniją, skonsultuj właściwe przycięcie uszkodzeń i przesadzenie do odpowiedniej mieszanki.',
 'Podlewaj według rzeczywistej wilgotności i potrzeb gatunku, nie sztywnego kalendarza.',umd,'overwatering root rot');
 add('drought','Przesuszenie podłoża','Pielęgnacja',['dry_soil'],['wilting','dry_tips','yellow','curl'],
 'Gdy podłoże nadmiernie wysycha, część roślin traci jędrność lub ma zaschnięte brzegi liści.',
 'Sprawdź wilgotność głębiej w bryle i upewnij się, że gatunek rzeczywiście wymaga częstszego podlewania.',
 'Podlej zgodnie z wymaganiami gatunku, umożliwiając odpływ nadmiaru. Nie przechodź nagle do ciągłego zalewania.',
 'Kontroluj tempo wysychania zależnie od pory roku, temperatury i rozmiaru donicy.',uc,'underwatering dry soil');
 add('air','Suche powietrze / sól w podłożu','Pielęgnacja',['dry_tips'],['yellow','curl'],
 'Czarne lub brązowe końcówki często wynikają z warunków uprawy, takich jak suche powietrze, zasolenie, błędne podlewanie lub przeciąg.',
 'Sprawdź wilgotność gleby, odległość od grzejnika, osad mineralny i dotychczasowe nawożenie.',
 'Dostosuj wodę, nawóz i stanowisko do gatunku. Unikaj dodatkowego nawożenia bez ustalenia przyczyny.',
 'Nie przekraczaj zaleceń nawozu i nie stawiaj wrażliwych roślin przy gorącym nawiewie.',uc,'brown leaf tips salt low humidity');
 add('sun','Oparzenie słoneczne / stres cieplny','Pielęgnacja',['sun_exposed'],['dry_tips','brown_spots','yellow'],
 'Jasne lub suche plamy po stronie wystawionej na intensywne światło mogą być wynikiem zbyt szybkiego przeniesienia rośliny do silnego słońca.',
 'Sprawdź, czy objawy są ograniczone do najbardziej oświetlonej części i pojawiły się po zmianie stanowiska.',
 'Przenieś roślinę w wymagane dla gatunku warunki i przyzwyczajaj stopniowo do mocniejszego światła.',
 'Unikaj gwałtownych zmian nasłonecznienia i temperatury.','https://www.rhs.org.uk/prevention-protection/leaf-damage-on-houseplants','sunburn leaf scorch');
 add('nutrition','Chloroza / możliwe zaburzenia odżywiania','Pielęgnacja',['veins_green'],['yellow','wilting'],
 'Żółknięcie z pozostającymi zielonymi nerwami może mieć związek z dostępnością składników. Uszkodzone korzenie, pH, chłód i podlewanie też wpływają na wygląd.',
 'Sprawdź, czy objawy zaczynają się na młodych czy starszych liściach; oceń odpływ i wymagane pH gleby.',
 'Najpierw wyklucz błędy wodne i problemy korzeni. Dobierz ewentualne nawożenie po ustaleniu przyczyny.',
 'Utrzymuj właściwe dla gatunku pH, podłoże i dawkowanie nawozu.','https://www.rhs.org.uk/prevention-protection/nutrient-deficiencies','chlorosis nutrient deficiency');
 add('spidermite','Przędziorki','Szkodniki',['webbing','speckles'],['yellow','dry_tips','curl'],
 'Drobne roztocza wysysają sok, powodując punktowe, jasne uszkodzenia. Przy większym nasileniu może pojawić się cienka pajęczynka.',
 'Obejrzyj spód liści lupą; potrząśnij liściem nad jasną kartką. Sama pajęczyna nie dowodzi obecności przędziorków.',
 'Odizoluj roślinę doniczkową, delikatnie oczyść powierzchnie liści, jeśli gatunek to znosi, i kontroluj sąsiednie okazy.',
 'Sprawdzaj regularnie spód liści, szczególnie w ciepłych i suchych miejscach.','https://www.rhs.org.uk/biodiversity/glasshouse-red-spider-mite','spider mite');
 add('thrips','Wciornastki','Szkodniki',['silver'],['speckles','curl','yellow'],
 'Żerowanie niektórych wciornastków pozostawia srebrzyste lub jasne uszkodzenia, czasem z ciemnymi drobnymi śladami.',
 'Sprawdź młode liście, kwiaty i zagłębienia. Obejrzyj roślinę lupą pod kątem wąskich, ruchliwych owadów.',
 'Oddziel podejrzany okaz, usuń silnie uszkodzone części tylko gdy to zasadne i obserwuj nowe przyrosty.',
 'Kontroluj nowe rośliny i regularnie oglądaj delikatne młode części.','https://www.rhs.org.uk/biodiversity/thrips','thrips');
 add('mealybug','Wełnowce','Szkodniki',['cotton'],['sticky','yellow','curl'],
 'Białe woskowe skupiska, szczególnie przy rozgałęzieniach i ogonkach liści, mogą być koloniami wełnowców.',
 'Sprawdź, czy pod białym kłaczkiem widać owada i czy w pobliżu występuje lepka wydzielina.',
 'Odizoluj roślinę, a niewielkie skupiska usuń delikatnie mechanicznie; ponawiaj kontrolę ukrytych miejsc.',
 'Obejrzyj dokładnie nowe okazy i rośliny stojące w pobliżu.','https://www.rhs.org.uk/biodiversity/mealybug','mealybug');
 add('scale','Tarczniki i miseczniki','Szkodniki',['scales'],['sticky','yellow','cotton'],
 'Nieruchome małe wypukłości na łodygach i liściach mogą być osłonami czerwców. Niektóre wytwarzają spadź.',
 'Porównaj wypukłości z naturalnymi strukturami rośliny; obejrzyj nerwy, ogonki i spód liści.',
 'Odizoluj roślinę doniczkową; niewielką liczbę owadów można ostrożnie usunąć mechanicznie.',
 'Regularnie sprawdzaj łodygi i spód liści, zwłaszcza nowo zakupionych roślin.','https://www.rhs.org.uk/biodiversity/scale-insects','scale insects');
 add('aphid','Mszyce','Szkodniki',['aphids'],['sticky','curl','yellow'],
 'Kolonie drobnych miękkich owadów na młodych przyrostach mogą powodować deformację i lepkość liści.',
 'Poszukaj kolonii na pąkach, wierzchołkach pędów i spodzie liści.',
 'Niewielkie skupisko można ostrożnie usunąć ręcznie lub wodą, jeśli dany gatunek to znosi; w domu oddziel zakażony okaz.',
 'Monitoruj młode pędy, w ogrodzie chroń naturalnych wrogów mszyc.','https://www.rhs.org.uk/biodiversity/aphids','aphids');
 add('whitefly','Mączliki','Szkodniki',['whiteflies'],['sticky','yellow'],
 'Małe białe owady przebywające głównie pod liśćmi mogą żerować na roślinie i pozostawiać lepką wydzielinę.',
 'Delikatnie porusz liściem i sprawdź, czy odlatują drobne białe owady; obejrzyj spód liścia.',
 'Odizoluj roślinę doniczkową i sprawdź okazy obok; ogranicz przenoszenie owadów przy pielęgnacji.',
 'Kontroluj nowe rośliny, zwłaszcza uprawiane w osłonach.','https://www.rhs.org.uk/biodiversity/glasshouse-whitefly','whitefly');
 add('virus','Możliwe zakażenie wirusowe lub inna przyczyna mozaiki','Wymaga potwierdzenia',['mosaic'],['curl','yellow','rapid'],
 'Nieregularna mozaika lub deformacje mogą być związane z wirusem, ale również z odmianą, szkodnikami i stresem. Zdjęcie nie wystarcza do potwierdzenia.',
 'Porównaj z naturalnym ubarwieniem zdrowej rośliny tego gatunku, szukaj innych objawów i skonsultuj podejrzenie.',
 'Oddziel podejrzany okaz i nie rozmnażaj go do wyjaśnienia przyczyny; dezynfekuj narzędzia.',
 'Kupuj zdrowy materiał i kontroluj możliwe szkodniki przenoszące choroby.','https://www.rhs.org.uk/disease/plant-viruses','plant mosaic virus');
 add('blight','Zaraza ziemniaka (na pomidorze lub ziemniaku)','Możliwa choroba infekcyjna',['watery','rapid'],['brown_spots','bottom_mold','wilting'],
 'U pomidorów i ziemniaków szybko poszerzające się wodniste zmiany mogą sygnalizować zarazę. Pod liśćmi w wilgotnych warunkach bywa widoczny jasny nalot.',
 'Sprawdź łodygi, spód liści i owoce. Porównaj z poradnikiem gatunkowym, ponieważ inne choroby dają podobne objawy.',
 'Oddziel porażony materiał, nie roznoś zwilżonych części i skonsultuj szybkie rozpoznanie ze specjalistą ochrony roślin.',
 'Dbaj o przewiew i podlewaj u podstawy; wybieraj odmiany o większej odporności.','https://www.rhs.org.uk/disease/tomato-blight','potato tomato late blight',['solanum lycopersicum','solanum tuberosum','pomidor','ziemniak']);
 add('slugs','Ślimaki lub inne zwierzęta wygryzające liście','Możliwe żerowanie',['holes'],[],
 'Dziury i postrzępione brzegi mogą być efektem żerowania ślimaków, gąsienic lub innych zwierząt. Naturalne otwory niektórych roślin nie oznaczają choroby.',
 'Sprawdź, czy ubytki są świeże i nieregularne. Poszukaj śladów śluzu, odchodów lub zwierząt, także wieczorem i pod liśćmi.',
 'Zidentyfikuj sprawcę; przy małych uszkodzeniach najpierw obserwuj. Na młodych roślinach zastosuj odpowiednią fizyczną osłonę przed żerowaniem.',
 'Kontroluj regularnie wrażliwe młode przyrosty i miejsca ukrycia zwierząt.','https://www.rhs.org.uk/biodiversity/slugs-and-snails','leaf holes slugs caterpillars');
 // Generic symptoms only offer cautiously limited alternatives.
 function diagnose(selected,plant=''){
  const observed=new Set((Array.isArray(selected)?selected:[]).filter(s=>dictionary[s]));
  const n=String(plant||'').toLocaleLowerCase('pl');
  return list.map(x=>{
    const host=!x.hosts.length||x.hosts.some(h=>n.includes(h));
    if(!host)return null;
    const direct=x.primary.filter(s=>observed.has(s)),other=x.secondary.filter(s=>observed.has(s));
    if(!direct.length&&!other.length)return null;
    // Do not suggest pathogen from nonspecific symptoms alone.
    if(!direct.length&&x.kind!=='Pielęgnacja'&&x.id!=='rootrot')return null;
    if(!direct.length&&other.length<2)return null;
    return {...x,matches:[...direct,...other],direct:direct.length,weight:direct.length*4+other.length};
  }).filter(Boolean).sort((a,b)=>b.weight-a.weight||b.direct-a.direct||a.name.localeCompare(b.name,'pl')).slice(0,5);
 }
 function label(id){return dictionary[id]?.[1]||''}
 function searchTerms(selected){
  return (Array.isArray(selected)?selected:[]).map(id=>dictionary[id]?.[2]).filter(Boolean).slice(0,5).join(' ');
 }
 function query(plant,scientific,observed,notes,disease=''){
  return [String(plant||'').trim(),String(scientific||'').trim()!==String(plant||'').trim()?String(scientific||'').trim():'',String(disease||'').trim(),searchTerms(observed),String(notes||'').trim().slice(0,180),'choroby roślin objawy zwalczanie pielęgnacja'].filter(Boolean).join(' ').slice(0,500);
 }
 function searchUrl(q,images=false){
  const u=new URL('https://www.google.com/search');u.searchParams.set('q',String(q||'choroby roślin objawy'));u.searchParams.set('hl','pl');if(images)u.searchParams.set('tbm','isch');return u.href;
 }
 return {symptoms,diagnose,label,query,searchTerms,searchUrl,guide:id=>list.find(x=>x.id===id)||null,count:list.length};
})();
