// Compare authorised private contact-review input to fixed publisher pages.
// No source bodies, numbers, addresses, identities or private records exported.
import fs from 'node:fs';import {createHash} from 'node:crypto';
const input=process.argv[2];if(!input?.startsWith('/private/tmp/haki-development-recovery-'))throw Error('Use approved private scoped review input');
const records=JSON.parse(fs.readFileSync(input,'utf8'));if(!Array.isArray(records)||records.length>100)throw Error('Bounded review input required');
const hosts=new Set(['www.tawla.or.tz','legalaid.humanrights.or.tz','wlac.or.tz','wildaftanzania.or.tz','zlsc.or.tz','www.wotesawa.or.tz','kiwohede.or.tz']);
const normal=value=>{let digits=String(value??'').replace(/\D/g,'');if(digits.startsWith('0'))digits='255'+digits.slice(1);return digits;};
const startedAt=new Date().toISOString(),pages=new Map();
for(const record of records){for(const url of record.urls??[]){if(pages.has(url))continue;const parsed=new URL(url);if(parsed.protocol!=='https:'||!hosts.has(parsed.hostname))throw Error('Non-allowlisted source');
 try{
  const response=await fetch(url,{credentials:'omit',redirect:'error',signal:AbortSignal.timeout(15000)});if(!response.ok||!response.body)throw Error('Publisher unavailable');
  const chunks=[];let bytes=0;for await(const chunk of response.body){bytes+=chunk.byteLength;if(bytes>1_500_000)throw Error('Publisher size bound');chunks.push(chunk);}const html=Buffer.concat(chunks).toString('utf8');
  const text=html.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi,' ').replace(/<[^>]+>/g,' ').replace(/&nbsp;|&#160;/g,' ').replace(/\s+/g,' ');
  const candidates=text.match(/(?:\+?255|0)[\s().-]*[2-9](?:[\s().-]*\d){7,8}/g)??[];
  const phones=new Set(candidates.map(normal).filter(value=>/^255\d{9}$/.test(value)));
  pages.set(url,{status:'observed',checkedAt:new Date().toISOString(),sha256:createHash('sha256').update(html).digest('hex'),publishedPhoneCount:phones.size,phones});
 }catch{pages.set(url,{status:'unavailable_or_redirect',checkedAt:new Date().toISOString()});}
}}
const reviewed=records.map(record=>{const page=pages.get(record.urls?.[0]),sensitive=/shelter|safe.?house|nyumba salama/i.test(record.title??'');return{title:record.title,sourceUrl:record.urls?.[0]??null,sourceStatus:page?.status??'missing_source',storedPhonePresent:Boolean(record.phone),storedPhoneAppearsOnPublisherPage:page?.status==='observed'&&record.phone?page.phones.has(normal(record.phone)):null,recordHasPublicAddress:record.hasAddress===true,sensitiveProgrammeLead:sensitive,sensitiveAddressWithheld:sensitive?!record.hasAddress:null,contactOwnerReached:false,intakeOrOpeningConfirmed:false};});
const report={startedAt,completedAt:new Date().toISOString(),mode:'read_only_publisher_crosscheck',releaseReady:false,records:reviewed,pages:[...pages].map(([url,{phones,...metadata}])=>({url,...metadata})),limitations:['Phone text occurrence is not proof of present ownership, response, availability or acceptance.','Publisher pages can contain conflicting or outdated blocks; matches still need review.','A parser miss or page redirect is unresolved evidence, not proof that a number is wrong.','No contact was called or messaged and no directory record/approval was changed.','Restricted programme locations are not published by this report.']};
const output=`docs/launch/evidence/public-contact-review-${startedAt.replace(/[:.]/g,'-')}.json`;fs.writeFileSync(output,JSON.stringify(report,null,2)+'\n',{flag:'wx',mode:0o600});console.log(output);
