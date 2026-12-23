'use strict';
// Direct, user-entered domain-restricted Pl@ntNet key; no new API or account.
const PlantNet=(()=>{
 const base='https://my-api.plantnet.org';
 const labels={
  APHISP:['Mszyce (Aphis sp.)','aphid'],'1COCCF':['Czerwce (Coccidae)','scale'],
  TETRUR:['Przędziorek chmielowiec (Tetranychus urticae)','spidermite'],
  FRANOC:['Wciornastek zachodni (Frankliniella occidentalis)','thrips'],
  THRITB:['Wciornastek tytoniowiec (Thrips tabaci)','thrips'],
  TRIAVA:['Mączlik szklarniowy (Trialeurodes vaporariorum)','whitefly'],
  BEMITA:['Mączlik ostroskrzydły (Bemisia tabaci)','whitefly'],
  BOTRCI:['Szara pleśń (Botrytis cinerea)','botrytis'],
  PHYTIN:['Zaraza ziemniaka (Phytophthora infestans)','blight'],
  ALTESO:['Alternarioza (Alternaria solani)','leafspot'],
  VENTIN:['Parch jabłoni (Venturia inaequalis)','leafspot'],
  PODOLE:['Mączniak prawdziwy jabłoni (Podosphaera leucotricha)','mildew'],
  UNCINE:['Mączniak prawdziwy winorośli (Erysiphe necator)','mildew'],
  '1ERYSG':['Mączniaki z rodzaju Erysiphe','mildew']
 };
 const knownLabel=code=>labels[code]?.[0]||'';
 const causeId=code=>labels[code]?.[1]||'';
 const cachedLabels=new Map();
 function url(path,key,query={}){
  const u=new URL(path,base);
  u.searchParams.set('api-key',key);
  for(const [k,v] of Object.entries(query))u.searchParams.set(k,String(v));
  return u;
 }
 function statusMessage(status){
  if(status===401||status===403)return 'Klucz nie działa lub adres aplikacji nie jest autoryzowany. Sprawdź Expose my API key i Authorized domains w Pl@ntNet.';
  if(status===429)return 'Wyczerpano wspólny dzienny limit Pl@ntNet. Spróbuj po odnowieniu limitu.';
  if(status===404)return 'Model odrzucił zdjęcie lub nie rozpoznał obiektu. Dodaj wyraźne zbliżenie objawów.';
  if(status===400||status===422)return 'Pl@ntNet nie przyjął zdjęcia. Spróbuj innym zdjęciem.';
  return 'Usługa Pl@ntNet zwróciła błąd HTTP '+status+'. Spróbuj później.';
 }
 async function request(path,key,query,body,signal){
  let r;
  try{r=await fetch(url(path,key,query),{method:body?'POST':'GET',body,signal,credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer'});}
  catch(e){if(e.name==='AbortError')throw e;throw Object.assign(Error('Nie udało się połączyć z Pl@ntNet. Sprawdź internet i ograniczenie domeny w ustawieniach klucza.'),{kind:'network'});}
  if(!r.ok)throw Object.assign(Error(statusMessage(r.status)),{status:r.status});
  try{return await r.json();}catch{throw Object.assign(Error('Serwer nie zwrócił prawidłowych danych JSON.'),{kind:'format'});}
 }
 function timed(timeout,parent){
  const c=new AbortController();
  const cancel=()=>c.abort();
  if(parent?.aborted)c.abort();else parent?.addEventListener?.('abort',cancel,{once:true});
  const timer=setTimeout(cancel,timeout);
  return {signal:c.signal,close(){clearTimeout(timer);parent?.removeEventListener?.('abort',cancel)}};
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
 const asText=(v,max=250)=>typeof v==='string'?v.trim().slice(0,max):'';
 const score=s=>{
  if(typeof s==='string'&&s.trim()!=='')s=Number(s);
  return typeof s==='number'&&Number.isFinite(s)&&s>=0&&s<=1?s:null;
 };
 function listOf(data,field){
  const a=Array.isArray(data)?data:Array.isArray(data?.results)?data.results:Array.isArray(data?.result?.results)?data.result.results:null;
  if(a===null)throw Object.assign(Error('Odpowiedź Pl@ntNet nie zawiera listy '+field+'.'),{kind:'format'});
  return a;
 }
 function species(data){
  return listOf(data,'gatunków').slice(0,5).filter(r=>r?.species&&(r.species.scientificNameWithoutAuthor||r.species.scientificName)).map(r=>({name:r.species.scientificNameWithoutAuthor||r.species.scientificName,probability:score(r.score),details:{common_names:Array.isArray(r.species.commonNames)?r.species.commonNames:[]},gbif:r.gbif?.id}));
 }
 function eppoCode(v){const c=asText(v,15).toUpperCase();return /^[A-Z0-9]{4,12}$/.test(c)?c:'';}
 function diseases(data){
  return listOf(data,'chorób').slice(0,10).map(r=>{
   if(!r||typeof r!=='object')return null;
   const obj=r.disease&&typeof r.disease==='object'?r.disease:r.pathology&&typeof r.pathology==='object'?r.pathology:{};
   const rawName=asText(r.name)||asText(r.disease)||asText(obj.name)||asText(r.scientificName);
   const code=eppoCode(r.eppoCode)||eppoCode(r.eppo)||eppoCode(r.code)||eppoCode(obj.code)||(/^[A-Z0-9]{4,12}$/.test(rawName)?rawName:'');
   const label=asText(r.label)||asText(obj.label)||asText(r.description)||asText(obj.description)||asText(r.commonName)||asText(r.scientificName);
   if(!code&&!rawName&&!label)return null;
   const name=knownLabel(code)||label||rawName||code;
   return {name,code,probability:score(r.score??r.probability??r.confidence),details:{local_name:name,api_label:label,guide:causeId(code),catalogPending:!!(code&&!knownLabel(code)&&(!label||label===code))}};
  }).filter(Boolean).slice(0,5);
 }
 async function enrichLabels(ds,key,parent){
  // Non-identification catalog GETs don't use an image recognition credit.
  // Never fail a diagnosis just because a label lookup fails.
  const unknown=ds.filter(d=>d.details?.catalogPending&&d.code);
  await Promise.all(unknown.map(async d=>{
   let label=cachedLabels.get(d.code);
   if(!label){
    const t=timed(5500,parent);
    try{
     const raw=await request('/v2/diseases',key,{prefix:d.code,lang:'pl'},undefined,t.signal);
     const items=Array.isArray(raw)?raw:raw?.results;
     if(Array.isArray(items)){
      const found=items.find(x=>eppoCode(x?.name||x?.code)===d.code);
      label=asText(found?.label)||asText(found?.description);
      if(label&&label!==d.code)cachedLabels.set(d.code,label);
     }
    }catch{}finally{t.close()}
   }
   if(label){d.name=label;d.details.local_name=label;d.details.api_label=label;d.details.catalogPending=false;}
  }));
  return ds;
 }
 const checkedStatus=()=>({status:'not_requested'});
 async function analyze(key,images,mode,parent,opts={}){
  const result={species:[],disease:[],issues:[],remaining:null,completed:0,checks:{species:checkedStatus(),disease:checkedStatus()}};
  const jobs=[];
  if(mode!=='health')jobs.push(['gatunku','/v2/identify/all',species,'species']);
  if(mode!=='plant')jobs.push(['choroby i szkodników','/v2/diseases/identify',diseases,'disease']);
  for(let i=0;i<jobs.length;i++){
   const [label,path,parse,field]=jobs[i],forced=field==='disease'&&opts.noReject===true;
   if(parent?.aborted){result.checks[field]={status:'skipped',error:'Analiza przerwana.'};continue;}
   try{opts.onProgress?.(field)}catch{}
   const t=timed(75000,parent);
   try{
    const query={lang:'pl','nb-results':5,'include-related-images':false,...(forced?{'no-reject':true}:{})};
    const raw=await request(path,key,query,makeBody(images),t.signal);
    // Retain provider result count independently of our own parser.
    const all=listOf(raw,field==='species'?'gatunków':'chorób');
    const rows=parse(raw);
    result[field]=rows;result.completed++;
    const status=rows.length?'ok':all.length?'format':'empty';
    result.checks[field]={status,http:200,received:all.length,displayed:rows.length,version:asText(raw?.version,100),images:images.length,forced,at:new Date().toISOString()};
    if(status==='format')result.issues.push('Pl@ntNet zwrócił '+all.length+' pozycji, ale ich format nie pozwala na odczyt nazw.');
    if(Number.isFinite(raw?.remainingIdentificationRequests))result.remaining=raw.remainingIdentificationRequests;
    if(field==='disease'&&rows.length)await enrichLabels(rows,key,parent);
   }catch(e){
    const error=e.name==='AbortError'?'Upłynął czas oczekiwania na odpowiedź Pl@ntNet.':String(e.message||'Analiza nie powiodła się.');
    result.checks[field]={status:e.status===404?'rejected':e.kind==='format'?'format':'error',http:e.status??null,error,images:images.length,forced,at:new Date().toISOString()};
    result.issues.push('Rozpoznawanie '+label+': '+error);
    if(e.status===429||e.status===401||e.status===403){for(const next of jobs.slice(i+1))result.checks[next[3]]={status:'skipped',error:'Nie wysłano kolejnego zapytania z powodu błędu klucza lub limitu.',http:e.status};break;}
   }finally{t.close();}
  }
  return result;
 }
 return {quota,analyze,species,diseases,makeBody,knownLabel,causeId,enrichLabels};
})();
