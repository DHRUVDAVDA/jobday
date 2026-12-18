import {postingDateLabel,filterJobs,safeEmail,safeUrl,emailFile} from './model.js';
const $=id=>document.getElementById(id);
const el=(tag,txt,cls)=>{const n=document.createElement(tag);if(txt)n.textContent=txt;if(cls)n.className=cls;return n};
const btn=(text,click,cls)=>{const b=el('button',text,cls);b.type='button';b.addEventListener('click',click);return b};
const link=(text,url,cls='button')=>{const a=el('a',text,cls);a.href=safeUrl(url);a.target='_blank';a.rel='noopener noreferrer';return a};
let jobs=[],filter='all',activeJob=null,loadError=false;
let saved=new Set();
try {const stored=JSON.parse(localStorage.getItem('jobday:saved:v1')||'[]');if(Array.isArray(stored))saved=new Set(stored)} catch {}
const persist=()=>{try{localStorage.setItem('jobday:saved:v1',JSON.stringify([...saved]))}catch{}};
function details(j){
  const box=$('detail');box.replaceChildren(el('p',j.provider,'eyebrow'));
  const title=el('h2',j.title);title.id='job-title';
  box.append(title,el('p',j.company+' · '+j.location,'muted'),el('p',postingDateLabel(j),'tag'),el('p',j.description||'See the original listing for the full description.','detail-text'));
  const actions=el('div','','actions');actions.append(link(j.provider==='Himalayas'?'View on Himalayas ↗':'Apply on company site ↗',j.url,'button primary'));
  if(safeEmail(j.email)){actions.append(btn('Draft email',()=>{$('job-dialog').close();draft(j)}));box.append(el('p','Application email: '+j.email,'muted'))}
  box.append(actions);$('job-dialog').showModal();
}
function draft(j){
  activeJob=j;$('to').value=j.email;$('subject').value='Application for '+j.title;
  $('body').value='Hi '+j.company+' hiring team,\n\nI’m interested in the '+j.title+' role. My React Native experience includes [one relevant example]. I’d welcome the chance to discuss how I could contribute to your team.\n\nBest regards,\n[Your name]';
  $('resume').value='';$('draft-status').textContent='';$('draft-dialog').showModal();
}
function card(j){
  const c=el('article','','card');const top=el('div','','row');top.append(el('span',j.company.charAt(0),'monogram'),el('span',j.provider,'tag'));
  c.append(top,el('h3',j.title),el('p',j.company+' · '+j.location,'muted'),el('p',postingDateLabel(j)+(j.remote?' · Remote':''),'muted'));
  const actions=el('div','','actions');actions.append(link(j.provider==='Himalayas'?'View on Himalayas ↗':'Apply ↗',j.url,'button primary'),btn('Details',()=>details(j)));
  if(safeEmail(j.email))actions.append(btn('Draft email',()=>draft(j)));
  const save=btn(saved.has(j.id)?'Saved ✓':'Save',()=>{if(saved.has(j.id))saved.delete(j.id);else saved.add(j.id);persist();if(filter==='saved')render();else{save.textContent=saved.has(j.id)?'Saved ✓':'Save';save.setAttribute('aria-pressed',saved.has(j.id));}});
  save.setAttribute('aria-label','Save '+j.title+' at '+j.company);save.setAttribute('aria-pressed',saved.has(j.id));actions.append(save);c.append(actions);return c;
}
function render(){
  const results=filterJobs(jobs,$('search').value,filter,saved);
  $('count').textContent=results.length+' '+(results.length===1?'opening':'openings');
  $('list').replaceChildren(...(results.length?results.map(card):[el('p',loadError?'The feed could not load. Try reloading the page.':filter==='today'?'No verified new postings for today. Try All jobs for openings with older or unlisted dates.':'No matching jobs. Try another search or filter.','empty')]));
}
document.querySelectorAll('[data-filter]').forEach(b=>b.addEventListener('click',()=>{filter=b.dataset.filter;document.querySelectorAll('[data-filter]').forEach(x=>x.setAttribute('aria-pressed',x===b));render()}));
$('search').addEventListener('input',render);
$('mail').addEventListener('click',()=>{
  if(!activeJob||!safeEmail(activeJob.email))return;
  if($('resume').files[0]){$('draft-status').textContent='Your mail app will not receive the PDF automatically. Download the .eml to keep it attached, or attach it by hand after opening your mail app.';}
  location.href='mailto:'+encodeURIComponent(activeJob.email)+'?subject='+encodeURIComponent($('subject').value)+'&body='+encodeURIComponent($('body').value);
});
$('download').addEventListener('click',async()=>{
  const out=$('draft-status');out.textContent='';
  try{
    if(!activeJob)return;
    const pdf=$('resume').files[0];let body=$('body').value;
    if(pdf)body=body.replace(/\n\nBest regards,/,'\n\nI’ve attached my résumé for your review.\n\nBest regards,');
    const data=await emailFile({to:activeJob.email,subject:$('subject').value,body,pdf});
    const url=URL.createObjectURL(new Blob([data],{type:'message/rfc822'}));
    const a=el('a');a.href=url;a.download='Jobday-Application.eml';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);
    out.textContent=pdf?'Email file downloaded with the PDF. Nothing was sent.':'Email file downloaded without an attachment. Nothing was sent.';
  }catch(e){out.textContent=e.message;}
});
try{
  const res=await fetch('./jobs.json',{cache:'no-cache'});if(!res.ok)throw Error('Feed unavailable');
  const feed=await res.json();
  jobs=feed.jobs.filter(j=>safeUrl(j.url)&&typeof j.id==='string'&&typeof j.title==='string'&&typeof j.company==='string'&&typeof j.location==='string');
  const status=$('status'),notice=$('notice');
  status.textContent=feed.mode==='preview'?'Local preview · verified sample data':feed.generatedAt?'Last checked '+new Intl.DateTimeFormat('en-IN',{timeZone:'Asia/Kolkata',dateStyle:'medium',timeStyle:'short'}).format(new Date(feed.generatedAt))+' IST':'Company feeds';
  if(feed.mode==='preview'||feed.sourceStatus?.some(s=>s.error)){
    notice.hidden=false;notice.textContent=feed.mode==='preview'?'Preview snapshot. These roles were verified when the snapshot was made. The original application page is the source of truth.':'Some sources couldn’t refresh. Cached listings may appear; verify on the original page.';
  }
}catch{loadError=true;$('status').textContent='Feed unavailable';}
render();
