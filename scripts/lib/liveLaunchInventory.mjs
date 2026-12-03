// Aggregate only. Never copy titles, IDs, contacts, passages or credentials to evidence.
export function validateMetadataPage(value, seenIds) {
  if (!value || !Array.isArray(value.rows) || typeof value.isDone !== 'boolean') throw Error('Invalid metadata page');
  for (const row of value.rows) {
    if (!row || typeof row.id !== 'string' || seenIds.has(row.id)) throw Error('Invalid or duplicate metadata identity');
    seenIds.add(row.id);
  }
  if (!value.isDone && (typeof value.cursor !== 'string' || !value.cursor)) throw Error('Missing continuation');
  return value;
}
export function summarizeMetadata(table, rows, now) {
  const count = predicate => rows.filter(predicate).length;
  const tally = key => Object.fromEntries([...new Set(rows.map(r => typeof r[key] === 'string' ? r[key] : 'unknown'))].sort().map(value => [value, count(r => (typeof r[key] === 'string' ? r[key] : 'unknown') === value)]));
  const current = r => typeof r.reviewDueAt === 'number' && r.reviewDueAt > now;
  const base = { total: rows.length };
  if (table === 'professionals') {
    const latest=rows.filter(row=>row.latestApplication===true),potential=latest.filter(row=>!row.explicitFixture&&!row.possibleTestLabel);
    return{...base,latestApplications:latest.length,explicitFixtures:count(row=>row.explicitFixture===true),possibleTestLabels:count(row=>row.possibleTestLabel===true),applicationStatuses:tally('status'),potentialNonTestApplications:potential.length,potentialReadyForScopeSetup:potential.filter(row=>row.professionalReady&&row.unambiguousActiveAccount&&row.readyAffiliationContexts>0).length,missingAmongPotential:Object.fromEntries(['hasIdEvidence','hasCertificate','hasReviewer','verified','onboardingComplete','ethicsAccepted','conductAccepted','safeguardingCompleted','unambiguousActiveAccount'].map(key=>[key,potential.filter(row=>!row[key]).length])),missingRoutingProfileAmongPotential:potential.filter(row=>!row.routingProfileCount).length,scope:'Non-test status is provisional; application location is not declared service coverage.'};
  }
  if (table === 'providers') return { ...base, statuses:tally('status'), reviewedCurrent:count(r=>r.reviewCurrent===true), missingValidScope:count(r=>!r.scopeValid), missingOwnerAvailability:count(r=>!r.ownerDeclared), affiliationNotReady:count(r=>!r.affiliationReady), noOfferCapacity:count(r=>!r.canOffer), offerableProfiles:count(r=>r.currentlyOfferable===true), distinctOfferableProviders:new Set(rows.filter(r=>r.currentlyOfferable===true).map(r=>r.providerKey)).size, scope:'Some declared scope only; actual request fit, sharing consent and acceptance remain necessary.' };
  if (table === 'organizations') return { ...base, verification:tally('verificationStatus'), agreements:tally('referralAgreementStatus'), safeguardingReady:count(r=>r.safeguardingReady===true), missingAgreementVersion:count(r=>!r.hasSharingAgreementVersion), missingFocalContact:count(r=>!r.hasFocalContact), metadataReady:count(r=>r.verificationStatus==='verified'&&r.referralAgreementStatus==='active'&&r.safeguardingReady&&r.hasSharingAgreementVersion), contactOwnership:'not_verified_by_metadata' };
  if (table === 'documents') return { ...base, approval: tally('approvalStatus'), indexing: tally('indexingStatus'), jurisdictions: tally('jurisdiction'), approvedWithFutureReview: count(r => r.approvalStatus === 'approved' && current(r)), approvedReadyWithFutureReview: count(r => r.approvalStatus === 'approved' && r.indexingStatus === 'ready' && current(r)), missingMetadata: Object.fromEntries(['publisher','sourceUrl','jurisdiction','versionLabel','reviewDueAt'].map(key => [key, count(r => r[key] === undefined || r[key] === '')])), sourceTypes: rows.every(r=>r.auditProjectionVersion===2)?tally('sourceType'):'not_projected_by_deployed_query', publicationStatuses: rows.every(r=>r.auditProjectionVersion===2)?tally('publicationStatus'):null, classifiedCurrentLegalEvidence:count(r=>r.currentLegalEvidence===true), currentPublishedLsfEvidence:count(r=>r.currentPublishedLsfEvidence===true), withoutIndexedPassages:rows.every(r=>r.auditProjectionVersion===2)?count(r=>!r.hasIndexedPassages):null, legalEligibility: 'not_established_by_metadata', constitutionCandidates: rows.filter(r => /constitution|katiba/i.test(r.title ?? '')).map(r => ({ jurisdiction: r.jurisdiction ?? 'unknown', approval: r.approvalStatus ?? 'unknown', indexing: r.indexingStatus ?? 'unknown', reviewCurrent: current(r) })) };
  if (table === 'legal_guides') return { ...base, approvalStatuses: tally('status'), withFutureReview: count(current), approvedWithFutureReview: count(r => r.status === 'approved' && current(r)) };
  if (table === 'saada_research_pdfs') return { ...base, archived: count(r => r.archived === true), linkedDocument: count(r => Boolean(r.linkedDocumentId)), unlinked: count(r => !r.linkedDocumentId), linkedIndexing: tally('linkedIndexingStatus'), linkedApproval: tally('linkedApprovalStatus'), ocrReview: tally('ocrReviewStatus') };
  return { ...base, archived: count(r => r.archived === true), exactPublishedReferences: 'use_public_exclusion_traversal', currentReferenceMetadataCount:rows.every(r=>r.auditProjectionVersion===2)?count(r=>r.publicReferenceCurrent===true):null };
}
export function summarizePublic(rows, kind) {
  if (!Array.isArray(rows)) throw Error('Invalid public query');
  const count = predicate => rows.filter(predicate).length;
  const field = key => Object.fromEntries([...new Set(rows.map(r => typeof r[key] === 'string' ? r[key] : 'unknown'))].sort().map(value => [value, count(r => (typeof r[key] === 'string' ? r[key] : 'unknown') === value)]));
  if (kind === 'guides') return { total: rows.length, categories: field('category'), jurisdictions: field('jurisdiction') };
  if (kind === 'references') return { returned: rows.length, resultLimitPerQuery: 8, totalPublished: null, scopes: field('scope') };
  return { total: rows.length, byRegion: field('region'), missingPhone: count(r => !r.phone), missingCoordinates: count(r => r.latitude == null || r.longitude == null), ...(kind === 'services' ? { missingHours: count(r => !r.openingHours), missingVerificationDate: count(r => !r.lastVerifiedAt), closedOrLimitedIntake: count(r => ['closed','limited'].includes(r.currentIntakeState)) } : { assignableProviders: null }), fixtureAssessment: 'not_independently_verified' };
}
