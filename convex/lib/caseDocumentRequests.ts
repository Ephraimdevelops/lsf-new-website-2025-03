import type { Doc } from '../_generated/dataModel';
import type { MutationCtx, QueryCtx } from '../_generated/server';
import { canAccessCaseParticipant, getActorRoleSet } from './hakiYangu';
export function documentRequestWorkOpen(record: Doc<'cases'>) {
 return !['resolved','closed_unresolved','closed','assignment_pending'].includes(record.status);
}
export async function documentRequestAuthorCurrent(ctx:QueryCtx|MutationCtx,record:Doc<'cases'>,author:Doc<'users'>['_id']) {
 const user=await ctx.db.get(author);if(!user||user.isDeleted)return false;
 const roles=await getActorRoleSet(ctx,author);
 if(roles.has('admin')||roles.has('supervisor'))return true;
 const participant=await ctx.db.query('case_participants').withIndex('by_case_user',q=>q.eq('caseId',record._id).eq('userId',author)).unique();
 return Boolean(participant&&await canAccessCaseParticipant(ctx,participant,roles,record));
}
