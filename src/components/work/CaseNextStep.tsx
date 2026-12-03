import {useLayoutEffect,useRef,useState} from 'react';
import {useMutation} from 'convex/react';
import type {FunctionReturnType} from 'convex/server';
import {api} from '../../../convex/_generated/api';
import {Button} from '@/components/ui/button';
import {useLanguage} from '@/providers/LanguageProvider';
import {plainError} from '../../../shared/plainLanguage';
import {nextStepAttempt,nextStepConflict,nextStepWho,activeNextStepStatus,type NextStepAttempt,type CaseNextStep as Step} from '../../../shared/caseNextStep';
type Details=FunctionReturnType<typeof api.caseManagement.getCase>;
export function CaseNextStep({details,actorId}:{details:Details;actorId?:string}){
 const {locale}=useLanguage(),sw=locale==='sw',step=details.case.nextStep;
 const editable=Boolean(typeof details.nextStepCurrent==='boolean'&&actorId&&details.closureReadiness&&!details.outcome&&activeNextStepStatus(details.case.status));
 if(!step&&!editable)return null;
 return <section className="space-y-3 rounded-2xl border border-[#D9E8E3] bg-white p-5">
  <h2 className="text-lg font-semibold">{sw?'Hatua inayofuata':'Next step'}</h2>
  {step&&<><p className="text-sm font-medium text-[#176A67]">{nextStepWho(step.responsible,sw,Boolean(actorId))}</p><p className="whitespace-pre-wrap leading-7">{step.text}</p>{!details.nextStepCurrent&&<p className="text-sm text-amber-800">{sw?'Hii ni hatua ya awali. Hakiki na msaidizi wako kabla ya kuifuata.':'This is a previous step. Check with your helper before acting on it.'}</p>}</>}
  {!editable&&details.nextStepCurrent&&<p className="text-sm text-neutral-600">{sw?'Ikiwa haiko wazi, uliza msaidizi wako kwenye Ujumbe.':'If anything is unclear, ask your helper in Messages.'}</p>}
  {editable&&<Editor key={`${details.case._id}:${actorId}`} details={details} sw={sw}/>}
 </section>;
}
function Editor({details,sw}:{details:Details;sw:boolean}){
 const save=useMutation(api.caseManagement.setNextStep),alive=useRef(true),lock=useRef(false),attempt=useRef<NextStepAttempt<Details['case']['_id']>|null>(null);
 useLayoutEffect(()=>{alive.current=true;return()=>{alive.current=false;};},[]);
 const [editing,setEditing]=useState(false),[text,setText]=useState(''),[who,setWho]=useState<Step['responsible']>('beneficiary'),[busy,setBusy]=useState(false),[error,setError]=useState('');
 async function submit(clear=false){
  if(!alive.current||lock.current)return;lock.current=true;setBusy(true);setError('');
  try{attempt.current=nextStepAttempt(details.case,clear?null:{text,responsible:who},attempt.current,()=>crypto.randomUUID());await save(attempt.current.args);if(alive.current){setEditing(false);attempt.current=null;}}
  catch(caught){if(nextStepConflict(caught))attempt.current=null;if(alive.current)setError(plainError(caught,sw?'sw':'en',sw?'Hatua haijahifadhiwa. Hakiki kesi ujaribu tena.':'Could not save. Review the case and try again.'));}
  finally{lock.current=false;if(alive.current)setBusy(false);}
 }
 return <>{!editing?<Button variant="outline" onClick={()=>{setText(details.case.nextStep?.text??'');setWho(details.case.nextStep?.responsible??'beneficiary');attempt.current=null;setEditing(true);}}>{sw?'Weka au badili hatua':'Set or change next step'}</Button>:<div className="space-y-3">
  <p className="text-sm text-neutral-600">{sw?'Andika hatua moja fupi kwa lugha ya mwombaji. Ataiona kwenye kesi yake.':'Write one short step in the person’s language. They will see it in their case.'}</p>
  <label className="block text-sm font-medium">{sw?'Hatua inayofuata':'Next step'}<textarea className="mt-1 min-h-24 w-full rounded-xl border p-3" value={text} onChange={event=>setText(event.target.value)} maxLength={600} disabled={busy}/></label>
  <label className="block text-sm font-medium">{sw?'Nani atafanya?':'Who will act?'}<select className="ml-2 min-h-11 rounded-xl border px-3" value={who} onChange={event=>setWho(event.target.value as Step['responsible'])} disabled={busy}>{(['beneficiary','helper','together'] as const).map(value=><option key={value} value={value}>{nextStepWho(value,sw,true)}</option>)}</select></label>
  <div className="flex flex-wrap gap-2"><Button disabled={busy||text.trim().length<5} onClick={()=>void submit()}>{sw?'Hifadhi hatua':'Save next step'}</Button><Button variant="outline" disabled={busy} onClick={()=>{attempt.current=null;setEditing(false);}}>{sw?'Ghairi':'Cancel'}</Button>{details.case.nextStep&&<Button variant="ghost" disabled={busy} onClick={()=>void submit(true)}>{sw?'Ondoa hatua ya sasa':'Remove current step'}</Button>}</div>
 </div>}{error&&<p role="alert" className="text-sm text-red-700">{error}</p>}</>;
}
