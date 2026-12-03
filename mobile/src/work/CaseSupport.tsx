import {useLayoutEffect,useRef,useState} from 'react';
import {Text,TextInput,View} from 'react-native';
import {useMutation} from 'convex/react';
import type {FunctionArgs,FunctionReturnType} from 'convex/server';
import {api} from '../backend/api';
import {Button} from '../components/Button';
import {colors,type} from '../theme';
import {displayLabel,plainError} from '../../../shared/plainLanguage';
import {documentRequestAttempt,type DocumentRequestAttempt} from '../../../shared/documentRequestActions';
type Details=FunctionReturnType<typeof api.caseManagement.getCase>;
type Payload=Omit<FunctionArgs<typeof api.paralegals.requestSupport>,'clientActionId'>;
const body={fontFamily:type.regular,fontSize:14,lineHeight:21,color:colors.ink};
export function CaseSupport({details,sw}:{details:Details;sw:boolean}){
 if(!Array.isArray(details.workerSupportRequests))return null;
 return <Panel key={details.case._id} details={details} sw={sw}/>;
}
function Panel({details,sw}:{details:Details;sw:boolean}){
 const request=useMutation(api.paralegals.requestSupport),alive=useRef(true),lock=useRef(false),attempt=useRef<DocumentRequestAttempt<Payload>|null>(null);
 const [open,setOpen]=useState(false),[note,setNote]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
 useLayoutEffect(()=>{alive.current=true;return()=>{alive.current=false;attempt.current=null;};},[]);
 const [history,setHistory]=useState(false);
 const latest=details.workerSupportRequests[0],waiting=details.workerSupportRequests.some(item=>['submitted','in_review'].includes(item.status));
 async function submit(){if(lock.current||!alive.current)return;lock.current=true;setBusy(true);setError('');setNotice('');try{
  attempt.current=documentRequestAttempt<Payload>({caseId:details.case._id,type:'supervisor',note:note.trim()},attempt.current,()=>`support-${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`);
  await request(attempt.current.args);if(alive.current){attempt.current=null;setOpen(false);setNote('');setNotice(sw?'Ombi la mwongozo limepokelewa.':'Your guidance request has been received.');}
 }catch(caught){if(alive.current)setError(plainError(caught,sw?'sw':'en',sw?'Hatukuweza kuthibitisha ombi. Maelezo yako bado yapo; jaribu tena.':'Could not confirm the request. Your note is still here; try again.'));}finally{lock.current=false;if(alive.current)setBusy(false);}}
 return <View style={{gap:12,padding:16,borderRadius:16,backgroundColor:colors.surface,marginBottom:16}}><Text accessibilityRole="header" style={[body,{fontFamily:type.semibold,fontSize:18}]}>{sw?'Mwongozo wa LSF':'LSF guidance'}</Text>
 {(history?details.workerSupportRequests:details.workerSupportRequests.slice(0,1)).map(item=><View key={item._id} style={{gap:8,padding:12,borderWidth:1,borderColor:colors.line,borderRadius:12}}><Text style={[body,{fontFamily:type.semibold}]}>{displayLabel(item.status,sw?'sw':'en')}</Text><Text style={body}>{item.note}</Text>{item.responseNote&&<Text style={body}>{sw?'Mwongozo wa LSF: ':'LSF guidance: '}{item.responseNote}</Text>}</View>)}
 {details.workerSupportRequests.length>1&&<Button variant="quiet" label={history?(sw?'Ficha maombi ya awali':'Hide previous requests'):(sw?'Maombi ya awali':'Previous requests')} onPress={()=>setHistory(value=>!value)}/>}
 {waiting?<Text style={body}>{sw?'LSF bado haijajibu ombi lako. Hakuna muda wa majibu ulioahidiwa.':'Your request is awaiting LSF’s reply. A response time has not been confirmed.'}</Text>:!open?<Button variant="secondary" label={sw?'Omba mwongozo wa LSF':'Ask LSF for guidance'} onPress={()=>setOpen(true)}/>:<View style={{gap:12}}>
 <Text style={body}>{sw?'Unahitaji mwongozo kuhusu nini?':'What do you need guidance on?'}</Text><TextInput accessibilityLabel={sw?'Ombi la mwongozo wa LSF':'LSF guidance request'} editable={!busy} multiline maxLength={2000} value={note} onChangeText={setNote} style={{minHeight:96,borderWidth:1,borderColor:colors.line,borderRadius:12,padding:12,textAlignVertical:'top',color:colors.ink,fontFamily:type.regular}}/>
 <Text style={body}>{sw?'Timu ya msaada ya LSF itaona ujumbe huu. Weka maelezo yanayohitajika tu. Kuomba mwongozo hakubadili msaidizi aliyepangiwa kesi.':'LSF’s support team will read this note. Include only the details needed. Asking for guidance does not change the assigned helper.'}</Text>
 <Button disabled={busy||note.trim().length<5} loading={busy} label={sw?'Tuma ombi':'Send request'} onPress={()=>void submit()}/><Button variant="quiet" disabled={busy} label={sw?'Ghairi':'Cancel'} onPress={()=>setOpen(false)}/></View>}
 {error&&<Text accessibilityRole="alert" style={{color:colors.danger}}>{error}</Text>}{notice&&<Text style={body}>{notice}</Text>}</View>;
}
