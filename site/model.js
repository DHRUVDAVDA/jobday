export const safeEmail = v => typeof v === 'string' && v.length < 255 && /^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/.test(v);
export function safeUrl(value) {
  try {const u=new URL(value);return u.protocol==='https:' && !u.username && !u.password ? u.href : null} catch {return null}
}
export function dayIndia(date) {
  const d=new Date(date); return Number.isFinite(+d) ? new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit'}).format(d) : '';
}
export function postingDateLabel(j,now=new Date()){
  const today=dayIndia(now);
  const dateText=v=>new Intl.DateTimeFormat('en-IN',{timeZone:'Asia/Kolkata',month:'short',day:'numeric'}).format(new Date(v));
  if(j.postedAt && dayIndia(j.postedAt)){
    const label=dayIndia(j.postedAt)===today?'Posted today':'Posted '+dateText(j.postedAt);
    const clock=j.postedHasTime===true
      ? new Intl.DateTimeFormat('en-US',{timeZone:'Asia/Kolkata',hour:'numeric',minute:'2-digit',hour12:true}).format(new Date(j.postedAt))+' IST'
      : '';
    return clock?label+' · '+clock:label;
  }
  if(j.updatedAt && dayIndia(j.updatedAt))return dayIndia(j.updatedAt)===today?'Updated today':'Updated '+dateText(j.updatedAt);
  if(j.firstSeen && dayIndia(j.firstSeen))return dayIndia(j.firstSeen)===today?'First seen today':'First seen '+dateText(j.firstSeen);
  return 'Posting date not listed';
}
export function filterJobs(jobs,query,filter,saved,now=new Date()){
  const terms=query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  return jobs.filter(j=>{
    const hay=[j.title,j.company,j.location,j.description,j.provider].join(' ').toLowerCase();
    if(!terms.every(t=>hay.includes(t)))return false;
    if(filter==='today')return !!j.postedAt && dayIndia(j.postedAt)===dayIndia(now);
    if(filter==='india')return /\b(india|bengaluru|bangalore|mumbai|pune|hyderabad|ahmedabad|chennai|delhi|noida|gurugram|gurgaon|surat|kochi)\b/i.test(j.location);
    if(filter==='remote')return j.remote===true;
    if(filter==='saved')return saved.has(j.id);
    return true;
  });
}
const bytes64 = bytes => {let str='';for(let i=0;i<bytes.length;i+=0x5000)str+=String.fromCharCode(...bytes.subarray(i,i+0x5000));return btoa(str)};
const encode = str => bytes64(new TextEncoder().encode(str));
const wrap64 = str=>str.match(/.{1,76}/g)?.join('\r\n')??'';
export async function emailFile({to,subject,body,pdf}) {
  if(!safeEmail(to))throw new Error('A verified recipient is required.');
  const boundary='jobday_'+crypto.randomUUID().replaceAll('-','');
  const lines=['To: '+to,'Subject: =?UTF-8?B?'+encode(subject.replace(/[\r\n]/g,' ').slice(0,180))+'?=','X-Unsent: 1','MIME-Version: 1.0','Content-Type: multipart/mixed; boundary="'+boundary+'"','','--'+boundary,'Content-Type: text/plain; charset=UTF-8','Content-Transfer-Encoding: base64','',wrap64(encode(body))];
  if(pdf){
    if(pdf.size>10*1024*1024)throw Error('Choose a PDF under 10 MB.');
    const bytes=new Uint8Array(await pdf.arrayBuffer());
    if(String.fromCharCode(...bytes.subarray(0,5))!=='%PDF-')throw Error('Choose a valid PDF.');
    const name=(pdf.name||'resume.pdf').replace(/[^a-zA-Z0-9 ._-]/g,'_').slice(0,90);
    lines.push('--'+boundary,'Content-Type: application/pdf; name="'+name+'"','Content-Disposition: attachment; filename="'+name+'"','Content-Transfer-Encoding: base64','',wrap64(bytes64(bytes)));
  }
  lines.push('--'+boundary+'--','');
  return lines.join('\r\n');
}
