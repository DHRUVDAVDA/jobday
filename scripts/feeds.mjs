import {safeEmail,safeUrl} from '../site/model.js';
export const boards=[
 ['Greenhouse','bitgo','BitGo'],['Greenhouse','skildai-careers','Skild AI'],['Greenhouse','techgrovebybanyansoftware','TechGrove by Banyan Software'],['Greenhouse','skillzinc','Skillz'],
 ['Lever','getwingapp','Wing Assistant'],['Lever','100ms','100ms'],['Lever','brillio-2','Brillio'],
 ['Ashby','ande','Ande'],['Ashby','Weave','Weave'],['Ashby','sycamore','Sycamore'],
 ['Himalayas','india','Himalayas']
];
export function endpoint([provider,slug]){
 if(provider==='Himalayas')return 'https://himalayas.app/jobs/api/search?q=react%20native&country=IN&sort=recent&ai_training=hide';
 const s=encodeURIComponent(slug);
 return {Greenhouse:'https://boards-api.greenhouse.io/v1/boards/'+s+'/jobs?content=true',Lever:'https://api.lever.co/v0/postings/'+s+'?mode=json',Ashby:'https://api.ashbyhq.com/posting-api/job-board/'+s}[provider];
}
const unescape=s=>s.replace(/&(#x[\da-f]+|#\d+|amp|lt|gt|quot|apos|nbsp);/gi,(m,k)=>{if(k[0]!=='#')return ({amp:'&',lt:'<',gt:'>',quot:'"',apos:"'",nbsp:' '})[k.toLowerCase()]??m;const n=k[1].toLowerCase()==='x'?parseInt(k.slice(2),16):Number(k.slice(1));return n>=0&&n<=0x10ffff?String.fromCodePoint(n):m;});
export function plain(v=''){
 return unescape(unescape(String(v))).replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi,'').replace(/<(?:br\b[^>]*|\/(?:p|div|li|h[1-6]))>/gi,'\n').replace(/<[^>]*>/g,' ').replace(/[ \t]+/g,' ').replace(/\n[ \n]+/g,'\n\n').trim();
}
export function hiringEmail(text) {
 const lines=text.split(/\n|(?<=[.!?])\s+/);
 for(const line of lines){
   if(!/\b(?:send|email|submit|forward|share)\b.{0,100}\b(?:r[eé]sum[eé]|cv|application)\b|\b(?:apply|applications?)\b.{0,35}\b(?:via|by|at|to|email)\b/i.test(line.normalize('NFD').replace(/\p{Diacritic}/gu,'')))continue;
   if(/accommodat|do not|don't|privacy|support\b|not accept|no longer/i.test(line))continue;
   const addr=line.match(/[A-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Z0-9.-]+\.[A-Z]{2,}/ig)?.filter(safeEmail)??[];
   if(new Set(addr.map(a=>a.toLowerCase())).size===1)return addr[0];
 }
 return null;
}
const date=v=>v&&Number.isFinite(+new Date(v))?new Date(v).toISOString():null;
export function normalize(board,json,seen,now){
 const [provider,slug,company]=board;
 if(provider==='Himalayas')return normalizeHimalayas(json,seen,now);
 const entries=provider==='Lever'?json:json?.jobs;
 if(!Array.isArray(entries))throw Error('Unexpected source response');
 return entries.flatMap(j=>{
   const title=plain(j.title??j.text),description=plain(j.descriptionPlain??j.description??j.content);
   const location=plain(j.categories?.allLocations?.join(', ')||j.categories?.location||j.location?.name||j.location||'Location not listed');
   const listed=j.isListed!==false;
   const id=j.id??j.jobUrl;
   if(!listed||!title||!id)return [];
   const url=safeUrl(j.absolute_url??j.applyUrl??j.hostedUrl??j.jobUrl);
   if(!url)return [];
   const titleMatch=/\breact[\s.\-]*native\b/i.test(title);
   if(!titleMatch && !(/\b(?:mobile|iOS|Android)\b/i.test(title)&&/\breact[\s.\-]*native\b/i.test(description)))return [];
   const key=provider.toLowerCase()+':'+slug+':'+id;
   const postedAt=provider==='Ashby'?date(j.publishedAt):null;
   const postedHasTime=!!postedAt && /T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:?\d{2})$/i.test(j.publishedAt);
   return [{id:key,title,company,provider,url,location,postedAt,postedHasTime,firstSeen:seen.get(key)??now,remote:/^remote$/i.test(j.workplaceType??'')||/\bremote\b/i.test(location),description:description.slice(0,3800),email:hiringEmail(description)}];
 });
}
function normalizeHimalayas(json,seen,now){
 if(!Array.isArray(json?.jobs))throw Error('Unexpected Himalayas response');
 return json.jobs.flatMap(j=>{
   const regions=j.locationRestrictions;
   const zones=j.timezoneRestrictions;
   if(!Array.isArray(regions)||(regions.length&&!regions.includes('India')))return [];
   if(Array.isArray(zones)&&zones.length&&!zones.some(t=>Number(t)===5.5))return [];
   const title=plain(j.title??''), company=plain(j.companyName??''), description=plain(j.description??j.excerpt??'');
   const url=safeUrl(j.applicationLink);
   if(!title||!company||!url||new URL(url).hostname!=='himalayas.app'||typeof j.guid!=='string'||!j.guid)return [];
   if(!/\breact[\s.\-]*native\b/i.test(title)&&!(/\b(?:mobile|iOS|Android)\b/i.test(title)&&/\breact[\s.\-]*native\b/i.test(description)))return [];
   const expiresAt=Number.isFinite(j.expiryDate)&&j.expiryDate>0?date(j.expiryDate*1000):null;
   if(expiresAt&&expiresAt<=now)return [];
   const updatedAt=Number.isFinite(j.pubDate)&&j.pubDate>0?date(j.pubDate*1000):null;
   const id='himalayas:india:'+j.guid;
   return [{id,title,company,provider:'Himalayas',url,location:regions.length?'India eligible':'Worldwide · India eligible',postedAt:null,postedHasTime:false,updatedAt,expiresAt,firstSeen:seen.get(id)??now,remote:true,description:description.slice(0,3800),email:null}];
 });
}
export function deduplicate(jobs) {
 const seen=new Set(), ids=new Set();
 const key=v=>String(v??'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
 return jobs.filter(j=>{
   const detail=key(j.description).slice(0,195);
   const fingerprint=detail.length<180?j.id:[key(j.company),key(j.title),key(j.location),detail].join('|');
   if(ids.has(j.id)||seen.has(fingerprint))return false;
   ids.add(j.id);seen.add(fingerprint);return true;
 });
}
