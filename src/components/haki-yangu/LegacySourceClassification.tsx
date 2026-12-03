import {useState} from 'react';
import {useMutation,useQuery} from 'convex/react';
import {toast} from 'sonner';
import {api} from '../../../convex/_generated/api';
import type {Doc} from '../../../convex/_generated/dataModel';
import {sourceMetadataSnapshot} from '../../../convex/lib/saadaSourceMetadata';
import {Button} from '@/components/ui/button';
import {usePlainError} from '@/i18n/usePlainError';

export default function LegacySourceClassification({source}:{source:Doc<'documents'>}){
 const capabilities=useQuery(api.ops.getSystemStatus,{}),classify=useMutation(api.sara.classifyLegacyLegalSource),readError=usePlainError();
 const [open,setOpen]=useState(false),[checked,setChecked]=useState(false),[reason,setReason]=useState(''),[busy,setBusy]=useState(false),[snapshot,setSnapshot]=useState('');
 if(capabilities?.legacySourceClassificationAvailable!==true||source.sourceType||source.approvalStatus!=='approved')return null;
 if(!open)return <Button className="mt-3" variant="outline" onClick={()=>{setSnapshot(sourceMetadataSnapshot(source));setChecked(false);setReason('');setOpen(true);}}>Classify reviewed legal source</Button>;
 return <form className="mt-3 space-y-3 rounded-xl border bg-white p-4" onSubmit={async event=>{
  event.preventDefault();if(busy||!checked||reason.trim().length<20)return;setBusy(true);
  try{await classify({id:source._id,expectedSnapshot:snapshot,legalSourceConfirmed:true,reason});toast.success('Legal classification recorded. Existing approval and review date were preserved.');setOpen(false);}
  catch(error){toast.error(readError(error,'Could not record classification.'));}finally{setBusy(false);}
 }}>
  <p className="text-sm leading-6">Check the document and publisher before choosing this use. This labels already reviewed law or legal guidance. It does not approve amendments, renew the review date or publish an LSF report. Another administrator must confirm if you uploaded the source.</p>
  <label className="flex min-h-11 items-start gap-3 text-sm"><input type="checkbox" className="mt-1" checked={checked} disabled={busy} onChange={event=>setChecked(event.target.checked)}/>I checked this is law or legal guidance, not an institutional report or unpublished draft.</label>
  <label className="block text-sm">Classification evidence or reason<textarea className="mt-1 w-full rounded-lg border p-3" minLength={20} maxLength={2000} required disabled={busy} value={reason} onChange={event=>setReason(event.target.value)}/></label>
  <div className="flex flex-wrap gap-2"><Button type="submit" disabled={busy||!checked||reason.trim().length<20}>{busy?'Saving…':'Record legal classification'}</Button><Button type="button" variant="outline" disabled={busy} onClick={()=>setOpen(false)}>Cancel</Button></div>
 </form>;
}
