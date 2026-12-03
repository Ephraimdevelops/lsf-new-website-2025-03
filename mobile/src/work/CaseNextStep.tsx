import {useLayoutEffect,useRef,useState} from 'react';
import {useMutation} from 'convex/react';
import type {FunctionReturnType} from 'convex/server';
import {Text,TextInput,View} from 'react-native';
import {api} from '../backend/api';
import {Button} from '../components/Button';
import {IntakeSelect} from '../intake/IntakeSelect';
import {colors,type} from '../theme';
import {plainError} from '../../../shared/plainLanguage';
import {nextStepAttempt,nextStepConflict,nextStepWho,activeNextStepStatus,type NextStepAttempt,type CaseNextStep as Step} from '../../../shared/caseNextStep';
type Details=FunctionReturnType<typeof api.caseManagement.getCase>;
export function CaseNextStep({details,actorId,sw}:{details:Details;actorId?:string;sw:boolean}){
 const step=details.case.nextStep,editable=Boolean(typeof details.nextStepCurrent==='boolean'&&actorId&&details.closureReadiness&&!details.outcome&&activeNextStepStatus(details.case.status));
 if(!step&&!editable)return null;
 return <View style={{gap:12,padding:16,borderRadius:16,backgroundColor:colors.surface,marginBottom:16}}>
  <Text accessibilityRole="header" style={{fontFamily:type.semibold,fontSize:18,color:colors.ink}}>{sw?'Hatua inayofuata':'Next step'}</Text>
  {step&&<><Text style={{fontFamily:type.medium,color:colors.teal}}>{nextStepWho(step.responsible,sw,Boolean(actorId))}</Text><Text style={{fontFamily:type.regular,fontSize:16,lineHeight:24,color:colors.ink}}>{step.text}</Text>{!details.nextStepCurrent&&<Text style={{color:colors.inkMuted}}>{sw?'Hii ni hatua ya awali. Hakiki na msaidizi wako kabla ya kuifuata.':'This is a previous step. Check with your helper before acting on it.'}</Text>}</>}
  {!editable&&details.nextStepCurrent&&<Text style={{color:colors.inkMuted}}>{sw?'Ikiwa haiko wazi, uliza msaidizi wako kwenye Ujumbe.':'If anything is unclear, ask your helper in Messages.'}</Text>}
  {editable&&<Editor key={`${details.case._id}:${actorId}`} details={details} sw={sw}/>}
 </View>;
}
function Editor({details,sw}:{details:Details;sw:boolean}){
 const save=useMutation(api.caseManagement.setNextStep),alive=useRef(true),lock=useRef(false),attempt=useRef<NextStepAttempt<Details['case']['_id']>|null>(null);
 useLayoutEffect(()=>{alive.current=true;return()=>{alive.current=false;};},[]);
 const [editing,setEditing]=useState(false),[text,setText]=useState(''),[who,setWho]=useState<Step['responsible']>('beneficiary'),[busy,setBusy]=useState(false),[error,setError]=useState('');
 async function submit(clear=false){
  if(!alive.current||lock.current)return;lock.current=true;setBusy(true);setError('');
  try{attempt.current=nextStepAttempt(details.case,clear?null:{text,responsible:who},attempt.current,()=>`next-${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`);await save(attempt.current.args);if(alive.current){setEditing(false);attempt.current=null;}}
  catch(caught){if(nextStepConflict(caught))attempt.current=null;if(alive.current)setError(plainError(caught,sw?'sw':'en',sw?'Hatua haijahifadhiwa. Hakiki kesi ujaribu tena.':'Could not save. Review the case and try again.'));}
  finally{lock.current=false;if(alive.current)setBusy(false);}
 }
 return <>{!editing?<Button variant="secondary" label={sw?'Weka au badili hatua':'Set or change next step'} onPress={()=>{setText(details.case.nextStep?.text??'');setWho(details.case.nextStep?.responsible??'beneficiary');attempt.current=null;setEditing(true);}}/>:<View style={{gap:12}}>
  <Text style={{color:colors.inkMuted}}>{sw?'Andika hatua moja fupi kwa lugha ya mwombaji. Ataiona kwenye kesi yake.':'Write one short step in the person’s language. They will see it in their case.'}</Text>
  <TextInput accessibilityLabel={sw?'Hatua inayofuata':'Next step'} value={text} onChangeText={setText} editable={!busy} multiline maxLength={600} style={{minHeight:96,borderWidth:1,borderColor:colors.line,borderRadius:12,padding:12,color:colors.ink,fontFamily:type.regular,fontSize:16}}/>
  <IntakeSelect sw={sw} disabled={busy} label={sw?'Nani atafanya?':'Who will act?'} value={who} onChange={value=>setWho(value as Step['responsible'])} options={(['beneficiary','helper','together'] as const).map(value=>({value,label:nextStepWho(value,sw,true)}))}/>
  <Button disabled={busy||text.trim().length<5} loading={busy} label={sw?'Hifadhi hatua':'Save next step'} onPress={()=>void submit()}/><Button variant="quiet" disabled={busy} label={sw?'Ghairi':'Cancel'} onPress={()=>{attempt.current=null;setEditing(false);}}/>{details.case.nextStep&&<Button variant="quiet" disabled={busy} label={sw?'Ondoa hatua ya sasa':'Remove current step'} onPress={()=>void submit(true)}/>} 
 </View>}{error&&<Text accessibilityRole="alert" style={{color:colors.burgundy}}>{error}</Text>}</>;
}
