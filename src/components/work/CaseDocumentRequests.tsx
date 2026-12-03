import {useLayoutEffect,useRef,useState} from 'react';
import {useMutation} from 'convex/react';
import type {FunctionReturnType} from 'convex/server';
import type {Id} from '../../../convex/_generated/dataModel';
import {api} from '../../../convex/_generated/api';
import {Button} from '@/components/ui/button';
import {useLanguage} from '@/providers/LanguageProvider';
import {plainError} from '../../../shared/plainLanguage';
import {nextStepConflict} from '../../../shared/caseNextStep';
import {documentRequestAttempt,documentRequestStatus,type DocumentRequestAttempt} from '../../../shared/documentRequestActions';
type Details=FunctionReturnType<typeof api.caseManagement.getCase>;
type Document={_id:Id<'case_documents'>;name:string;status:string};
export function CaseDocumentRequests({details,documents=[],worker=false}:{details:Details;documents?:Document[];worker?:boolean}){
 const {locale}=useLanguage(),sw=locale==='sw';
 if(!Array.isArray(details.documentRequests))return null;
 const editable=worker&&Boolean(details.closureReadiness),active=!details.outcome&&!['resolved','closed_unresolved','closed','assignment_pending'].includes(details.case.status);
 if(!editable&&!details.documentRequests.length)return null;
 return <section className="grid gap-3 rounded-2xl border bg-white p-4"><h3 className="m-0 text-base font-semibold">{sw?'Hati zilizoombwa':'Requested documents'}</h3>
 {details.documentRequests.map(request=><Request key={request._id} request={request} worker={editable} documents={documents} sw={sw}/>)}
 {editable&&active&&<Create key={details.case._id} details={details} sw={sw}/>}
 </section>;
}
function Create({details,sw}:{details:Details;sw:boolean}){
 const create=useMutation(api.caseDocumentRequests.create),lock=useRef(false),alive=useRef(true);
 const [open,setOpen]=useState(false),[title,setTitle]=useState(''),[reason,setReason]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState('');
 type Payload={caseId:Id<'cases'>;expectedCaseVersion:number;title:string;reason:string};
 const attempt=useRef<DocumentRequestAttempt<Payload>|null>(null);
 useLayoutEffect(()=>{alive.current=true;return()=>{alive.current=false;};},[]);
 async function submit(){if(lock.current||!alive.current)return;lock.current=true;setBusy(true);setError('');try{
  attempt.current=documentRequestAttempt({caseId:details.case._id,expectedCaseVersion:details.case.version,title:title.trim(),reason:reason.trim()},attempt.current,()=>crypto.randomUUID());
  await create(attempt.current.args);if(alive.current){setOpen(false);setTitle('');setReason('');attempt.current=null;}
 }catch(caught){if(nextStepConflict(caught))attempt.current=null;if(alive.current)setError(plainError(caught,sw?'sw':'en',sw?'Ombi halijahifadhiwa. Hakiki kesi ujaribu tena.':'Could not save the request. Review the case and try again.'));}finally{lock.current=false;if(alive.current)setBusy(false);}}
 return <>{!open?<Button variant="outline" onClick={()=>setOpen(true)}>{sw?'Omba hati':'Request a document'}</Button>:<form className="grid gap-3" onSubmit={event=>{event.preventDefault();void submit();}}>
 <label className="grid gap-1 text-sm">{sw?'Hati gani inahitajika?':'Which document is needed?'}<input disabled={busy} required minLength={3} maxLength={180} className="rounded-xl border p-3" value={title} onChange={event=>setTitle(event.target.value)}/></label>
 <label className="grid gap-1 text-sm">{sw?'Itasaidiaje?':'How will it help?'}<textarea disabled={busy} required minLength={5} maxLength={500} className="rounded-xl border p-3" value={reason} onChange={event=>setReason(event.target.value)}/></label>
 <p className="m-0 text-sm text-neutral-600">{sw?'Omba hati zinazohitajika tu. Mtu anaweza kusema hana hati hiyo.':'Ask only for what is needed. The person can say they do not have it.'}</p>
 <div className="flex gap-2"><Button disabled={busy} type="submit">{sw?'Tuma ombi':'Send request'}</Button><Button variant="ghost" disabled={busy} type="button" onClick={()=>{setOpen(false);attempt.current=null;setError('');}}>{sw?'Ghairi':'Cancel'}</Button></div></form>}{error&&<p role="alert" className="text-sm text-red-700">{error}</p>}</>;
}
function Request({request,documents,worker,sw}:{request:Details['documentRequests'][number];documents:Document[];worker:boolean;sw:boolean}){
 const respond=useMutation(api.caseDocumentRequests.respond),cancel=useMutation(api.caseDocumentRequests.cancel),alive=useRef(true),lock=useRef(false);
 const [documentId,setDocumentId]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState('');
 type Payload={requestId:Id<'case_document_requests'>;expectedVersion:number;response:'provided'|'unavailable'|'cancel';documentId?:Id<'case_documents'>};
 const attempt=useRef<DocumentRequestAttempt<Payload>|null>(null);useLayoutEffect(()=>{alive.current=true;return()=>{alive.current=false;};},[]);
 async function submit(response:Payload['response']){if(lock.current||!alive.current)return;lock.current=true;setBusy(true);setError('');try{
  attempt.current=documentRequestAttempt({requestId:request._id,expectedVersion:request.version,response,...(response==='provided'?{documentId:documentId as Id<'case_documents'>}:{})},attempt.current,()=>crypto.randomUUID());
  const args=attempt.current.args;if(args.response==='cancel')await cancel({requestId:args.requestId,expectedVersion:args.expectedVersion,clientActionId:args.clientActionId});else await respond({...args,response:args.response});
  if(alive.current)attempt.current=null;
 }catch(caught){if(nextStepConflict(caught))attempt.current=null;if(alive.current)setError(plainError(caught,sw?'sw':'en',sw?'Jibu halijahifadhiwa. Hakiki ombi ujaribu tena.':'Could not save. Review the request and try again.'));}finally{lock.current=false;if(alive.current)setBusy(false);}}
 const choices=documents.filter(item=>['pending_review','accepted'].includes(item.status));
 return <article className="grid gap-2 rounded-xl bg-neutral-50 p-3"><p className="m-0 font-medium break-words">{request.title}</p><p className="m-0 whitespace-pre-wrap break-words text-sm">{request.reason}</p><p className="m-0 text-sm text-neutral-600">{documentRequestStatus(request.status,request.current,sw,worker)}</p>
 {request.documentId&&<p className="m-0 text-sm">{documents.find(item=>item._id===request.documentId)?.name??(sw?'Hati ya kesi':'Case document')}</p>}
 {!worker&&request.current&&<><label className="grid gap-1 text-sm">{sw?'Chagua hati uliyoongeza kwenye kesi':'Choose a document added to this case'}<select disabled={busy} className="rounded-lg border p-2" value={documentId} onChange={event=>setDocumentId(event.target.value)}><option value="">{sw?'Chagua hati':'Choose document'}</option>{choices.map(item=><option key={item._id} value={item._id}>{item.name}</option>)}</select></label>{!choices.length&&<p className="m-0 text-sm">{sw?'Ongeza hati hapa chini, kisha ichague hapa.':'Add the document below, then choose it here.'}</p>}<div className="flex flex-wrap gap-2"><Button disabled={busy||!documentId} onClick={()=>void submit('provided')}>{sw?'Tuma hati hii':'Send this document'}</Button><Button variant="outline" disabled={busy} onClick={()=>void submit('unavailable')}>{sw?'Sina hati hii':'I don’t have it'}</Button></div></>}
 {worker&&request.status==='open'&&<Button variant="outline" disabled={busy} onClick={()=>void submit('cancel')}>{sw?'Hati haihitajiki tena':'No longer needed'}</Button>}{error&&<p role="alert" className="m-0 text-sm text-red-700">{error}</p>}</article>;
}
