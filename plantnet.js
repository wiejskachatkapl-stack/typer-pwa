'use strict';
// Direct CORS API for owner-only testing, using a user-entered domain-restricted key.
const PlantNet = (() => {
  const base = 'https://my-api.plantnet.org';
  function url(path,key,query={}) {
    const u=new URL(path,base);
    u.searchParams.set('api-key',key);
    for(const [k,v] of Object.entries(query))u.searchParams.set(k,String(v));
    return u;
  }
  function message(status){
    if(status===401||status===403)return 'Klucz nie działa lub adres aplikacji nie jest autoryzowany. Sprawdź Expose my API key i Authorized domains w Pl@ntNet.';
    if(status===429)return 'Wyczerpano dzienny limit Pl@ntNet. Spróbuj po odnowieniu limitu.';
    if(status===404)return 'Pl@ntNet nie rozpoznał obiektu. Dodaj wyraźniejsze zdjęcie.';
    if(status===400||status===422)return 'Pl@ntNet nie przyjął zdjęcia. Spróbuj z innym zdjęciem.';
    return 'Usługa Pl@ntNet zwróciła błąd '+status+'. Spróbuj później.';
  }
  async function request(path,key,query,body,signal){
    let r;
    try{r=await fetch(url(path,key,query),{method:body?'POST':'GET',body,signal,credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer'});}
    catch(e){if(e.name==='AbortError')throw e;throw new Error('Nie można połączyć się z Pl@ntNet. Sprawdź internet i ograniczenie domeny w ustawieniach klucza.');}
    if(!r.ok)throw Object.assign(new Error(message(r.status)),{status:r.status});
    try{return await r.json();}catch{throw new Error('Nieprawidłowa odpowiedź Pl@ntNet.');}
  }
  async function quota(key,signal){
    const data=await request('/v2/quota/daily',key,{},undefined,signal);
    const q=data?.quota?.identify;
    if(!q||!Number.isFinite(q.remaining)||!Number.isFinite(q.total))throw Error('Nie udało się odczytać limitu Pl@ntNet.');
    return {remaining:q.remaining,total:q.total,day:data.day||new Date().toISOString().slice(0,10)};
  }
  function makeBody(images){
    const body=new FormData();
    for(let i=0;i<images.length;i++){
      const data=images[i];
      if(!/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(data))throw Error('Nieprawidłowe zdjęcie JPG.');
      const decoded=atob(data.slice(data.indexOf(',')+1)),bytes=Uint8Array.from(decoded,c=>c.charCodeAt(0));
      body.append('images',new Blob([bytes],{type:'image/jpeg'}),'roslina-'+(i+1)+'.jpg');
      body.append('organs','auto');
    }
    return body;
  }
  const score=s=>typeof s==='number'&&Number.isFinite(s)&&s>=0&&s<=1?s:null;
  function species(data){
    if(!Array.isArray(data?.results))throw Error('Brak listy gatunków w odpowiedzi Pl@ntNet.');
    return data.results.slice(0,5).filter(r=>r?.species&&(r.species.scientificNameWithoutAuthor||r.species.scientificName)).map(r=>({name:r.species.scientificNameWithoutAuthor||r.species.scientificName,probability:score(r.score),details:{common_names:Array.isArray(r.species.commonNames)?r.species.commonNames:[]},gbif:r.gbif?.id}));
  }
  const diseaseNames={APHISP:'Mszyce (Aphis sp.)','1COCCF':'Czerwce (Coccidae)'};
  function diseases(data){
    if(!Array.isArray(data?.results))throw Error('Brak listy chorób w odpowiedzi Pl@ntNet.');
    return data.results.slice(0,5).filter(r=>r?.name||r?.description||r?.label).map(r=>{
      const name=diseaseNames[r.name]||(typeof r.description==='string'&&r.description)||(typeof r.label==='string'&&r.label)||r.name;
      return {name,code:r.name||'',probability:score(r.score),details:{local_name:name}};
    });
  }
  async function analyze(key,images,mode,signal){
    const result={species:[],disease:[],issues:[],remaining:null,completed:0};
    const jobs=[];
    if(mode!=='health')jobs.push(['gatunku','/v2/identify/all',species,'species']);
    if(mode!=='plant')jobs.push(['choroby','/v2/diseases/identify',diseases,'disease']);
    for(let i=0;i<jobs.length;i++){
      const [label,path,parse,field]=jobs[i];
      try{
        const raw=await request(path,key,{lang:'pl','nb-results':5,'include-related-images':false},makeBody(images),signal);
        result[field]=parse(raw);result.completed++;
        if(Number.isFinite(raw.remainingIdentificationRequests))result.remaining=raw.remainingIdentificationRequests;
        if(!result[field].length)result.issues.push('Brak sugestii '+label+' w odpowiedzi.');
      }catch(e){
        if(!result.completed&&(e.status===401||e.status===403||e.status===429||e.name==='AbortError'))throw e;
        result.issues.push('Rozpoznawanie '+label+': '+(e.name==='AbortError'?'upłynął czas oczekiwania.':e.message));
        if(e.status===429||e.name==='AbortError'||e.status===401||e.status===403)break;
      }
    }
    if(!result.completed)throw Error(result.issues.join(' ')||'Analiza nie powiodła się.');
    return result;
  }
  return {quota,analyze,species,diseases,makeBody};
})();
