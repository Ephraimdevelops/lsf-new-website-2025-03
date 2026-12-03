import {useLayoutEffect,useRef,useState} from 'react';
import {useMutation} from 'convex/react';
import type {FunctionArgs,FunctionReturnType} from 'convex/server';
import {api} from '../../../convex/_generated/api';
import {Button} from '@/components/ui/button';
import {useLanguage} from '@/providers/LanguageProvider';
import {displayLabel,plainError} from '../../../shared/plainLanguage';
import {documentRequestAttempt,type DocumentRequestAttempt} from '../../../shared/documentRequestActions';
type Details=FunctionReturnType<typeof api.caseManagement.getCase>;
type Payload=Omit<FunctionArgs<typeof api.paralegals.requestSupport>,'clientActionId'>;
export function CaseSupport({details}:{details:Details}){
 const {locale}=useLanguage(),sw=locale==='sw';
 if(!Array.isArray(details.workerSupportRequests))return null;
 return <Panel key={details.case._id} details={details} sw={sw}/>;
}
function Panel({details,sw}:{details:Details;sw:boolean}){
 const request=useMutation(api.paralegals.requestSupport),alive=useRef(true),lock=useRef(false),attempt=useRef<DocumentRequestAttempt<Payload>|null>(null);
 const [open,setOpen]=useState(false),[note,setNote]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
 useLayoutEffect(()=>{alive.current=true;return()=>{alive.current=false;attempt.current=null;};},[]);
 const latest=details.workerSupportRequests[0],waiting=details.workerSupportRequests.some(item=>['submitted','in_review'].includes(item.status));
 async function submit(){if(lock.current||!alive.current)return;lock.current=true;setBusy(true);setError('');setNotice('');try{
  attempt.current=documentRequestAttempt<Payload>({caseId:details.case._id,type:'supervisor',note:note.trim()},attempt.current,()=>crypto.randomUUID());
  await request(attempt.current.args);if(alive.current){attempt.current=null;setOpen(false);setNote('');setNotice(sw?'Ombi la mwongozo limepokelewa.':'Your guidance request has been received.');}
 }catch(caught){if(alive.current)setError(plainError(caught,sw?'sw':'en',sw?'Hatukuweza kuthibitisha ombi. Maelezo yako bado yapo; jaribu tena.':'Could not confirm the request. Your note is still here; try again.'));}finally{lock.current=false;if(alive.current)setBusy(false);}}
 const row=(item:Details['workerSupportRequests'][number])=><article key={item._id} className="grid gap-2 rounded-xl bg-neutral-50 p-3 text-sm"><p className="m-0 font-medium">{displayLabel(item.status,sw?'sw':'en')}</p><p className="m-0 whitespace-pre-wrap break-words">{item.note}</p>{item.responseNote&&<p className="m-0 whitespace-pre-wrap break-words"><strong>{sw?'Mwongozo wa LSF: ':'LSF guidance: '}</strong>{item.responseNote}</p>}</article>;
 return <section className="mb-4 grid gap-3 rounded-2xl border bg-white p-4"><h3 className="m-0 text-base font-semibold">{sw?'Mwongozo wa LSF':'LSF guidance'}</h3>
 {latest&&row(latest)}{details.workerSupportRequests.length>1&&<details><summary className="cursor-pointer text-sm">{sw?'Maombi ya awali':'Previous requests'}</summary><div className="mt-2 grid gap-2">{details.workerSupportRequests.slice(1).map(row)}</div></details>}
 {waiting?<p className="m-0 text-sm text-neutral-600">{sw?'LSF bado haijajibu ombi lako. Hakuna muda wa majibu ulioahidiwa.':'Your request is awaiting LSF’s reply. A response time has not been confirmed.'}</p>:!open?<Button variant="outline" onClick={()=>setOpen(true)}>{sw?'Omba mwongozo wa LSF':'Ask LSF for guidance'}</Button>:<form className="grid gap-3" onSubmit={event=>{event.preventDefault();void submit();}}>
 <label className="grid gap-1 text-sm">{sw?'Unahitaji mwongozo kuhusu nini?':'What do you need guidance on?'}<textarea disabled={busy} value={note} onChange={event=>setNote(event.target.value)} required minLength={5} maxLength={2000} className="min-h-24 rounded-xl border p-3"/></label>
 <p className="m-0 text-sm text-neutral-600">{sw?'Timu ya msaada ya LSF itaona ujumbe huu. Weka maelezo yanayohitajika tu. Kuomba mwongozo hakubadili msaidizi aliyepangiwa kesi.':'LSF’s support team will read this note. Include only the details needed. Asking for guidance does not change the assigned helper.'}</p>
 <div className="flex gap-2"><Button type="submit" disabled={busy||note.trim().length<5}>{sw?'Tuma ombi':'Send request'}</Button><Button type="button" variant="ghost" disabled={busy} onClick={()=>setOpen(false)}>{sw?'Ghairi':'Cancel'}</Button></div></form>}
 {error&&<p role="alert" className="m-0 text-sm text-red-700">{error}</p>}{notice&&<p role="status" className="m-0 text-sm">{notice}</p>}</section>;
}
