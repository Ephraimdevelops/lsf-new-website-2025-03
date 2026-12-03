/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as accessRequests from "../accessRequests.js";
import type * as accountDeletion from "../accountDeletion.js";
import type * as admin from "../admin.js";
import type * as aiCorrections from "../aiCorrections.js";
import type * as aiQuality from "../aiQuality.js";
import type * as aiUsage from "../aiUsage.js";
import type * as analytics from "../analytics.js";
import type * as caseDocumentRequests from "../caseDocumentRequests.js";
import type * as caseManagement from "../caseManagement.js";
import type * as caseReporting from "../caseReporting.js";
import type * as chatbotProxy from "../chatbotProxy.js";
import type * as clerkSms from "../clerkSms.js";
import type * as conversationMemory from "../conversationMemory.js";
import type * as crons from "../crons.js";
import type * as debug from "../debug.js";
import type * as directoryResearch from "../directoryResearch.js";
import type * as documentBrief from "../documentBrief.js";
import type * as embeddingMaintenance from "../embeddingMaintenance.js";
import type * as formSubmissions from "../formSubmissions.js";
import type * as hakiYanguSeed from "../hakiYanguSeed.js";
import type * as helpExceptions from "../helpExceptions.js";
import type * as helpRouting from "../helpRouting.js";
import type * as hero from "../hero.js";
import type * as heros from "../heros.js";
import type * as http from "../http.js";
import type * as init from "../init.js";
import type * as intakeAudio from "../intakeAudio.js";
import type * as intakeClarification from "../intakeClarification.js";
import type * as intakeClarificationActions from "../intakeClarificationActions.js";
import type * as journeyAnalytics from "../journeyAnalytics.js";
import type * as justiceServices from "../justiceServices.js";
import type * as legalHelp from "../legalHelp.js";
import type * as lib_aiCorrections from "../lib/aiCorrections.js";
import type * as lib_aiPricing from "../lib/aiPricing.js";
import type * as lib_answerEvidenceDelivery from "../lib/answerEvidenceDelivery.js";
import type * as lib_appConversation from "../lib/appConversation.js";
import type * as lib_audioDuration from "../lib/audioDuration.js";
import type * as lib_auth from "../lib/auth.js";
import type * as lib_baseRoleLifecycle from "../lib/baseRoleLifecycle.js";
import type * as lib_caseCreation from "../lib/caseCreation.js";
import type * as lib_caseDocumentRequests from "../lib/caseDocumentRequests.js";
import type * as lib_caseLifecycle from "../lib/caseLifecycle.js";
import type * as lib_caseParticipantAccess from "../lib/caseParticipantAccess.js";
import type * as lib_caseRetry from "../lib/caseRetry.js";
import type * as lib_clerkSms from "../lib/clerkSms.js";
import type * as lib_conversationContract from "../lib/conversationContract.js";
import type * as lib_conversationQualityCases from "../lib/conversationQualityCases.js";
import type * as lib_conversationState from "../lib/conversationState.js";
import type * as lib_directoryLifecycle from "../lib/directoryLifecycle.js";
import type * as lib_geography from "../lib/geography.js";
import type * as lib_guideLifecycle from "../lib/guideLifecycle.js";
import type * as lib_guideSearch from "../lib/guideSearch.js";
import type * as lib_hakiYangu from "../lib/hakiYangu.js";
import type * as lib_helpContext from "../lib/helpContext.js";
import type * as lib_helpDraft from "../lib/helpDraft.js";
import type * as lib_helpExceptions from "../lib/helpExceptions.js";
import type * as lib_helpSubmission from "../lib/helpSubmission.js";
import type * as lib_journeyMetrics from "../lib/journeyMetrics.js";
import type * as lib_legalEvidenceDelivery from "../lib/legalEvidenceDelivery.js";
import type * as lib_legalGuideContent from "../lib/legalGuideContent.js";
import type * as lib_legalKnowledge from "../lib/legalKnowledge.js";
import type * as lib_legalRetrievalIntent from "../lib/legalRetrievalIntent.js";
import type * as lib_lsfInformation from "../lib/lsfInformation.js";
import type * as lib_managedUploads from "../lib/managedUploads.js";
import type * as lib_matchingAccess from "../lib/matchingAccess.js";
import type * as lib_mediaHelpers from "../lib/mediaHelpers.js";
import type * as lib_metaInstagramConnection from "../lib/metaInstagramConnection.js";
import type * as lib_metaMessaging from "../lib/metaMessaging.js";
import type * as lib_meteredAi from "../lib/meteredAi.js";
import type * as lib_nextSms from "../lib/nextSms.js";
import type * as lib_notifications from "../lib/notifications.js";
import type * as lib_organizationRouting from "../lib/organizationRouting.js";
import type * as lib_paralegalAccess from "../lib/paralegalAccess.js";
import type * as lib_paralegalSearch from "../lib/paralegalSearch.js";
import type * as lib_pdfText from "../lib/pdfText.js";
import type * as lib_presence from "../lib/presence.js";
import type * as lib_privateFileDelivery from "../lib/privateFileDelivery.js";
import type * as lib_privateFileHttp from "../lib/privateFileHttp.js";
import type * as lib_providerRoutingValidators from "../lib/providerRoutingValidators.js";
import type * as lib_publicHelpResources from "../lib/publicHelpResources.js";
import type * as lib_publicReferenceRevision from "../lib/publicReferenceRevision.js";
import type * as lib_publishedParalegals from "../lib/publishedParalegals.js";
import type * as lib_rateLimits from "../lib/rateLimits.js";
import type * as lib_referenceDeliveryState from "../lib/referenceDeliveryState.js";
import type * as lib_referenceLookup from "../lib/referenceLookup.js";
import type * as lib_researchEntry from "../lib/researchEntry.js";
import type * as lib_researchPdfManifest from "../lib/researchPdfManifest.js";
import type * as lib_routineCaseAccess from "../lib/routineCaseAccess.js";
import type * as lib_routineRouting from "../lib/routineRouting.js";
import type * as lib_routingLifecycle from "../lib/routingLifecycle.js";
import type * as lib_routingProgress from "../lib/routingProgress.js";
import type * as lib_saadaAgent from "../lib/saadaAgent.js";
import type * as lib_saadaAssistance from "../lib/saadaAssistance.js";
import type * as lib_saadaConversation from "../lib/saadaConversation.js";
import type * as lib_saadaCosts from "../lib/saadaCosts.js";
import type * as lib_saadaEvidence from "../lib/saadaEvidence.js";
import type * as lib_saadaIndexBatch from "../lib/saadaIndexBatch.js";
import type * as lib_saadaIndexRecovery from "../lib/saadaIndexRecovery.js";
import type * as lib_saadaLanguage from "../lib/saadaLanguage.js";
import type * as lib_saadaPrompt from "../lib/saadaPrompt.js";
import type * as lib_saadaSkills from "../lib/saadaSkills.js";
import type * as lib_saadaSourceLifecycle from "../lib/saadaSourceLifecycle.js";
import type * as lib_saadaSourceMetadata from "../lib/saadaSourceMetadata.js";
import type * as lib_saadaSpeech from "../lib/saadaSpeech.js";
import type * as lib_saadaUploadMetadata from "../lib/saadaUploadMetadata.js";
import type * as lib_saadaVoice from "../lib/saadaVoice.js";
import type * as lib_safeContact from "../lib/safeContact.js";
import type * as lib_security from "../lib/security.js";
import type * as lib_socialAudio from "../lib/socialAudio.js";
import type * as lib_socialConversation from "../lib/socialConversation.js";
import type * as lib_socialHandoff from "../lib/socialHandoff.js";
import type * as lib_socialPublicTools from "../lib/socialPublicTools.js";
import type * as lib_socialTriage from "../lib/socialTriage.js";
import type * as lib_sourceApprovalReadiness from "../lib/sourceApprovalReadiness.js";
import type * as lib_speechStream from "../lib/speechStream.js";
import type * as lib_supportProximity from "../lib/supportProximity.js";
import type * as lib_tanzanianLawsPhase1 from "../lib/tanzanianLawsPhase1.js";
import type * as lib_uploadPolicy from "../lib/uploadPolicy.js";
import type * as lib_websiteBoundary from "../lib/websiteBoundary.js";
import type * as lib_websiteSession from "../lib/websiteSession.js";
import type * as lib_workerMatching from "../lib/workerMatching.js";
import type * as lsfKnowledge from "../lsfKnowledge.js";
import type * as managedUploads from "../managedUploads.js";
import type * as media from "../media.js";
import type * as metaInstagram from "../metaInstagram.js";
import type * as metaInstagramActions from "../metaInstagramActions.js";
import type * as migrations from "../migrations.js";
import type * as news from "../news.js";
import type * as newsletter from "../newsletter.js";
import type * as notifications from "../notifications.js";
import type * as opportunities from "../opportunities.js";
import type * as ops from "../ops.js";
import type * as paralegalChats from "../paralegalChats.js";
import type * as paralegalLocation from "../paralegalLocation.js";
import type * as paralegalRehearsal from "../paralegalRehearsal.js";
import type * as paralegalTraining from "../paralegalTraining.js";
import type * as paralegals from "../paralegals.js";
import type * as personalDocuments from "../personalDocuments.js";
import type * as presence from "../presence.js";
import type * as presentationReadiness from "../presentationReadiness.js";
import type * as privateFiles from "../privateFiles.js";
import type * as programs from "../programs.js";
import type * as providerInvitations from "../providerInvitations.js";
import type * as providerRouting from "../providerRouting.js";
import type * as publications from "../publications.js";
import type * as quickLinks from "../quickLinks.js";
import type * as referrals from "../referrals.js";
import type * as reporting from "../reporting.js";
import type * as requestMessages from "../requestMessages.js";
import type * as resend from "../resend.js";
import type * as saadaActionConfirm from "../saadaActionConfirm.js";
import type * as saadaActionDrafts from "../saadaActionDrafts.js";
import type * as saadaEvaluations from "../saadaEvaluations.js";
import type * as saadaMedia from "../saadaMedia.js";
import type * as saadaMediaActions from "../saadaMediaActions.js";
import type * as saadaReadinessAudit from "../saadaReadinessAudit.js";
import type * as saadaResearchPdfs from "../saadaResearchPdfs.js";
import type * as saadaUploadReceipts from "../saadaUploadReceipts.js";
import type * as sara from "../sara.js";
import type * as sara_actions from "../sara_actions.js";
import type * as sara_chat from "../sara_chat.js";
import type * as seedContent from "../seedContent.js";
import type * as seo from "../seo.js";
import type * as settings from "../settings.js";
import type * as socialMessaging from "../socialMessaging.js";
import type * as socialMessagingActions from "../socialMessagingActions.js";
import type * as socialVoice from "../socialVoice.js";
import type * as stats from "../stats.js";
import type * as stories from "../stories.js";
import type * as team from "../team.js";
import type * as testimonials from "../testimonials.js";
import type * as uploadRehearsal from "../uploadRehearsal.js";
import type * as usageInventory from "../usageInventory.js";
import type * as users from "../users.js";
import type * as websiteAi from "../websiteAi.js";
import type * as websiteSessions from "../websiteSessions.js";
import type * as whistleblower from "../whistleblower.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  accessRequests: typeof accessRequests;
  accountDeletion: typeof accountDeletion;
  admin: typeof admin;
  aiCorrections: typeof aiCorrections;
  aiQuality: typeof aiQuality;
  aiUsage: typeof aiUsage;
  analytics: typeof analytics;
  caseDocumentRequests: typeof caseDocumentRequests;
  caseManagement: typeof caseManagement;
  caseReporting: typeof caseReporting;
  chatbotProxy: typeof chatbotProxy;
  clerkSms: typeof clerkSms;
  conversationMemory: typeof conversationMemory;
  crons: typeof crons;
  debug: typeof debug;
  directoryResearch: typeof directoryResearch;
  documentBrief: typeof documentBrief;
  embeddingMaintenance: typeof embeddingMaintenance;
  formSubmissions: typeof formSubmissions;
  hakiYanguSeed: typeof hakiYanguSeed;
  helpExceptions: typeof helpExceptions;
  helpRouting: typeof helpRouting;
  hero: typeof hero;
  heros: typeof heros;
  http: typeof http;
  init: typeof init;
  intakeAudio: typeof intakeAudio;
  intakeClarification: typeof intakeClarification;
  intakeClarificationActions: typeof intakeClarificationActions;
  journeyAnalytics: typeof journeyAnalytics;
  justiceServices: typeof justiceServices;
  legalHelp: typeof legalHelp;
  "lib/aiCorrections": typeof lib_aiCorrections;
  "lib/aiPricing": typeof lib_aiPricing;
  "lib/answerEvidenceDelivery": typeof lib_answerEvidenceDelivery;
  "lib/appConversation": typeof lib_appConversation;
  "lib/audioDuration": typeof lib_audioDuration;
  "lib/auth": typeof lib_auth;
  "lib/baseRoleLifecycle": typeof lib_baseRoleLifecycle;
  "lib/caseCreation": typeof lib_caseCreation;
  "lib/caseDocumentRequests": typeof lib_caseDocumentRequests;
  "lib/caseLifecycle": typeof lib_caseLifecycle;
  "lib/caseParticipantAccess": typeof lib_caseParticipantAccess;
  "lib/caseRetry": typeof lib_caseRetry;
  "lib/clerkSms": typeof lib_clerkSms;
  "lib/conversationContract": typeof lib_conversationContract;
  "lib/conversationQualityCases": typeof lib_conversationQualityCases;
  "lib/conversationState": typeof lib_conversationState;
  "lib/directoryLifecycle": typeof lib_directoryLifecycle;
  "lib/geography": typeof lib_geography;
  "lib/guideLifecycle": typeof lib_guideLifecycle;
  "lib/guideSearch": typeof lib_guideSearch;
  "lib/hakiYangu": typeof lib_hakiYangu;
  "lib/helpContext": typeof lib_helpContext;
  "lib/helpDraft": typeof lib_helpDraft;
  "lib/helpExceptions": typeof lib_helpExceptions;
  "lib/helpSubmission": typeof lib_helpSubmission;
  "lib/journeyMetrics": typeof lib_journeyMetrics;
  "lib/legalEvidenceDelivery": typeof lib_legalEvidenceDelivery;
  "lib/legalGuideContent": typeof lib_legalGuideContent;
  "lib/legalKnowledge": typeof lib_legalKnowledge;
  "lib/legalRetrievalIntent": typeof lib_legalRetrievalIntent;
  "lib/lsfInformation": typeof lib_lsfInformation;
  "lib/managedUploads": typeof lib_managedUploads;
  "lib/matchingAccess": typeof lib_matchingAccess;
  "lib/mediaHelpers": typeof lib_mediaHelpers;
  "lib/metaInstagramConnection": typeof lib_metaInstagramConnection;
  "lib/metaMessaging": typeof lib_metaMessaging;
  "lib/meteredAi": typeof lib_meteredAi;
  "lib/nextSms": typeof lib_nextSms;
  "lib/notifications": typeof lib_notifications;
  "lib/organizationRouting": typeof lib_organizationRouting;
  "lib/paralegalAccess": typeof lib_paralegalAccess;
  "lib/paralegalSearch": typeof lib_paralegalSearch;
  "lib/pdfText": typeof lib_pdfText;
  "lib/presence": typeof lib_presence;
  "lib/privateFileDelivery": typeof lib_privateFileDelivery;
  "lib/privateFileHttp": typeof lib_privateFileHttp;
  "lib/providerRoutingValidators": typeof lib_providerRoutingValidators;
  "lib/publicHelpResources": typeof lib_publicHelpResources;
  "lib/publicReferenceRevision": typeof lib_publicReferenceRevision;
  "lib/publishedParalegals": typeof lib_publishedParalegals;
  "lib/rateLimits": typeof lib_rateLimits;
  "lib/referenceDeliveryState": typeof lib_referenceDeliveryState;
  "lib/referenceLookup": typeof lib_referenceLookup;
  "lib/researchEntry": typeof lib_researchEntry;
  "lib/researchPdfManifest": typeof lib_researchPdfManifest;
  "lib/routineCaseAccess": typeof lib_routineCaseAccess;
  "lib/routineRouting": typeof lib_routineRouting;
  "lib/routingLifecycle": typeof lib_routingLifecycle;
  "lib/routingProgress": typeof lib_routingProgress;
  "lib/saadaAgent": typeof lib_saadaAgent;
  "lib/saadaAssistance": typeof lib_saadaAssistance;
  "lib/saadaConversation": typeof lib_saadaConversation;
  "lib/saadaCosts": typeof lib_saadaCosts;
  "lib/saadaEvidence": typeof lib_saadaEvidence;
  "lib/saadaIndexBatch": typeof lib_saadaIndexBatch;
  "lib/saadaIndexRecovery": typeof lib_saadaIndexRecovery;
  "lib/saadaLanguage": typeof lib_saadaLanguage;
  "lib/saadaPrompt": typeof lib_saadaPrompt;
  "lib/saadaSkills": typeof lib_saadaSkills;
  "lib/saadaSourceLifecycle": typeof lib_saadaSourceLifecycle;
  "lib/saadaSourceMetadata": typeof lib_saadaSourceMetadata;
  "lib/saadaSpeech": typeof lib_saadaSpeech;
  "lib/saadaUploadMetadata": typeof lib_saadaUploadMetadata;
  "lib/saadaVoice": typeof lib_saadaVoice;
  "lib/safeContact": typeof lib_safeContact;
  "lib/security": typeof lib_security;
  "lib/socialAudio": typeof lib_socialAudio;
  "lib/socialConversation": typeof lib_socialConversation;
  "lib/socialHandoff": typeof lib_socialHandoff;
  "lib/socialPublicTools": typeof lib_socialPublicTools;
  "lib/socialTriage": typeof lib_socialTriage;
  "lib/sourceApprovalReadiness": typeof lib_sourceApprovalReadiness;
  "lib/speechStream": typeof lib_speechStream;
  "lib/supportProximity": typeof lib_supportProximity;
  "lib/tanzanianLawsPhase1": typeof lib_tanzanianLawsPhase1;
  "lib/uploadPolicy": typeof lib_uploadPolicy;
  "lib/websiteBoundary": typeof lib_websiteBoundary;
  "lib/websiteSession": typeof lib_websiteSession;
  "lib/workerMatching": typeof lib_workerMatching;
  lsfKnowledge: typeof lsfKnowledge;
  managedUploads: typeof managedUploads;
  media: typeof media;
  metaInstagram: typeof metaInstagram;
  metaInstagramActions: typeof metaInstagramActions;
  migrations: typeof migrations;
  news: typeof news;
  newsletter: typeof newsletter;
  notifications: typeof notifications;
  opportunities: typeof opportunities;
  ops: typeof ops;
  paralegalChats: typeof paralegalChats;
  paralegalLocation: typeof paralegalLocation;
  paralegalRehearsal: typeof paralegalRehearsal;
  paralegalTraining: typeof paralegalTraining;
  paralegals: typeof paralegals;
  personalDocuments: typeof personalDocuments;
  presence: typeof presence;
  presentationReadiness: typeof presentationReadiness;
  privateFiles: typeof privateFiles;
  programs: typeof programs;
  providerInvitations: typeof providerInvitations;
  providerRouting: typeof providerRouting;
  publications: typeof publications;
  quickLinks: typeof quickLinks;
  referrals: typeof referrals;
  reporting: typeof reporting;
  requestMessages: typeof requestMessages;
  resend: typeof resend;
  saadaActionConfirm: typeof saadaActionConfirm;
  saadaActionDrafts: typeof saadaActionDrafts;
  saadaEvaluations: typeof saadaEvaluations;
  saadaMedia: typeof saadaMedia;
  saadaMediaActions: typeof saadaMediaActions;
  saadaReadinessAudit: typeof saadaReadinessAudit;
  saadaResearchPdfs: typeof saadaResearchPdfs;
  saadaUploadReceipts: typeof saadaUploadReceipts;
  sara: typeof sara;
  sara_actions: typeof sara_actions;
  sara_chat: typeof sara_chat;
  seedContent: typeof seedContent;
  seo: typeof seo;
  settings: typeof settings;
  socialMessaging: typeof socialMessaging;
  socialMessagingActions: typeof socialMessagingActions;
  socialVoice: typeof socialVoice;
  stats: typeof stats;
  stories: typeof stories;
  team: typeof team;
  testimonials: typeof testimonials;
  uploadRehearsal: typeof uploadRehearsal;
  usageInventory: typeof usageInventory;
  users: typeof users;
  websiteAi: typeof websiteAi;
  websiteSessions: typeof websiteSessions;
  whistleblower: typeof whistleblower;
}>;

/**
 * A utility for referencing Convex functions in your app's public API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = api.myModule.myFunction;
 * ```
 */
export declare const api: FilterApi<
  typeof fullApi,
  FunctionReference<any, "public">
>;

/**
 * A utility for referencing Convex functions in your app's internal API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = internal.myModule.myFunction;
 * ```
 */
export declare const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, "internal">
>;

export declare const components: {};
