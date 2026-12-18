import {writeFile,readFile} from 'node:fs/promises';
import {boards,endpoint,normalize,deduplicate} from './feeds.mjs';
const path=new URL('../site/jobs.json',import.meta.url);
const previous=JSON.parse(await readFile(path,'utf8'));
const now=new Date().toISOString(),seen=new Map(previous.jobs.map(x=>[x.id,x.firstSeen]));
const data=await Promise.all(boards.map(async b=>{
 const [provider,slug,company]=b;
 try{
   const res=await fetch(endpoint(b),{signal:AbortSignal.timeout(11000),headers:{Accept:'application/json'}});
   if(!res.ok)throw Error('HTTP '+res.status);
   const json=await res.json();
   if(provider==='Himalayas'){
     // Three pages are enough for this narrowly scoped search; respect provider pagination.
     if(!Array.isArray(json?.jobs))throw Error('Unexpected Himalayas response');
     for(let page=2;page<=3&&json.jobs.length<(json.totalCount??json.jobs.length);page++){
       const next=await fetch(endpoint(b)+'&page='+page,{signal:AbortSignal.timeout(7000),headers:{Accept:'application/json'}});
       if(!next.ok)throw Error('Himalayas HTTP '+next.status);
       const more=await next.json();if(!Array.isArray(more?.jobs))throw Error('Unexpected Himalayas response');
       if(!more.jobs.length)break;
       json.jobs.push(...more.jobs);
     }
   }
   const jobs=normalize(b,json,seen,now);
   return {provider,slug,company,jobs};
 }catch(e){
   return {provider,slug,company,error:true,jobs:previous.jobs.filter(j=>j.id.startsWith(provider.toLowerCase()+':'+slug+':'))};
 }
}));
if(data.every(x=>x.error))throw Error('All source requests failed; keeping the prior snapshot.');
const jobs=deduplicate(data.flatMap(x=>x.jobs).filter(j=>!j.expiresAt||j.expiresAt>now)).sort((a,b)=>(b.postedAt??b.updatedAt??b.firstSeen).localeCompare(a.postedAt??a.updatedAt??a.firstSeen));
for(const job of jobs){
  if(job.provider==='Himalayas'){
    job.description='Remote role sourced from Himalayas. Check the source for current eligibility, requirements and how to apply.';
    continue;
  }
  const terms=['React Native','TypeScript','iOS','Android','WebSocket','testing','SQLite','performance'].filter(t=>job.description.toLowerCase().includes(t.toLowerCase()));
  job.description=(terms.length?'Topics mentioned in the employer listing: '+terms.join(', ')+'. ':'')+'Open the original listing for the full job description and requirements.';
}
const feed={mode:'feed',generatedAt:now,sourceStatus:data.map(({jobs,...info})=>info),jobs};
await writeFile(path,JSON.stringify(feed,null,2)+'\n');
console.log(jobs.length+' openings; '+data.filter(x=>!x.error).length+'/'+data.length+' boards refreshed');
