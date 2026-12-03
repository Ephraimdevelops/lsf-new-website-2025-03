import type {Doc} from '../_generated/dataModel';
import type {QueryCtx,MutationCtx} from '../_generated/server';
import {readableRoutineOffer} from './routineRouting';
import {hasCurrentRoutineCasePermission} from './routineCaseAccess';
/** Truthful current progress; never changes consent, assigns a helper or discloses why authority ended. */
export async function routingAttemptAvailability(ctx:QueryCtx|MutationCtx,attempt:Doc<'help_routing_consents'>,request:Doc<'legal_help_requests'>,record:Doc<'cases'>|null){
 if(!['offered','accepted'].includes(attempt.status)||attempt.status==='offered'&&attempt.expiresAt<=Date.now())return 'ended' as const;
 if(!record||record._id!==attempt.caseId||record.creationSource!=='automatic'||record.sourceRequestId!==request._id||record.beneficiaryId!==attempt.ownerId||request.ownerId!==attempt.ownerId||request.status!=='converted_to_case'||!attempt.assignmentId)return 'unavailable' as const;
 const assignment=await ctx.db.get(attempt.assignmentId);
 if(!assignment||assignment.routingConsentId!==attempt._id||assignment.assigneeId!==attempt.providerId||assignment.caseId!==record._id)return 'unavailable' as const;
 if(attempt.status==='offered')return await readableRoutineOffer(ctx,assignment,attempt.providerId)?'waiting' as const:'unavailable' as const;
 const participant=await ctx.db.query('case_participants').withIndex('by_case_user',q=>q.eq('caseId',record._id).eq('userId',attempt.providerId)).unique();
 return participant&&['paralegal','provider_staff'].includes(participant.role)&&participant.role===assignment.assigneeRole&&participant.organizationId===attempt.organizationId&&await hasCurrentRoutineCasePermission(ctx,participant,record)?'active' as const:'unavailable' as const;
}
