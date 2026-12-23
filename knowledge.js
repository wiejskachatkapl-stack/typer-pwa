'use strict';
// Hand-written Polish cultivation notes. Profiles are matched by exact species or declared genus.
const PlantKnowledge=(()=>{
const profiles=[];
function add(names,label,desc,water,light,soil,temp,humidity,fert,repot,winter,extra,path){
 profiles.push({names:names.split('|'),label,desc,water,light,soil,temp,humidity,fert,repot,winter,extra,source:'https://www.rhs.org.uk/'+path});
}
add('monstera deliciosa','Monstera dziurawa','Tropikalne pnącze o dużych, sercowatych liściach. Z wiekiem liście wykształcają charakterystyczne otwory i wcięcia. W mieszkaniu dobrze rośnie przy podporze.',
'Podlewaj obficie, gdy górna część podłoża przeschnie; wylej wodę z osłonki.','Jasne, rozproszone światło. Unikaj palącego południowego słońca.','Przewiewna mieszanka do roślin zielonych z korą i perlitem; doniczka z odpływem.','Zwykle 18–24°C; bez zimnych przeciągów.','Umiarkowana do wyższej; trzymaj z dala od grzejnika.','Nawóz do roślin zielonych w okresie wzrostu, według etykiety.','Wiosną, gdy korzenie wypełnią doniczkę. Zapewnij podporę.','Mniej wody i nawozu przy wolniejszym wzroście.','Oczyszczaj liście z kurzu. Brak wcięć może wynikać z młodego wieku lub niedostatku światła.','plants/swiss-cheese-plants');
add('monstera adansonii','Monstera Adansona','Pnącze o cieńszych liściach z licznymi naturalnymi otworami. Może zwisać lub wspinać się po podporze.','Podlewaj po częściowym przeschnięciu podłoża. Nie zostawiaj w stojącej wodzie.','Rozproszone światło.','Lekka, przepuszczalna mieszanka z korą.','Ciepłe wnętrze, bez chłodnych przeciągów.','Woli umiarkowanie wilgotne powietrze.','W okresie aktywnego wzrostu.','Przesadź, gdy doniczka jest za mała; zapewnij palik.','Ogranicz podlewanie przy małym świetle.','Naturalne otwory liści nie są objawem choroby.','plants/swiss-cheese-plants');
add('epipremnum aureum|epipremnum pinnatum','Epipremnum','Wiecznie zielone pnącze uprawiane dla dekoracyjnych liści; rośnie zwisając lub wspinając się po podporze.','Pozwól przeschnąć wierzchnim 2 cm podłoża; nadmiar wody wylewaj.','Jasne światło bez ostrego słońca; znosi mniej światła.','Luźne, żyzne podłoże z odpływem.','Najlepiej ciepło, ok. 18–30°C.','Przeciętna wilgotność w domu, korzysta z wyższej.','Nawóz do zielonych roślin wiosną i latem.','Wiosną przy przerośniętej bryle; przycinaj długie pędy, aby się rozkrzewiały.','Podlewaj rzadziej przy słabym świetle.','Pędy z węzłem można ukorzeniać.','plants/epipremnum/growing-guide');
add('dracaena trifasciata|sansevieria trifasciata','Sansewieria (wężownica)','Roślina o sztywnych, pionowych liściach magazynujących wodę. Dobrze znosi okresy suszy.','Pozwól podłożu dobrze wyschnąć między podlewaniami. Unikaj wody w rozecie.','Jasne miejsce, także lekkie zacienienie.','Podłoże do sukulentów, bardzo dobry odpływ.','Zwykle 15–24°C.','Nie wymaga podwyższonej wilgotności.','Oszczędnie w okresie wzrostu.','Przesadź, kiedy kłącza wypełnią pojemnik; można dzielić kępy.','Bardzo oszczędne podlewanie, szczególnie w chłodzie.','Najczęstsze zagrożenie to gnicie po przelaniu.','plants/sansevieria/growing-guide');
add('spathiphyllum *','Skrzydłokwiat','Kępiasta roślina doniczkowa o ciemnozielonych liściach i białych pochwach kwiatostanowych.','Utrzymuj lekko wilgotne podłoże; podlej po lekkim przeschnięciu wierzchu.','Jasne rozproszone lub półcień; bez bezpośredniego letniego słońca.','Przepuszczalne podłoże do roślin doniczkowych.','Ciepło i stabilnie, bez przeciągów.','Lubi wilgotniejsze powietrze.','Umiarkowanie w okresie wzrostu.','Wiosną przy ciasnej doniczce; podział większych kęp.','Mniej wody przy powolnym wzroście, nie przesuszaj zupełnie.','Usuń przekwitłe kwiatostany.','plants/peace-lilies');
add('phalaenopsis *','Storczyk falenopsis','Epifityczny storczyk o mięsistych liściach i długo utrzymujących się kwiatach na pędach. Korzenie potrzebują powietrza.','Gdy korzenie bledną, a kora jest prawie sucha, namocz podłoże i dokładnie odsącz. Nie pozostawiaj wody w rozecie.','Jasno, bez ostrego letniego słońca.','Grube podłoże storczykowe na bazie kory, nie zwykła ziemia.','Ciepłe wnętrze; unikaj nagłych spadków.','Umiarkowana, z przewiewem.','Nawóz do storczyków w małych dawkach zgodnie z etykietą.','Po kwitnieniu, gdy kora się rozkłada lub roślina przerasta doniczkę.','Kontroluj wilgotność kory, podlewaj zależnie od tempa wysychania.','Zielone korzenie zwykle są nawodnione; nie ucinaj zdrowych korzeni powietrznych.','plants/phalaenopsis/growing-guide');
add('ficus elastica|ficus benjamina|ficus lyrata','Figowiec ozdobny','Tropikalny figowiec o ozdobnych liściach, zwykle uprawiany jako drzewko w doniczce.','Gdy wierzchnie ok. 2 cm ziemi wyschną, podlej i odsącz nadmiar.','Jasne rozproszone światło; unikaj nagłych zmian miejsca.','Żyzne, przepuszczalne podłoże do roślin pokojowych.','Stabilne ciepło; nie narażaj na chłód.','Umiarkowana do wyższej.','Wiosną i latem według etykiety.','Wiosną, gdy jest za ciasno; przycinaj według potrzeb.','Podlewaj mniej, zapewnij maksymalnie dużo światła.','Opadanie liści może być odpowiedzią na zmianę miejsca, przeciąg albo błędy podlewania.','plants/ornamental-figs');
add('dracaena marginata|dracaena reflexa|dracaena fragrans|dracaena deremensis','Dracena','Ozdobna roślina o pióropuszach wydłużonych liści, często na zdrewniałym pniu.','Podlewaj po przeschnięciu powierzchni. Przy wrażliwości na wodę stosuj deszczówkę lub wodę filtrowaną.','Światło rozproszone, bez palącego słońca.','Przepuszczalne podłoże doniczkowe.','Ciepłe warunki pokojowe, bez zimnych przeciągów.','Umiarkowana.','Nawóz do roślin zielonych w sezonie.','Przesadź po przerośnięciu doniczki; zbyt wysokie pędy można skrócić.','Ogranicz wodę i nawożenie.','Brązowe końce liści mogą wynikać z soli w podłożu lub przesuszenia.','plants/dracaena/how-to-grow-dracaena');
add('anthurium andraeanum|anthurium scherzerianum','Anturium','Tropikalna roślina o błyszczących liściach oraz barwnej pochwie otaczającej kolbowaty kwiatostan.','Podlewaj po lekkim przeschnięciu powierzchni, unikając przelania.','Jasne, rozproszone światło.','Luźne, lekko kwaśne, przewiewne podłoże z korą.','Ciepłe, stabilne warunki bez przeciągów.','Lubi podwyższoną wilgotność, przy dobrej cyrkulacji powietrza.','Rozcieńczony nawóz w sezonie, według instrukcji.','Wiosną do niewiele większej doniczki.','Ogranicz nawożenie, kontroluj przesychanie.','Usuwaj zasychające liście i stare kwiatostany.','plants/anthuriums/how-to-grow-anthuriums');
add('calathea *|goeppertia *','Kalatea (goeppertia)','Tropikalna roślina ceniona za wzorzyste liście; często zmienia ich ułożenie w rytmie dnia i nocy.','Utrzymuj lekko wilgotną ziemię, nie mokrą. Woda miękka lub filtrowana jest korzystna.','Rozproszone światło, nie ostre słońce.','Lekka mieszanka zatrzymująca trochę wilgoci, z odpływem.','Ciepłe, stabilne wnętrze.','Podwyższona wilgotność, bez zastoin powietrza.','Niewielkie dawki w okresie wzrostu.','Wiosną; większe kępy można podzielić.','Nie stawiaj przy grzejniku; podlewaj zależnie od wilgotności.','Zwijanie liści może wskazywać na przesuszenie lub stres, niekoniecznie chorobę.','plants/calathea');
add('chlorophytum comosum','Zielistka Sternberga','Odporna roślina o długich, łukowatych liściach i zwisających rozłogach z młodymi roślinkami.','Podlewaj po lekkim przeschnięciu powierzchni; pozwalaj wodzie odpłynąć.','Jasne rozproszone światło; toleruje słabsze.','Zwykłe luźne podłoże do roślin doniczkowych.','Typowa temperatura pokojowa.','Zwykle wystarcza wilgotność domowa.','Umiarkowanie wiosną i latem.','Kiedy korzenie ściskają doniczkę; rozmnóż z rozłogów.','Mniej wody, dużo światła.','Nie wystawiaj nagle na ostre letnie słońce.','plants/spider-plants');
add('aloe vera|aloe barbadensis','Aloes zwyczajny','Sukulent o grubych, lancetowatych liściach gromadzących wodę, tworzący rozetę.','Podlewaj po wyschnięciu podłoża, a następnie dokładnie odsącz.','Bardzo jasno, do słońca przyzwyczajaj stopniowo.','Mineralne, dobrze przepuszczalne podłoże do sukulentów.','Ciepło w sezonie; chroń przed mrozem.','Zwykłe suche powietrze.','Oszczędnie, nawozem dla sukulentów w okresie wzrostu.','Gdy roślina przerasta doniczkę; można oddzielać odrosty.','Bardzo ogranicz wodę przy chłodzie i słabym świetle.','Miękkie, przejrzyste liście mogą sygnalizować przelanie.','plants/aloe');
add('pelargonium *','Pelargonia','Popularna roślina kwitnąca do pojemników i na rabaty. Odmiany różnią się pokrojem oraz kształtem liści.','Podlewaj regularnie w sezonie, gdy wierzch ziemi przeschnie; unikaj zastoin.','Jasno, zwykle pełne słońce.','Przepuszczalne podłoże balkonowe z odpływem.','Nie toleruje mrozu; na zewnątrz po przymrozkach.','Naturalna, z dobrą wentylacją.','Nawóz do kwitnących według etykiety.','Wiosną; usuwaj przekwitłe kwiatostany.','Jeśli zimujesz, przechowuj jasno i bez mrozu, z ograniczonym podlewaniem.','Podlewaj ziemię, nie kwiaty.','plants/pelargonium/growing-guide');
add('rosa *','Róża','Ozdobny krzew o charakterystycznych kwiatach; występują formy rabatowe, pnące, parkowe i miniaturowe.','Podlewaj głęboko przy suszy, u podstawy krzewu; donice sprawdzaj częściej.','Słonecznie i przewiewnie.','Żyzna ziemia, utrzymująca wilgoć, ale z odpływem.','Uprawa na zewnątrz; odporność zależy od odmiany.','Nie utrzymuj długo mokrych liści.','Kompost lub nawóz do róż w okresie wzrostu.','Częstotliwość cięcia zależy od grupy; usuń martwe i chore pędy.','Zabezpiecz wrażliwe odmiany i korzenie w pojemnikach przed mrozem.','Ściółka pomaga utrzymać wilgoć.','plants/roses/growing-guide');
add('hydrangea macrophylla|hydrangea paniculata|hydrangea arborescens|hydrangea serrata|hydrangea quercifolia','Hortensja krzewiasta','Krzew ozdobny o okazałych kwiatostanach. Wielkość i kształt zależą od gatunku oraz odmiany.','Utrzymuj równomierną wilgoć, zwłaszcza w upały, bez zalewania.','Półcień; słońce przy odpowiedniej wilgotności.','Próchniczna wilgotna ziemia z dobrym odpływem.','Uprawa ogrodowa; mrozoodporność zależy od gatunku.','Ściółkuj glebę, nie dopuszczaj do długiego przesuszenia.','Umiarkowanie, najlepiej wiosną.','Nie tnij wszystkich gatunków tak samo: ogrodowa często kwitnie na ubiegłorocznych pędach, bukietowa na tegorocznych.','Chroń wrażliwe pąki i korzenie pojemnikowych odmian.','Kolor niebieski u niektórych odmian zależy m.in. od dostępności glinu w kwaśnej glebie.','plants/hydrangea/shrubby/growing-guide');
add('lavandula *','Lawenda','Aromatyczna krzewinka o wąskich liściach i kwiatostanach przyciągających owady zapylające.','Podlewaj młode rośliny do ukorzenienia; starsze głównie podczas długiej suszy.','Pełne słońce.','Lekka, bardzo przepuszczalna ziemia; nie mokra w zimie.','Uprawa na zewnątrz; odporność na mróz zależna od gatunku.','Suche, przewiewne stanowisko.','Oszczędnie; nie potrzebuje intensywnego nawożenia.','Przycinaj po kwitnieniu, nie do starego bezlistnego drewna.','Chroń mniej odporne gatunki i doniczki; unikaj zimowej wilgoci.','Słaby odpływ to częsta przyczyna zamierania.','plants/lavender/growing-guide');
add('hosta *','Funkia','Bylina ogrodowa ceniona za dekoracyjne liście; latem wytwarza kwiaty na wysokich pędach.','Podlewaj podczas suszy, nie dopuszczaj do długiego przesuszenia.','Lekki do średniego cienia; odmiany różnią się tolerancją słońca.','Próchniczna, wilgotna i przepuszczalna ziemia.','Roślina ogrodowa, zimuje jako część podziemna.','Ściółka pomaga utrzymać wilgoć.','Kompost w sezonie; nie przesadzaj z nawozem.','Dziel duże kępy wiosną lub jesienią.','Liście naturalnie zanikają jesienią.','Sprawdzaj ślady żerowania ślimaków.','plants/hosta/growing-guide');
add('rhododendron *','Różanecznik / azalia','Krzew z rodziny wrzosowatych, często o efektownych wiosennych kwiatach. Gatunki mogą być zimozielone lub zrzucać liście.','Utrzymuj wilgotną, ale nie mokrą glebę; miękka woda jest korzystna.','Osłonięty półcień, zależnie od gatunku.','Kwaśna, próchniczna, przewiewna ziemia; unikaj wapnowania.','W ogrodzie zależnie od mrozoodporności gatunku i odmiany.','Ściółka z kory, ochrona przed wysuszającym wiatrem.','Nawóz dla kwasolubnych w sezonie, jeśli potrzebny.','Nie wymaga silnego cięcia; usuwaj martwe części.','Zimozielone egzemplarze chroń przed suszą fizjologiczną i mroźnym wiatrem.','Żółknięcie między nerwami może mieć związek z niewłaściwym pH gleby.','plants/rhododendron/growing-guide');
add('solanum lycopersicum|lycopersicon esculentum','Pomidor','Jednoroczna w uprawie roślina warzywna o aromatycznych liściach, żółtych kwiatach i owocach licznych odmian.','Regularnie pod korzeń; unikaj skoków wilgotności.','Pełne słońce, osłonięte ciepłe miejsce.','Żyzna i przepuszczalna ziemia; donica odpowiednio duża.','Ciepłolubny; wysadzaj po przymrozkach.','Przewiew, szczególnie pod osłonami.','Nawóz do pomidorów po zawiązywaniu owoców zgodnie z etykietą.','Palikuj odmiany wysokie; usuwanie pędów bocznych zależy od typu odmiany.','W Polsce zazwyczaj uprawa sezonowa.','Nie mocz liści przy podlewaniu; obserwuj plamy i spękania owoców.','vegetables/tomatoes/grow-your-own');
add('cucumis sativus','Ogórek siewny','Ciepłolubna, płożąca albo wspinająca się roślina warzywna z rodziny dyniowatych.','Regularnie, szczególnie podczas owocowania; nie przesuszaj.','Słoneczne, ciepłe i osłonięte miejsce.','Żyzne, przepuszczalne podłoże wzbogacone kompostem.','Nie toleruje przymrozków.','Pod osłonami zapewnij wymianę powietrza.','W sezonie zgodnie z nawozem do warzyw owocujących.','Prowadź na podporze lub po ziemi zależnie od odmiany.','Uprawa sezonowa.','Zbieraj owoce regularnie, aby podtrzymywać plonowanie.','vegetables/cucumbers/grow-your-own');
add('fragaria × ananassa|fragaria x ananassa|fragaria ananassa','Truskawka','Niska bylina owocowa, często wytwarzająca rozłogi zakończone młodymi sadzonkami.','Regularnie podczas zawiązywania i dojrzewania owoców.','Słonecznie.','Żyzna ziemia z odpływem; ściółka ogranicza kontakt owoców z glebą.','Uprawa ogrodowa; kwiaty chroń przed przymrozkiem.','Zapewnij przewiew między roślinami.','Umiarkowanie w sezonie; unikaj nadmiaru azotu.','Usuwaj niepotrzebne rozłogi, wybierz zdrowe sadzonki do rozmnożenia.','Pojemniki zabezpiecz przed przemarznięciem bryły.','Usuwaj zgniłe owoce i nie zagęszczaj nasadzeń.','fruit/strawberries/grow-your-own');
add('ocimum basilicum','Bazylia pospolita','Aromatyczne zioło o delikatnych liściach. W polskich warunkach najczęściej uprawiane sezonowo.','Utrzymuj ziemię lekko wilgotną, bez stojącej wody.','Ciepłe, słoneczne, osłonięte miejsce.','Żyzne, przepuszczalne podłoże.','Ciepłolubna i wrażliwa na mróz.','Przewiewne miejsce.','Umiarkowanie przy uprawie w doniczce.','Uszczykuj wierzchołki; jeśli uprawiasz na liście, usuwaj pojawiające się kwiatostany.','Zazwyczaj wysiewana od nowa; można trzymać w jasnym, ciepłym wnętrzu.','Zbieraj wierzchołki zamiast pojedynczych dolnych liści.','herbs/basil/grow-your-own');
add('zamioculcas zamiifolia','Zamiokulkas zamiolistny','Roślina doniczkowa o grubych, błyszczących listkach i podziemnych kłączach magazynujących wodę.','Podlewaj po dobrym przeschnięciu bryły; wylej wodę z osłonki.','Jasne rozproszone lub półcień; znosi mniej światła.','Przepuszczalne podłoże z dodatkiem mineralnym, odpływ obowiązkowy.','Stabilna temperatura pokojowa, bez chłodu.','Nie wymaga intensywnego nawilżania powietrza.','Oszczędnie przy aktywnym wzroście.','Gdy kłącza wypełnią doniczkę, przesadź do niewiele większej.','Bardzo ogranicz wodę przy małej ilości światła.','Rosnące kłącza mogą deformować ciasną doniczkę.','plants/19185/zamioculcas-zamiifolia/details');
add('crassula ovata|crassula argentea|crassula portulacea','Grubosz jajowaty','Sukulent o mięsistych liściach i pędach, z czasem tworzący pokrój małego drzewka.','Podlej po przeschnięciu podłoża, nie zostawiaj w wodzie.','Bardzo jasno; do bezpośredniego słońca przyzwyczajaj stopniowo.','Przepuszczalny substrat do sukulentów.','Zwykle 18–24°C; nie narażaj poniżej 10°C.','Typowa, niska lub umiarkowana wilgotność.','Oszczędnie wiosną i latem.','Przesadź przy zbyt małym pojemniku, rozmnażaj z sadzonek.','Ogranicz podlewanie, zapewnij jasne miejsce.','Wyciągnięte pędy sugerują niedobór światła.','plants/4739/crassula-ovata/details');
add('kalanchoe blossfeldiana','Kalanchoe Blossfelda','Sukulent o mięsistych liściach i gronach drobnych, intensywnie kolorowych kwiatów.','Umiarkowanie w sezonie, po przeschnięciu; oszczędniej po kwitnieniu.','Jasne filtrowane światło.','Podłoże do sukulentów z dobrym odpływem.','Ciepłe wnętrze, bez mrozu.','Zwykła domowa.','Nawóz do roślin kwitnących w sezonie zgodnie z etykietą.','Usuwaj przekwitłe kwiatostany; przesadź, gdy doniczka jest za mała.','Podlewaj rzadziej przy wolnym wzroście.','Kwitnienie zależy także od długości dnia i nocy.','plants/78810/kalanchoe-blossfeldiana/details');
add('saintpaulia ionantha|streptocarpus ionanthus','Fiołek afrykański','Niewielka roślina doniczkowa o miękko owłosionych liściach i barwnych kwiatach.','Podlewaj podłoże, nie liście ani środek rozety; nadmiar wody wylewaj.','Dużo jasnego, rozproszonego światła.','Lekka przepuszczalna mieszanka do roślin kwitnących.','Stabilnie ciepło.','Umiarkowana do wyższej, nie zraszaj owłosionych liści.','Regularnie w okresie wzrostu i kwitnienia według etykiety.','Przesadzaj delikatnie; można rozmnażać z sadzonek liściowych.','Zadbaj o światło, zmniejsz wodę przy wolnym wzroście.','Nie zostawiaj mokrych liści, zwłaszcza w chłodzie.','plants/african-violets/growing-guide');
add('chamaedorea elegans|howea forsteriana|dypsis lutescens|chrysalidocarpus lutescens','Palma pokojowa','Palma o pierzastych, dekoracyjnych liściach, uprawiana w pojemniku w jasnych wnętrzach.','Podlewaj po lekkim przesuszeniu powierzchni. Nie zalegaj z wodą.','Rozproszone światło; chamedora i kencja tolerują półcień.','Żyzne, przepuszczalne podłoże do palm.','Ciepłe wnętrze, unikaj przeciągów i skrajnego chłodu.','Umiarkowana do wyższej; z dala od gorących grzejników.','W okresie wzrostu, według etykiety dla palm.','Rzadko; przesadzaj, gdy doniczka za mała, nie uszkadzaj korzeni.','Mniej wody i nawozu przy spowolnieniu wzrostu.','Nie skracaj zdrowego wierzchołka pędu palmy.','plants/types/trees/indoor-palms');
add('hedera helix','Bluszcz pospolity','Zimozielone pnącze o klapowanych liściach; uprawiane zarówno w ogrodzie, jak i w domowych pojemnikach.','W doniczce podlewaj, gdy powierzchnia przeschnie; w gruncie przede wszystkim podczas ukorzeniania i suszy.','Półcień lub rozproszone światło; odmiany pstrolistne zwykle wymagają więcej światła.','Przepuszczalna ziemia; w pojemniku otwory odpływowe.','W pomieszczeniu raczej umiarkowanie chłodno; odporność odmian w ogrodzie jest różna.','Unikaj gorącego, przesuszonego powietrza.','Umiarkowanie podczas wzrostu w doniczce.','Pędy przycinaj według potrzeb, aby kontrolować rozrost.','W domu podlewaj mniej, zapewnij światło; donice na dworze chroń stosownie do odmiany.','Kontroluj spód liści, zwłaszcza w suchym, ciepłym wnętrzu.','plants/ivy/ivy-hedera');
const norm=s=>String(s||'').trim().toLowerCase().replace(/[_\s]+/g,' ');
function profile(name){
 const n=norm(name);
 const p=profiles.find(p=>p.names.some(x=>x.endsWith(' *')?n.startsWith(x.slice(0,-1)):n===x||n.startsWith(x+' ')));
 return p?{...p,scope:p.names.some(x=>x.endsWith(' *')&&n.startsWith(x.slice(0,-1)))?'grupa roślin':'gatunek lub wskazana grupa gatunków'}:null;
}
const langs=['pl','en'];
const memo=new Map();
const inFlight=new Map();
function makeUrl(lang,params){
 const u=new URL('https://'+lang+'.wikipedia.org/w/api.php');
 Object.entries({action:'query',format:'json',formatversion:'2',origin:'*',...params}).forEach(([k,v])=>u.searchParams.set(k,String(v)));
 return u;
}
async function request(lang,params){
 const c=new AbortController(),timer=setTimeout(()=>c.abort(),6500);
 try{
  const res=await fetch(makeUrl(lang,params),{signal:c.signal,credentials:'omit',referrerPolicy:'no-referrer'});
  if(!res.ok)throw Error('Wikipedia HTTP '+res.status);
  const data=await res.json();if(data.error)throw Error('Błąd Wikipedii');
  return data.query?.pages||[];
 }finally{clearTimeout(timer)}
}
function scientific(name){
 const m=String(name||'').trim().match(/^([A-Z][a-z-]+)\s+(?:(?:×|x)\s*)?([a-z-]+)/i);
 return m?norm(m[0]):'';
}
function comparable(s){return norm(s).replace(/[×]/g,'x').replace(/\s+x\s*/g,' x ')}
function valid(p,latin,commonNames){
 if(!p||p.missing||p.pageprops?.disambiguation!==undefined||typeof p.extract!=='string'||p.extract.trim().length<40)return false;
 const n=comparable(latin),t=comparable(p.title),intro=comparable(p.extract.slice(0,420));
 const lt=n.split(' ').map(x=>x.replace(/[.*+?^\${}()|[\]\\]/g,'\\$&')).join('\\s+');
 const exact=new RegExp('(?:^|[^a-z])'+lt+'(?:$|[^a-z-])','i');
 // The scientific name must be the heading/redirect or appear near the beginning of the article.
 return t===n||exact.test(intro);
}
function getCultivation(text){
 const parts=String(text||'').split(/^={2,6}\s*(.+?)\s*={2,6}\s*$/m);
 let snippets=[];
 for(let i=1;i<parts.length;i+=2){
  if(/^(uprawa|pielęgnacja|wymagania|warunki uprawy|uprawa i pielęgnacja|wymagania glebowe|cultivation|growing conditions|horticulture|care)(\s|$)/i.test(parts[i].trim())){
   const v=parts[i+1]?.trim();if(v&&v.length>=45)snippets.push(v);
  }
 }
 return snippets.join('\n\n').slice(0,2500).trim();
}
async function articleFor(lang,latin,names){
 const params={prop:'extracts|pageprops',exintro:1,explaintext:1,exlimit:'max',redirects:1};
 let pages=await request(lang,{...params,titles:[latin,...(lang==='pl'?names:[])].slice(0,5).join('|')});
 let page=pages.find(p=>valid(p,latin,names));
 if(!page){
  pages=await request(lang,{...params,generator:'search',gsrsearch:'"'+latin+'"',gsrnamespace:0,gsrlimit:4});
  page=pages.find(p=>valid(p,latin,names));
 }
 if(!page)return null;
 const article={lang,title:page.title,description:page.extract.trim().slice(0,2600),cultivation:'',url:'https://'+lang+'.wikipedia.org/wiki/'+encodeURIComponent(page.title.replace(/ /g,'_'))};
 try{
  const full=await request(lang,{prop:'extracts',explaintext:1,exsectionformat:'wiki',pageids:page.pageid});
  article.cultivation=getCultivation(full[0]?.extract);
 }catch{}
 return article;
}
async function lookup(name,commonNames=[]){
 const latin=scientific(name);if(!latin)return {articles:[],status:'missing'};
 const key=latin;
 if(memo.has(key))return memo.get(key);
 if(inFlight.has(key))return inFlight.get(key);
 // Preserve capitalization of genus for exact-title lookups.
 const title=latin[0].toUpperCase()+latin.slice(1);
 const names=(Array.isArray(commonNames)?commonNames:[]).filter(n=>typeof n==='string'&&n.trim()&&n.length<110&&!n.includes('|')).slice(0,4);
 const work=(async()=>{
  let articles=[],errors=0;
  try{const a=await articleFor('pl',title,names);if(a)articles.push(a)}catch{errors++}
  if(!articles.length||!articles[0].cultivation&&!profile(name)){
   try{const a=await articleFor('en',title,[]);if(a)articles.push(a)}catch{errors++}
  }
  const value={articles,status:articles.length?'ok':errors?'error':'missing'};
  if(articles.length||!errors)memo.set(key,value);
  return value;
 })();
 inFlight.set(key,work);
 try{return await work}finally{inFlight.delete(key)}
}
return {profile,lookup,getCultivation,count:profiles.length};
})();
