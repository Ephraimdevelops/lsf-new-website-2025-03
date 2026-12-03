import { intakeReadiness } from "../../../shared/helpIntakeContract";
import { assertHelpContextMatchesSubmission, confirmHelpFacts, emptyHelpContext, parseHelpContext, reviewHelpContext, updateHelpFacts, type HelpFactField, type HelpFactOrigin } from "../../../shared/confirmedHelpContext";
import type { IntakeDraft } from "./IntakeDraftContext";

const factMap = {
  description:"description",issueCategory:"issueCategory",desiredHelp:"desiredHelp",
  region:"incidentRegion",district:"incidentDistrict",safeContactMethod:"safeContactMethod",
  preferredLanguage:"preferredLanguage",preferredLanguageOther:"preferredLanguageOther",
  urgency:"urgency",sourceServiceId:"selectedServiceId",
} as const;
export type DraftUpdateOptions = { area?: "search"; origin?: HelpFactOrigin };
export function nativeDraftSubmission(draft:IntakeDraft) {
  return {intakeVersion:draft.intakeVersion,description:draft.description,issueCategory:draft.issueCategory,
    desiredHelp:draft.desiredHelp,region:draft.region,district:draft.district,safeContactMethod:draft.safeContactMethod,
    safeContactValue:draft.safeContactValue,preferredLanguage:draft.preferredLanguage,
    preferredLanguageOther:draft.preferredLanguageOther,urgency:draft.urgency,sourceServiceId:draft.sourceServiceId};
}
function draftFacts(draft:IntakeDraft) {
  return Object.fromEntries(Object.entries(factMap).map(([key,field])=>[field,draft[key as keyof typeof factMap]])) as Partial<Record<HelpFactField,string|undefined>>;
}
export function initialNativeContext(draft:IntakeDraft) {
  return updateHelpFacts(emptyHelpContext(),draftFacts(draft),'preference');
}
function evidenceSelection(draft:IntakeDraft) {
  return JSON.stringify((draft.evidence??[]).map(({uri,name,mimeType,size})=>({uri,name,mimeType,size})));
}
export function nativeReviewKey(draft:IntakeDraft) {
  return JSON.stringify([nativeDraftSubmission(draft),draft.locale,draft.occurredOn,draft.involvedParties,evidenceSelection(draft)]);
}
// Only inputs that can change eligibility invalidate a prepared candidate list.
// Documents/contact changes still invalidate permission through nativeReviewKey.
export function nativeMatchingKey(draft:IntakeDraft){
  return JSON.stringify([draft.clientRequestId,draft.description.trim(),draft.issueCategory,draft.desiredHelp.trim(),draft.region,draft.district,draft.preferredLanguage,draft.preferredLanguageOther,draft.urgency,draft.sourceServiceId]);
}

/** Receipt/version acknowledgements preserve review; edits and new evidence do not. */
export function updateNativeDraft(current:IntakeDraft, updates:Partial<IntakeDraft>, options:DraftUpdateOptions = {}):IntakeDraft {
  const patch={...updates};
  if (options.area==='search') { delete patch.region; delete patch.district; }
  else if (patch.region!==undefined&&patch.region!==current.region&&patch.district===undefined) patch.district='';
  if (patch.safeContactMethod!==undefined&&patch.safeContactMethod!==current.safeContactMethod&&patch.safeContactValue===undefined) patch.safeContactValue=undefined;
  const next={...current,...patch};
  if (next.intakeVersion!==2&&!next.intakeContext&&options.area!=='search') return next;
  if (patch.intakeContext) {
    const context=parseHelpContext(patch.intakeContext);
    assertHelpContextMatchesSubmission(context,nativeDraftSubmission(next));
    return {...next,intakeVersion:2,intakeContext:context};
  }
  const before=current.intakeContext??initialNativeContext(current);
  const changes=Object.fromEntries(Object.entries(factMap).filter(([key])=>Object.prototype.hasOwnProperty.call(patch,key)).map(([key,field])=>[field,patch[key as keyof typeof factMap]])) as Partial<Record<HelpFactField,string|undefined>>;
  let context=updateHelpFacts(before,changes,options.origin??'user');
  if(options.area==='search') context=updateHelpFacts(context,{searchRegion:updates.region,searchDistrict:updates.district},'directory_hint');
  // A search/default suggestion cannot overwrite a confirmed issue/contact/etc.
  // Keep the UI/root in sync with whatever the common fact reducer retained.
  for(const [key,field] of Object.entries(factMap)) {
    if(!Object.prototype.hasOwnProperty.call(patch,key)) continue;
    const fact=context.facts.find(item=>item.field===field);
    // Keep the user's in-progress whitespace; trimming a controlled text input
    // here would remove every space as it is typed. The server normalises it.
    if((options.origin??'user')==='user'&&!(key==='issueCategory'&&fact?.value==='unknown')) continue;
    (next as unknown as Record<string,unknown>)[key]=key==='issueCategory'&&fact?.value==='unknown'?undefined:fact?.value??(key==='issueCategory'||key==='sourceServiceId'?undefined:'');
  }
  const otherDetailsChanged=next.safeContactValue!==current.safeContactValue||next.occurredOn!==current.occurredOn||next.involvedParties!==current.involvedParties||evidenceSelection(next)!==evidenceSelection(current);
  if(otherDetailsChanged&&context.revision===before.revision) {
    if(before.revision>=Number.MAX_SAFE_INTEGER) throw new Error('Help context revision limit');
    context={schemaVersion:2,revision:before.revision+1,facts:before.facts};
  }
  return {...next,intakeVersion:2,intakeContext:context};
}

export function nativeDraftReady(draft:IntakeDraft) {
  return intakeReadiness({...nativeDraftSubmission(draft),intakeVersion:2}).ready;
}
/** Only the explicit review/consent UI calls this; AI and restores never do. */
export function reviewNativeDraft(draft:IntakeDraft):IntakeDraft {
  const next={...draft,intakeVersion:2 as const};
  if(!nativeDraftReady(next)) throw new Error('Complete the request details before review');
  const context=next.intakeContext??initialNativeContext(next);
  assertHelpContextMatchesSubmission(context,nativeDraftSubmission(next));
  const reviewFields=context.facts.filter(fact=>(Object.values(factMap) as readonly string[]).includes(fact.field)).map(fact=>fact.field);
  return {...next,intakeContext:reviewHelpContext(confirmHelpFacts(context,reviewFields),next.safeContactValue)};
}
