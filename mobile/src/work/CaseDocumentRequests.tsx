import {useLayoutEffect,useRef,useState} from 'react';
import {Text,TextInput,View} from 'react-native';
import {useMutation} from 'convex/react';
import type {FunctionReturnType} from 'convex/server';
import type {Id} from '../../../convex/_generated/dataModel';
import {api} from '../backend/api';
import {Button} from '../components/Button';
import {IntakeSelect} from '../intake/IntakeSelect';
import {colors,type} from '../theme';
import {plainError} from '../../../shared/plainLanguage';
import {nextStepConflict} from '../../../shared/caseNextStep';
import {documentRequestAttempt,documentRequestStatus,type DocumentRequestAttempt} from '../../../shared/documentRequestActions';
type Details=FunctionReturnType<typeof api.caseManagement.getCase>;
type Document={_id:Id<'case_documents'>;name:string;status:string};
const body={fontFamily:type.regular,fontSize:14,lineHeight:21,color:colors.ink};
const input={borderWidth:1,borderColor:colors.line,borderRadius:12,padding:12,color:colors.ink,fontFamily:type.regular};
export function CaseDocumentRequests({details,documents=[],worker=false,sw}:{details:Details;documents?:Document[];worker?:boolean;sw:boolean}){
 if(!Array.isArray(details.documentRequests))return null;
 const editable=worker&&Boolean(details.closureReadiness),active=!details.outcome&&!['resolved','closed_unresolved','closed','assignment_pending'].includes(details.case.status);
 if(!editable&&!details.documentRequests.length)return null;
 return <View style={{gap:12,padding:16,borderRadius:16,backgroundColor:colors.surface}}><Text accessibilityRole="header" style={{fontFamily:type.semibold,fontSize:18,color:colors.ink}}>{sw?'Hati zilizoombwa':'Requested documents'}</Text>
 {details.documentRequests.map(request=><Request key={request._id} request={request} worker={editable} documents={documents} sw={sw}/>)}
 {editable&&active&&<Create key={details.case._id} details={details} sw={sw}/>}</View>;
}
function Create({details,sw}:{details:Details;sw:boolean}){
 const create=useMutation(api.caseDocumentRequests.create),lock=useRef(false),alive=useRef(true);
 const [open,setOpen]=useState(false),[title,setTitle]=useState(''),[reason,setReason]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState('');
 type Payload={caseId:Id<'cases'>;expectedCaseVersion:number;title:string;reason:string};
 const attempt=useRef<DocumentRequestAttempt<Payload>|null>(null);
 useLayoutEffect(()=>{alive.current=true;return()=>{alive.current=false;};},[]);
 async function submit(){if(lock.current||!alive.current)return;lock.current=true;setBusy(true);setError('');try{
  attempt.current=documentRequestAttempt({caseId:details.case._id,expectedCaseVersion:details.case.version,title:title.trim(),reason:reason.trim()},attempt.current,()=>`doc-${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`);
  await create(attempt.current.args);if(alive.current){setOpen(false);setTitle('');setReason('');attempt.current=null;}
 }catch(caught){if(nextStepConflict(caught))attempt.current=null;if(alive.current)setError(plainError(caught,sw?'sw':'en',sw?'Ombi halijahifadhiwa. Hakiki kesi ujaribu tena.':'Could not save the request. Review the case and try again.'));}finally{lock.current=false;if(alive.current)setBusy(false);}}
 return <>{!open?<Button variant="secondary" label={sw?'Omba hati':'Request a document'} onPress={()=>setOpen(true)}/>:<View style={{gap:12}}>
 <Text style={body}>{sw?'Hati gani inahitajika?':'Which document is needed?'}</Text><TextInput accessibilityLabel={sw?'Hati inayohitajika':'Document needed'} editable={!busy} maxLength={180} style={input} value={title} onChangeText={setTitle}/>
 <Text style={body}>{sw?'Itasaidiaje?':'How will it help?'}</Text><TextInput accessibilityLabel={sw?'Sababu ya kuomba hati':'Reason for this document'} editable={!busy} maxLength={500} multiline style={[input,{minHeight:80,textAlignVertical:'top'}]} value={reason} onChangeText={setReason}/>
 <Text style={body}>{sw?'Omba hati zinazohitajika tu. Mtu anaweza kusema hana hati hiyo.':'Ask only for what is needed. The person can say they do not have it.'}</Text>
 <Button disabled={busy||title.trim().length<3||reason.trim().length<5} loading={busy} label={sw?'Tuma ombi':'Send request'} onPress={()=>void submit()}/><Button variant="quiet" disabled={busy} label={sw?'Ghairi':'Cancel'} onPress={()=>{setOpen(false);attempt.current=null;setError('');}}/>
 </View>}{error&&<Text accessibilityRole="alert" style={{color:colors.danger}}>{error}</Text>}</>;
}
function Request({request,documents,worker,sw}:{request:Details['documentRequests'][number];documents:Document[];worker:boolean;sw:boolean}){
 const respond=useMutation(api.caseDocumentRequests.respond),cancel=useMutation(api.caseDocumentRequests.cancel),alive=useRef(true),lock=useRef(false);
 const [documentId,setDocumentId]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState('');
 type Payload={requestId:Id<'case_document_requests'>;expectedVersion:number;response:'provided'|'unavailable'|'cancel';documentId?:Id<'case_documents'>};
 const attempt=useRef<DocumentRequestAttempt<Payload>|null>(null);useLayoutEffect(()=>{alive.current=true;return()=>{alive.current=false;};},[]);
 async function submit(response:Payload['response']){if(lock.current||!alive.current)return;lock.current=true;setBusy(true);setError('');try{
  attempt.current=documentRequestAttempt({requestId:request._id,expectedVersion:request.version,response,...(response==='provided'?{documentId:documentId as Id<'case_documents'>}:{})},attempt.current,()=>`doc-${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`);
  const args=attempt.current.args;if(args.response==='cancel')await cancel({requestId:args.requestId,expectedVersion:args.expectedVersion,clientActionId:args.clientActionId});else await respond({...args,response:args.response});
  if(alive.current)attempt.current=null;
 }catch(caught){if(nextStepConflict(caught))attempt.current=null;if(alive.current)setError(plainError(caught,sw?'sw':'en',sw?'Jibu halijahifadhiwa. Hakiki ombi ujaribu tena.':'Could not save. Review the request and try again.'));}finally{lock.current=false;if(alive.current)setBusy(false);}}
 const choices=documents.filter(item=>['pending_review','accepted'].includes(item.status));
 return <View style={{gap:10,padding:12,borderRadius:12,borderWidth:1,borderColor:colors.line}}><Text style={[body,{fontFamily:type.semibold}]}>{request.title}</Text><Text style={body}>{request.reason}</Text><Text style={[body,{color:colors.inkMuted}]}>{documentRequestStatus(request.status,request.current,sw,worker)}</Text>
 {request.documentId&&<Text style={body}>{documents.find(item=>item._id===request.documentId)?.name??(sw?'Hati ya kesi':'Case document')}</Text>}
 {!worker&&request.current&&<><IntakeSelect sw={sw} disabled={busy} label={sw?'Chagua hati uliyoongeza kwenye kesi':'Choose a document added to this case'} value={documentId} onChange={setDocumentId} options={choices.map(item=>({value:item._id,label:item.name}))}/>
 {!choices.length&&<Text style={body}>{sw?'Ongeza hati hapa chini, kisha ichague hapa.':'Add the document below, then choose it here.'}</Text>}
 <Button disabled={busy||!documentId} loading={busy} label={sw?'Tuma hati hii':'Send this document'} onPress={()=>void submit('provided')}/><Button variant="secondary" disabled={busy} label={sw?'Sina hati hii':'I don’t have it'} onPress={()=>void submit('unavailable')}/></>}
 {worker&&request.status==='open'&&<Button variant="secondary" disabled={busy} label={sw?'Hati haihitajiki tena':'No longer needed'} onPress={()=>void submit('cancel')}/>}{error&&<Text accessibilityRole="alert" style={{color:colors.danger}}>{error}</Text>}</View>;
}
