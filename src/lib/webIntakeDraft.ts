import { acceptSuggestedIntakeIssue, type SuggestedIssue } from "../../shared/intakeClarification";
import { intakeReadiness } from '../../shared/helpIntakeContract';
import { assertHelpContextMatchesSubmission, confirmHelpFacts, emptyHelpContext, parseHelpContext, reviewHelpContext, updateHelpFacts, type ConfirmedHelpContext, type HelpFactField } from '../../shared/confirmedHelpContext';

export type Issue = 'employment' | 'land' | 'family' | 'safety' | 'consumer' | 'other';
export type Urgency = 'standard' | 'urgent' | 'immediate_safety';
export type Contact = 'in_app' | 'phone' | 'sms' | 'email' | 'none';
export type WebIntakeDraft = { id: string; story: string; issue?: Issue; region: string; district: string; desiredHelp: string; urgency: Urgency; contact: Contact; locale: 'sw' | 'en'; sourceServiceId?: string; intakeVersion?:2; context?:ConfirmedHelpContext; safeContactValue?:string; serverVersion?:number };
export const issues: Issue[] = ['employment', 'land', 'family', 'safety', 'consumer', 'other'];
export function webDraftKey(owner: string | null) { return `haki_yangu_web_intake_v2_${owner === null ? 'guest' : `user_${encodeURIComponent(owner)}`}`; }
export function newWebDraft(params: URLSearchParams, locale: 'sw'|'en' = 'sw', simplified = true): WebIntakeDraft {
  const requested = params.get('issue');
  const issue = issues.includes(requested as Issue) ? requested as Issue : simplified ? undefined : 'other';
  const requestedService = params.get('serviceId');
  const sourceServiceId = requestedService && requestedService.length <= 100 ? requestedService : undefined;
  const draft: WebIntakeDraft = { id: `web-${crypto.randomUUID()}`, story: '', issue, region: simplified ? '' : params.get('region') ?? '', district: simplified ? '' : params.get('district') ?? '', desiredHelp: '', urgency: 'standard', contact: 'in_app', locale, sourceServiceId };
  if (!simplified) return draft;
  let context = updateHelpFacts(emptyHelpContext(),{issueCategory:issue??'unknown',preferredLanguage:locale,safeContactMethod:'in_app',urgency:'standard'},'preference');
  context = updateHelpFacts(context,{searchRegion:params.get('region')?.slice(0,100),searchDistrict:params.get('district')?.slice(0,100),selectedServiceId:sourceServiceId},'directory_hint');
  return {...draft,intakeVersion:2,context};
}
export function decodeWebDraft(raw: string, owner: string | null): WebIntakeDraft {
  const envelope = JSON.parse(raw);
  if (!envelope || envelope.owner !== owner || !envelope.draft || typeof envelope.draft !== 'object') throw new Error('Draft belongs to another session');
  const d = envelope.draft;
  for (const [key, max] of Object.entries({ id: 100, story: 5000, region: 100, district: 100, desiredHelp: 1000 })) if (typeof d[key] !== 'string' || d[key].length > max) throw new Error('Unreadable draft');
  if (!d.id.trim() || (d.issue === undefined ? d.intakeVersion !== 2 : !issues.includes(d.issue)) || !['standard','urgent','immediate_safety'].includes(d.urgency) || !['in_app','phone','sms','email','none'].includes(d.contact) || !['sw','en'].includes(d.locale)) throw new Error('Unreadable draft');
  if (d.sourceServiceId !== undefined && (typeof d.sourceServiceId !== 'string' || d.sourceServiceId.length > 100)) throw new Error('Unreadable service');
  if (d.safeContactValue !== undefined && (typeof d.safeContactValue !== 'string' || d.safeContactValue.length > 254)) throw new Error('Unreadable safe contact');
  if (d.serverVersion !== undefined && (!Number.isSafeInteger(d.serverVersion) || d.serverVersion < 1)) throw new Error('Unreadable draft version');
  if (d.intakeVersion !== undefined && d.intakeVersion !== 2) throw new Error('Unreadable intake version');
  if (d.context !== undefined && d.intakeVersion !== 2) throw new Error('Unreadable intake context');
  const context = d.context === undefined ? undefined : parseHelpContext(d.context);
  const draft:WebIntakeDraft = { id: d.id, story: d.story, issue: d.issue, region: d.region, district: d.district, desiredHelp: d.desiredHelp, urgency: d.urgency, contact: d.contact, locale: d.locale, sourceServiceId: d.sourceServiceId,
    ...(d.intakeVersion === 2 ? {intakeVersion:2 as const} : {}),...(context ? {context} : {}),...(d.safeContactValue !== undefined ? {safeContactValue:d.safeContactValue} : {}),...(d.serverVersion !== undefined ? {serverVersion:d.serverVersion} : {}) };
  if (context) assertHelpContextMatchesSubmission(context,webDraftSubmission(draft));
  return draft;
}
export function webDraftSubmission(draft:WebIntakeDraft) {
  return {intakeVersion:draft.intakeVersion,description:draft.story,issueCategory:draft.issue,region:draft.region,district:draft.district,
    desiredHelp:draft.desiredHelp,safeContactMethod:draft.contact,safeContactValue:draft.safeContactValue,preferredLanguage:draft.locale,urgency:draft.urgency,sourceServiceId:draft.sourceServiceId};
}
const draftFactMap = {story:'description',issue:'issueCategory',region:'incidentRegion',district:'incidentDistrict',desiredHelp:'desiredHelp',contact:'safeContactMethod',locale:'preferredLanguage',urgency:'urgency',sourceServiceId:'selectedServiceId'} as const;
function draftFacts(draft:WebIntakeDraft) {
  return Object.fromEntries(Object.entries(draftFactMap).map(([key,field])=>[field,draft[key as keyof typeof draftFactMap]])) as Partial<Record<HelpFactField,string|undefined>>;
}
export function updateWebDraft(draft:WebIntakeDraft, changes:Partial<Omit<WebIntakeDraft,'id'|'intakeVersion'|'context'>>) {
  const patch = {...changes};
  if (patch.contact !== undefined && patch.contact !== draft.contact && patch.safeContactValue === undefined) patch.safeContactValue = undefined;
  if (patch.region !== undefined && patch.region !== draft.region && patch.district === undefined) patch.district = '';
  const next = {...draft,...patch};
  if (draft.intakeVersion !== 2) return next;
  const facts = Object.fromEntries(Object.entries(draftFactMap).filter(([key])=>Object.prototype.hasOwnProperty.call(patch,key)).map(([key,field])=>[field,patch[key as keyof typeof patch]])) as Partial<Record<HelpFactField,string|undefined>>;
  const context = draft.context ?? updateHelpFacts(emptyHelpContext(),draftFacts(draft),'preference');
  let updated = updateHelpFacts(context,facts);
  if (Object.prototype.hasOwnProperty.call(patch,'safeContactValue') && patch.safeContactValue !== draft.safeContactValue && updated.revision === context.revision) {
    if (context.revision >= Number.MAX_SAFE_INTEGER) throw new Error('Help context revision limit');
    updated = {schemaVersion:2,revision:context.revision+1,facts:context.facts};
  }
  return {...next,context:updated};
}
/** Called by the explicit review action, never by a model or draft restoration. */
export function reviewWebDraft(draft:WebIntakeDraft):WebIntakeDraft {
  const upgraded = {...draft,intakeVersion:2 as const};
  if (!webDraftReady(upgraded)) throw new Error('Complete the request details before review');
  const context = draft.context ?? updateHelpFacts(emptyHelpContext(),draftFacts(draft),'preference');
  assertHelpContextMatchesSubmission(context,webDraftSubmission(upgraded));
  const fields = context.facts.filter(fact=>Object.values(draftFactMap).includes(fact.field as typeof draftFactMap[keyof typeof draftFactMap])).map(fact=>fact.field);
  return {...upgraded,context:reviewHelpContext(confirmHelpFacts(context,fields),draft.safeContactValue)};
}
export function webDraftReady(draft: WebIntakeDraft) {
  return intakeReadiness(webDraftSubmission(draft), { minimumDescriptionLength: 10, minimumDesiredHelpLength: 3 }).ready;
}

export function acceptWebIssueSuggestion(draft: WebIntakeDraft, issue: SuggestedIssue): WebIntakeDraft {
  if (!draft.context) return draft;
  const result = acceptSuggestedIntakeIssue(draft.context,issue);
  return result.applied ? {...draft,issue,context:result.context} : draft;
}
