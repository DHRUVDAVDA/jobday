import {test} from 'node:test'; import assert from 'node:assert/strict';
import {normalize,hiringEmail,deduplicate} from './feeds.mjs';
import {emailFile,filterJobs,dayIndia,safeEmail,postingDateLabel} from '../site/model.js';
const now='2026-12-17T19:00:00Z', seen=new Map([['greenhouse:test:42','2026-12-10T00:00:00Z']]);
test('Greenhouse keeps its first seen date and never calls updated_at published',()=>{
 const [j]=normalize(['Greenhouse','test','Test'],{jobs:[{id:42,title:'React Native Developer',updated_at:now,content:'&lt;p&gt;Email your CV to jobs@example.com&lt;/p&gt;',location:{name:'Bengaluru'},absolute_url:'https://example.com/apply'}]},seen,now);
 assert.equal(j.postedAt,null);assert.equal(j.firstSeen,'2026-12-10T00:00:00Z');assert.equal(j.email,'jobs@example.com');
});
test('Lever normalizes explicit remote and rejects non-mobile matches',()=>{
 const base={id:'a',applyUrl:'https://example.com/apply',categories:{location:'India'},workplaceType:'remote'};
 assert.equal(normalize(['Lever','test','Test'],[{...base,text:'Backend Developer',descriptionPlain:'React Native'}],seen,now).length,0);
 const [j]=normalize(['Lever','test','Test'],[{...base,text:'Mobile Developer',descriptionPlain:'React Native with TypeScript'}],seen,now);assert.equal(j.remote,true);assert.equal(j.postedAt,null);
});
test('Ashby maps post date, prevents javascript URLs, and hides unlisted jobs',()=>{
 const b=['Ashby','test','Test'],j={title:'React Native Developer',jobUrl:'https://example.com/job',publishedAt:now,location:'India'};
 assert.equal(normalize(b,{jobs:[j]},seen,now)[0].postedAt,new Date(now).toISOString());
 assert.equal(normalize(b,{jobs:[{...j,isListed:false},{...j,applyUrl:'javascript:alert(1)'}]},seen,now).length,0);
});
test('new today is India-local and excludes first-seen-only data',()=>{
 const jobs=[{id:'yes',postedAt:now},{id:'no',firstSeen:now}];assert.equal(dayIndia(now),'2026-12-18');
 assert.deepEqual(filterJobs(jobs,'','today',new Set(),new Date(now)).map(x=>x.id),['yes']);
});
test('only use explicit application email; never use accommodation contact',()=>{
 assert.equal(hiringEmail('For accommodations, email jobs@example.com.'),null);assert.equal(hiringEmail('Please send your résumé to jobs@example.com.'),'jobs@example.com');assert.equal(safeEmail('a@b.com\r\nBcc: b@c.com'),false);
});
test('download is unsent, with exact valid PDF encoded; reject wrong file type',async()=>{
 const pdf=new File(['%PDF-fake test bytes'],'Resume.pdf',{type:'application/pdf'});
 const eml=await emailFile({to:'jobs@example.com',subject:'React Native role',body:'Hello',pdf});
 assert.match(eml,/X-Unsent: 1/);assert.match(eml,/Content-Disposition: attachment; filename="Resume.pdf"/);assert.ok(eml.includes(Buffer.from('%PDF-fake test bytes').toString('base64')));
 await assert.rejects(emailFile({to:'jobs@example.com',subject:'x',body:'y',pdf:new File(['bad'],'bad.pdf')}),/valid PDF/);
});
test('collapse copies with a common employer, title, location and description',()=>{
 const j={id:'one',title:'React Native Developer',company:'Test',location:'India',description:'Full text about the application. '.repeat(15)};
 assert.deepEqual(deduplicate([j,{...j,id:'two'}, {...j,id:'three',location:'Canada'}]).map(x=>x.id),['one','three']);
});
test('only verified posting times show a clock, converted to IST',()=>{
 const board=['Ashby','fixture','Test'],base={title:'React Native Developer',jobUrl:'https://example.com/job'};
 const [precise,dateOnly,unknown]=normalize(board,{jobs:[{...base,id:'one',publishedAt:'2026-12-17T19:35:00Z'},{...base,id:'two',publishedAt:'2026-12-18'},{...base,id:'three'}]},seen,now);
 assert.equal(postingDateLabel(precise,new Date(now)),'Posted today · 1:05 AM IST');
 assert.equal(postingDateLabel(dateOnly,new Date(now)),'Posted today');
 assert.equal(postingDateLabel(unknown,new Date(now)),'First seen today');
});
test('Himalayas accepts India and worldwide roles without inventing dates or email',()=>{
 const b=['Himalayas','india','Himalayas'];
 const base={title:'React Native Developer',companyName:'Sample',guid:'test-job',description:'Email your CV to jobs@example.com',applicationLink:'https://himalayas.app/companies/sample/jobs/native',locationRestrictions:['India'],timezoneRestrictions:[5.5],pubDate:Date.parse(now)/1000,expiryDate:Date.parse('2027-01-01')/1000};
 const [j]=normalize(b,{jobs:[base]},seen,now);
 assert.equal(j.postedAt,null);assert.equal(j.updatedAt,new Date(now).toISOString());assert.equal(j.email,null);assert.equal(j.remote,true);
 assert.equal(postingDateLabel(j,new Date(now)),'Updated today');
 assert.deepEqual(filterJobs([j],'','today',new Set(),new Date(now)),[]);
 assert.equal(filterJobs([j],'','india',new Set(),new Date(now)).length,1);
 assert.equal(normalize(b,{jobs:[{...base,locationRestrictions:[],timezoneRestrictions:[]}]},seen,now).length,1);
 assert.equal(normalize(b,{jobs:[{...base,locationRestrictions:['US']},{...base,timezoneRestrictions:[-5]},{...base,expiryDate:1},{...base,title:'Backend Engineer'},{...base,applicationLink:'https://example.com/other'}]},seen,now).length,0);
});
