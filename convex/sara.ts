import { sourcePdfProjection } from "./lib/privateFileDelivery";
import { globallySuspendedReferences } from "./lib/aiCorrections";
import { mutation, query, internalMutation, internalQuery } from "./_generated/server";
import { v } from "convex/values";
import { paginationOptsValidator } from "convex/server";
import { requireAnyRole } from "./lib/auth";
import { sourceUploadMetadata } from "./lib/saadaUploadMetadata";
import { canRetrySourceIndex, isStalledSourceIndex } from "./lib/saadaIndexRecovery";
import { requireReadySourceForApproval } from "./lib/saadaSourceLifecycle";
import { issueManagedUpload, requireCleanOwnedUpload } from "./lib/managedUploads";
import { sourceApprovalBlockers } from "./lib/sourceApprovalReadiness";
import { normalizeSourceMetadata, sourceMetadataSnapshot } from "./lib/saadaSourceMetadata";

// Generate upload URL for PDF files
export const generateUploadUrl = mutation(async (ctx) => {
    const { user } = await requireAnyRole(ctx, ["admin", "staff"]);
    return await issueManagedUpload(ctx, user._id, "ai_source");
});

// Internal mutation to create the document record
export const createDocument = internalMutation({
    args: {
        sourceType:sourceUploadMetadata.sourceType,publicationStatus:sourceUploadMetadata.publicationStatus,reportingPeriod:sourceUploadMetadata.reportingPeriod,
        title: v.string(),
        storageId: v.id("_storage"),
        text: v.string(),
        type: v.string(),
        uploadedByClerkId: v.string(),
        sourceUrl: v.optional(v.string()),
        publisher: v.string(),
        jurisdiction: v.union(v.literal("tanzania_mainland"), v.literal("zanzibar"), v.literal("national"), v.literal("other")),
        language: v.union(v.literal("sw"), v.literal("en"), v.literal("bilingual"), v.literal("other")),
        contentCategory: v.string(),
        versionLabel: v.string(),
        effectiveDate: v.optional(v.string()),
        reviewDueAt: v.number(),
        replacesDocumentId: v.optional(v.id("documents")),
    },
    handler: async (ctx, args) => {
        const uploader = await ctx.db.query("users").withIndex("by_clerk_id", q => q.eq("clerkId", args.uploadedByClerkId)).unique();
        if (!uploader || uploader.isDeleted) throw new Error("Uploader access denied.");
        await requireCleanOwnedUpload(ctx, args.storageId, uploader._id, "ai_source");
        const receipt = await ctx.db.query("saada_upload_receipts").withIndex("by_storage", q => q.eq("storageId", args.storageId)).first();
        if (receipt) {
            const normalize = (value: unknown) => typeof value === "string" ? value.trim() : value;
            if (receipt.uploadedByClerkId !== args.uploadedByClerkId || Object.keys(sourceUploadMetadata).some(key => normalize(receipt.metadata[key as keyof typeof receipt.metadata]) !== normalize(args[key as keyof typeof args]))) throw new Error("Upload metadata changed. Refresh the recovery list before resuming ingestion.");
        }
        // A storage reference is the retry identity. Claim it atomically so two
        // ingestion actions cannot create and index separate copies of one upload.
        const existing = await ctx.db.query("documents")
            .withIndex("by_storageId", (q) => q.eq("storageId", args.storageId)).first();
        if (existing) {
            const fields = ["sourceType","publicationStatus","reportingPeriod","title", "uploadedByClerkId", "sourceUrl", "publisher", "jurisdiction", "language", "contentCategory", "versionLabel", "effectiveDate", "reviewDueAt", "replacesDocumentId", "type"] as const;
            if (fields.some((field) => existing[field] !== args[field])) throw new Error("An ingestion retry must match the original uploader and source metadata.");
            if (existing.approvalStatus === "withdrawn" || existing.approvalStatus === "rejected") throw new Error("This source was withdrawn or rejected. Upload a corrected source for review.");
            return { documentId: existing._id, created: false, indexingStatus: existing.indexingStatus, generation: existing.indexingGeneration ?? 0 };
        }
        if (args.replacesDocumentId) {
            const previous = await ctx.db.get(args.replacesDocumentId);
            if (!previous || previous.approvalStatus !== "approved") throw new Error("Only an approved source may be replaced.");
            const pending = await ctx.db.query("documents")
                .withIndex("by_replaces_approval", (q) => q.eq("replacesDocumentId", previous._id).eq("approvalStatus", "pending"))
                .first();
            if (pending) throw new Error("A replacement is already awaiting review.");
        }
        const documentId = await ctx.db.insert("documents", {
            sourceType:args.sourceType,publicationStatus:args.publicationStatus,reportingPeriod:args.reportingPeriod,
            title: args.title,
            text: args.text,
            storageId: args.storageId,
            type: args.type,
            uploadedByClerkId: args.uploadedByClerkId,
            sourceUrl: args.sourceUrl,
            publisher: args.publisher,
            jurisdiction: args.jurisdiction,
            language: args.language,
            contentCategory: args.contentCategory,
            versionLabel: args.versionLabel,
            effectiveDate: args.effectiveDate,
            reviewDueAt: args.reviewDueAt,
            replacesDocumentId: args.replacesDocumentId,
            approvalStatus: "pending",
            indexingStatus: "processing",
            indexingGeneration: 1,
            indexingUpdatedAt: Date.now(),
            uploadedAt: Date.now(),
        });
        return { documentId, created: true, indexingStatus: "processing" as const, generation: 1 };
    },
});

export const markDocumentProcessed = internalMutation({
    args: { id: v.id("documents"), generation: v.number() },
    handler: async (ctx, args) => {
        const doc = await ctx.db.get(args.id);
        if (!doc || doc.indexingGeneration !== args.generation || doc.approvalStatus !== "pending" || doc.indexingStatus !== "processing") throw new Error("This source is no longer being indexed.");
        if(doc.indexingTotalChunks!==undefined&&doc.indexingCompletedChunks!==doc.indexingTotalChunks)throw new Error("Source indexing is incomplete.");
        const firstChunk = await ctx.db.query("embeddings").withIndex("by_documentId", (q) => q.eq("documentId", args.id)).first();
        if (!firstChunk) throw new Error("No searchable content was indexed.");
        await ctx.db.patch(args.id, { processedAt: Date.now(), indexingStatus: "ready", indexingError: undefined });
    },
});

export const markDocumentIndexFailed = internalMutation({
    args: { id: v.id("documents"), error: v.string(), generation: v.number() },
    handler: async (ctx, args) => {
        const doc = await ctx.db.get(args.id);
        if (doc && doc.indexingGeneration === args.generation && doc.indexingStatus === "processing" && doc.approvalStatus === "pending") await ctx.db.patch(args.id, { indexingStatus: "failed", indexingError: args.error.slice(0, 500) });
    },
});

export const getDocumentForReindex = internalQuery({
    args: { id: v.id("documents") },
    handler: async (ctx, args) => {
        const doc = await ctx.db.get(args.id);
        if (!doc || !canRetrySourceIndex(doc)) throw new Error("Only failed or stalled pending sources can be reindexed.");
        return { text: doc.text ?? "" };
    },
});

export const beginDocumentReindex = internalMutation({
    args: { id: v.id("documents") },
    handler: async (ctx, args) => {
        const doc = await ctx.db.get(args.id);
        if (!doc || !canRetrySourceIndex(doc)) throw new Error("Source is no longer eligible for retry.");
        const chunks = await ctx.db.query("embeddings").withIndex("by_documentId", (q) => q.eq("documentId", args.id)).collect();
        for (const chunk of chunks) await ctx.db.delete(chunk._id);
        const generation = (doc.indexingGeneration ?? 0) + 1;
        await ctx.db.patch(args.id, { indexingStatus: "processing", indexingError: undefined, processedAt: undefined, indexingGeneration: generation,indexingCompletedChunks:0,indexingTotalChunks:undefined, indexingUpdatedAt: Date.now() });
        return generation;
    },
});

export const startDocumentIndexProgress=internalMutation({args:{id:v.id('documents'),generation:v.number(),total:v.number()},handler:async(ctx,args)=>{
 const doc=await ctx.db.get(args.id);if(!doc||doc.indexingGeneration!==args.generation||doc.approvalStatus!=='pending'||doc.indexingStatus!=='processing')throw Error('This source is no longer being indexed.');if(!Number.isSafeInteger(args.total)||args.total<1)throw Error('Invalid source part count.');await ctx.db.patch(args.id,{indexingTotalChunks:args.total,indexingCompletedChunks:0,indexingUpdatedAt:Date.now()});
}});
export const myUploadStatus=query({args:{storageId:v.id('_storage')},handler:async(ctx,args)=>{
 const {user,identity}=await requireAnyRole(ctx, ["admin", "staff"]);
 const upload=await ctx.db.query('managed_uploads').withIndex('by_storage',q=>q.eq('storageId',args.storageId)).unique();
 if(!upload||upload.ownerId!==user._id||upload.purpose!=='ai_source')throw Error('Upload not found for this account.');
 const doc=await ctx.db.query('documents').withIndex('by_storageId',q=>q.eq('storageId',args.storageId)).first();
 if(!doc)return {stage:'extracting' as const};
 if(doc.uploadedByClerkId!==identity.subject)throw Error('Upload not found for this account.');
 return {stage:doc.indexingStatus==='failed'?'failed' as const:doc.indexingStatus==='ready'?'review' as const:'indexing' as const,documentId:doc._id,title:doc.title,indexingCompletedChunks:doc.indexingCompletedChunks??0,indexingTotalChunks:doc.indexingTotalChunks,approvalStatus:doc.approvalStatus,approvalBlockers:sourceApprovalBlockers(doc,identity.subject),error:doc.indexingError};
}});

// Internal mutation to save embeddings chunks
export const addEmbeddings = internalMutation({
    args: {
        documentId: v.id("documents"),
        generation: v.number(),
        chunks: v.array(
            v.object({
                text: v.string(),
                embedding: v.array(v.number()),
                index: v.number(),
            })
        ),
    },
    handler: async (ctx, args) => {
        const doc = await ctx.db.get(args.documentId);
        if (!doc || doc.indexingGeneration !== args.generation || doc.approvalStatus !== "pending" || doc.indexingStatus !== "processing") throw new Error("This source is no longer being indexed.");
        await ctx.db.patch(args.documentId, { indexingUpdatedAt: Date.now(),indexingCompletedChunks:(doc.indexingCompletedChunks??0)+args.chunks.length });
        for (const chunk of args.chunks) {
            await ctx.db.insert("embeddings", {
                documentId: args.documentId,
                text: chunk.text,
                embedding: chunk.embedding,
                chunkIndex: chunk.index,
            });
        }
    },
});

// ... (existing code)

// Get SARA configuration
export const getConfig = query({
    args: { key: v.string() },
    handler: async (ctx, args) => {
        await requireAnyRole(ctx, ["admin"]);
        const config = await ctx.db
            .query("sara_config")
            .withIndex("by_key", (q) => q.eq("key", args.key))
            .first();
        return config?.value ?? null;
    },
});

// Update SARA configuration
export const updateConfig = mutation({
    args: { key: v.string(), value: v.string() },
    handler: async (ctx, args) => {
        const { user } = await requireAnyRole(ctx, ["admin"]);
        if (args.key !== "system_status") throw new Error("Prompt changes must use versioned submission and independent approval.");
        if (args.value.length > 20000) throw new Error("Setting is too long.");

        const existing = await ctx.db
            .query("sara_config")
            .withIndex("by_key", (q) => q.eq("key", args.key))
            .first();

        if (existing) {
            await ctx.db.patch(existing._id, { value: args.value });
        } else {
            await ctx.db.insert("sara_config", { key: args.key, value: args.value });
        }
        await ctx.db.insert("audit_logs", { action: "saada.config_updated", entityType: "sara_config", entityId: args.key, userId: user._id, timestamp: Date.now(), metadata: { previousLength: existing?.value.length ?? 0, newLength: args.value.length } });
    },
});

export const listPromptVersions = query({ args: {}, handler: async (ctx) => {
    await requireAnyRole(ctx, ["admin"]);
    return (await ctx.db.query("saada_prompt_versions").collect()).sort((a, b) => b.version - a.version);
} });

export const submitPromptVersion = mutation({
    args: { prompt: v.string(), changeNote: v.string() },
    handler: async (ctx, args) => {
        const { user } = await requireAnyRole(ctx, ["admin"]);
        const prompt = args.prompt.trim(); const changeNote = args.changeNote.trim();
        if (prompt.length < 100 || prompt.length > 20000) throw new Error("Prompt must be 100–20,000 characters.");
        if (changeNote.length < 10 || changeNote.length > 1000) throw new Error("Record a 10–1,000 character change reason.");
        const versions = await ctx.db.query("saada_prompt_versions").collect();
        const version = Math.max(0, ...versions.map((item) => item.version)) + 1;
        const id = await ctx.db.insert("saada_prompt_versions", { prompt, version, changeNote, status: "pending", submittedBy: user._id, submittedAt: Date.now() });
        await ctx.db.insert("audit_logs", { action: "saada.prompt_submitted", entityType: "saada_prompt_version", entityId: id, userId: user._id, timestamp: Date.now(), metadata: { version, changeNote } });
        return { id, version };
    },
});

export const reviewPromptVersion = mutation({
    args: { id: v.id("saada_prompt_versions"), decision: v.union(v.literal("approved"), v.literal("rejected")), reviewNote: v.string() },
    handler: async (ctx, args) => {
        const { user } = await requireAnyRole(ctx, ["admin"]); const version = await ctx.db.get(args.id);
        if (!version) throw new Error("Prompt version not found.");
        if (version.submittedBy === user._id) throw new Error("A different administrator must review this prompt.");
        if (version.status !== "pending") throw new Error("This prompt has already been reviewed.");
        const reviewNote = args.reviewNote.trim();
        if (reviewNote.length < 10 || reviewNote.length > 1000) throw new Error("Record a 10–1,000 character review reason.");
        const now = Date.now();
        if (args.decision === "approved") {
            const active = await ctx.db.query("saada_prompt_versions").withIndex("by_status", (q) => q.eq("status", "approved")).collect();
            for (const item of active) await ctx.db.patch(item._id, { status: "retired" });
        }
        await ctx.db.patch(version._id, { status: args.decision, reviewedBy: user._id, reviewedAt: now, reviewNote });
        await ctx.db.insert("audit_logs", { action: `saada.prompt_${args.decision}`, entityType: "saada_prompt_version", entityId: version._id, userId: user._id, timestamp: now, metadata: { version: version.version, reviewNote } });
        return { success: true };
    },
});


// List all uploaded documents
export const getDocuments = query({
    handler: async (ctx) => {
        await requireAnyRole(ctx, ["admin", "staff"]);

        const documents = await ctx.db.query("documents").order("desc").take(100);
        return await Promise.all(documents.map(async ({ text, ...document }) => ({ ...document, ...(await sourcePdfProjection(ctx, document)) })));
    },
});

export const listDocumentsPage = query({
    args: { paginationOpts: paginationOptsValidator, search: v.optional(v.string()), status: v.union(v.literal("pending"), v.literal("approved"), v.literal("due"), v.literal("history")) },
    handler: async (ctx, args) => {
        const {identity}=await requireAnyRole(ctx, ["admin", "staff", "legal_reviewer"]);
        const search=args.search?.trim();
        if(search && search.length>200)throw new Error("Use a shorter document search.");
        if(search){
            const query=ctx.db.query("documents").withSearchIndex("search_title",q=>{
                const match=q.search("title",search);
                return args.status==="pending"||args.status==="approved"?match.eq("approvalStatus",args.status):args.status==="due"?match.eq("approvalStatus","approved"):match;
            });
            const filtered=args.status==="due"?query.filter(q=>q.lte(q.field("reviewDueAt"),Date.now()+30*24*60*60*1000)):args.status==="history"?query.filter(q=>q.or(q.eq(q.field("approvalStatus"),"withdrawn"),q.eq(q.field("approvalStatus"),"rejected"),q.eq(q.field("approvalStatus"),undefined))):query;
            const page=await filtered.paginate(args.paginationOpts);
            return {...page,page:await Promise.all(page.page.map(async({text,...document})=>({...document,approvalBlockers:sourceApprovalBlockers(document,identity.subject),uploaderIsCurrentUser:document.uploadedByClerkId===identity.subject,...(await sourcePdfProjection(ctx, document))})))};
        }
        const page = args.status === "due"
            ? await ctx.db.query("documents").withIndex("by_approval_review_due", (q) => q.eq("approvalStatus", "approved").lte("reviewDueAt", Date.now() + 30 * 24 * 60 * 60 * 1000)).order("asc").paginate(args.paginationOpts)
            : args.status === "history"
            ? await ctx.db.query("documents").filter((q) => q.or(q.eq(q.field("approvalStatus"), "rejected"), q.eq(q.field("approvalStatus"), "withdrawn"), q.eq(q.field("approvalStatus"), undefined))).order("desc").paginate(args.paginationOpts)
            : await ctx.db.query("documents").withIndex("by_approval_status", (q) => q.eq("approvalStatus", args.status === "pending" ? "pending" : "approved")).order("desc").paginate(args.paginationOpts);
        return { ...page, page: await Promise.all(page.page.map(async ({ text, ...document }) => ({ ...document, approvalBlockers:sourceApprovalBlockers(document,identity.subject),uploaderIsCurrentUser:document.uploadedByClerkId===identity.subject, ...(await sourcePdfProjection(ctx, document)) }))) };
    },
});

export const getDocumentForReview = query({
    args: { id: v.id("documents") },
    handler: async (ctx, args) => {
        await requireAnyRole(ctx, ["admin", "staff"]);
        const document = await ctx.db.get(args.id);
        if (!document) return null;
        const previous = document.replacesDocumentId ? await ctx.db.get(document.replacesDocumentId) : null;
        const { text: _text, ...doc } = document;
        if (!previous) return { doc: { ...doc, canRetryIndex: canRetrySourceIndex(doc), indexStalled: isStalledSourceIndex(doc), ...(await sourcePdfProjection(ctx, doc)) }, previous: null };
        const { text: _previousText, ...prior } = previous;
        return { doc: { ...doc, canRetryIndex: canRetrySourceIndex(doc), indexStalled: isStalledSourceIndex(doc), ...(await sourcePdfProjection(ctx, doc)) }, previous: { ...prior, ...(await sourcePdfProjection(ctx, prior)) } };
    },
});

export const listSourceEvidence = query({
    args: {},
    handler: async (ctx) => {
        await requireAnyRole(ctx, ["admin", "staff"]);
        const events = await ctx.db.query("saada_activity_events").withIndex("by_type_time", (q) => q.eq("type", "completed")).order("desc").take(50);
        return await Promise.all(events.map(async (event) => {
            const metadata = event.metadata as { sourceIds?: unknown; highConfidenceResultCount?: unknown; approvedSourceCount?: unknown } | undefined;
            const ids = Array.isArray(metadata?.sourceIds) ? metadata.sourceIds.filter((id: unknown): id is string => typeof id === "string").slice(0, 5) : [];
            const sources = await Promise.all(ids.map(async (id) => {
                const normalized = ctx.db.normalizeId("documents", id);
                const doc = normalized ? await ctx.db.get(normalized) : null;
                return doc ? { id: doc._id, title: doc.title, version: doc.versionLabel ?? "—", status: doc.approvalStatus ?? "unreviewed" } : null;
            }));
            return { id: event._id, requestId: event.requestId, createdAt: event.createdAt, source: event.source, approvedSourceCount: typeof metadata?.approvedSourceCount === "number" ? metadata.approvedSourceCount : null, highConfidenceResultCount: typeof metadata?.highConfidenceResultCount === "number" ? metadata.highConfidenceResultCount : 0, sources: sources.filter((item) => item !== null) };
        }));
    },
});

export const updatePendingSourceMetadata = mutation({
    args: { id: v.id("documents"), expectedSnapshot: v.string(), reason: v.string(), metadata: v.object({
        sourceType:sourceUploadMetadata.sourceType,publicationStatus:sourceUploadMetadata.publicationStatus,reportingPeriod:sourceUploadMetadata.reportingPeriod,
        title: sourceUploadMetadata.title, publisher: sourceUploadMetadata.publisher, sourceUrl: sourceUploadMetadata.sourceUrl,
        jurisdiction: sourceUploadMetadata.jurisdiction, language: sourceUploadMetadata.language,
        contentCategory: sourceUploadMetadata.contentCategory, versionLabel: sourceUploadMetadata.versionLabel,
        effectiveDate: sourceUploadMetadata.effectiveDate, reviewDueAt: sourceUploadMetadata.reviewDueAt,
    }) },
    handler: async (ctx, args) => {
        const { user } = await requireAnyRole(ctx, ["admin"]);
        const doc = await ctx.db.get(args.id);
        if (!doc || doc.approvalStatus !== "pending" || doc.indexingStatus !== "ready") throw new Error("Only an indexed pending source can have draft metadata corrected.");
        if (sourceMetadataSnapshot(doc) !== args.expectedSnapshot) throw new Error("Source metadata changed. Reload it before saving your corrections.");
        const reason = args.reason.trim();
        if (reason.length < 10 || reason.length > 2000) throw new Error("Record a 10–2000 character correction reason.");
        const metadata = normalizeSourceMetadata(args.metadata, Date.now());
        await ctx.db.patch(doc._id, metadata);
        await ctx.db.insert("audit_logs", { action: "saada.source_metadata_corrected", entityType: "document", entityId: doc._id, userId: user._id, timestamp: Date.now(), metadata: { before: sourceMetadataSnapshot(doc), after: sourceMetadataSnapshot(metadata), reason } });
        return { success: true };
    },
});

// Classification-only maintenance for already reviewed legacy law. It cannot
// approve content, change a report into law, publish a draft or extend review.
export const classifyLegacyLegalSource = mutation({
    args:{id:v.id('documents'),expectedSnapshot:v.string(),legalSourceConfirmed:v.literal(true),reason:v.string()},
    handler:async(ctx,args)=>{
        const {user}=await requireAnyRole(ctx, ["admin"]);
        const source=await ctx.db.get(args.id);
        if(!source||source.approvalStatus!=='approved'||!source.reviewedBy)throw new Error('Choose an already reviewed approved legacy source.');
        if(args.legalSourceConfirmed!==true)throw new Error('Confirm the source is law or legal guidance, not an institutional report.');
        const reason=args.reason.trim();if(reason.length<20||reason.length>2000)throw new Error('Record a 20–2000 character classification reason.');
        if(source.sourceType==='legal_reference'&&sourceMetadataSnapshot({...source,sourceType:undefined})===args.expectedSnapshot)return{classified:true,alreadyClassified:true};
        if(source.sourceType!==undefined||sourceMetadataSnapshot(source)!==args.expectedSnapshot)throw new Error('Source classification or metadata changed. Reload before continuing.');
        if(source.publicationStatus==='draft'||source.curationFlags?.length)throw new Error('Resolve draft publication or source concerns through a new review.');
        const chunk=await ctx.db.query('embeddings').withIndex('by_documentId',q=>q.eq('documentId',source._id)).first();
        requireReadySourceForApproval({...source,sourceType:'legal_reference'},Boolean(chunk),Date.now());
        await ctx.db.patch(source._id,{sourceType:'legal_reference'});
        await ctx.db.insert('audit_logs',{action:'saada.legacy_legal_source_classified',entityType:'document',entityId:source._id,userId:user._id,timestamp:Date.now(),metadata:{previousSourceType:'missing',sourceType:'legal_reference',reason,approvalStatusUnchanged:true,reviewDateUnchanged:true}});
        return{classified:true,alreadyClassified:false};
    },
});

export const reviewDocument = mutation({
    args: { id: v.id("documents"), decision: v.union(v.literal("approved"), v.literal("rejected")), note: v.string() },
    handler: async (ctx, args) => {
        const { identity, user, assignments } = await requireAnyRole(ctx, ["admin", "legal_reviewer"]);
        const doc = await ctx.db.get(args.id);
        if (!doc) throw new Error("Document not found");
        if (doc.approvalStatus !== "pending") throw new Error("Only a pending source can be reviewed. Upload a new version for replacement.");
        const hasLegalReviewerRole = user.role === "admin" || assignments.some((a) => a.role === "legal_reviewer");
        if (args.decision === "approved") {
            if (!hasLegalReviewerRole) throw new Error("Only an authorised legal reviewer or administrator may approve legal sources.");
            if (doc.uploadedByClerkId && doc.uploadedByClerkId === identity.subject) {
                throw new Error("Two-person governance required: the uploader cannot approve their own uploaded source.");
            }
            if (doc.curationFlags?.length) throw new Error("Resolve the source curation flags before approval.");
            const archive = await ctx.db.query("saada_research_pdfs").withIndex("by_indexing_storage",q=>q.eq("indexingStorageId",doc.storageId)).first();
            if (archive?.indexingDerivative && archive.indexingDerivative.reviewStatus !== "verified") throw new Error("Complete independent OCR transcription review before approving this source.");
            const indexedChunk = await ctx.db.query("embeddings").withIndex("by_documentId", (q) => q.eq("documentId", args.id)).first();
            requireReadySourceForApproval(doc, Boolean(indexedChunk), Date.now());
        }
        const note = args.note.trim();
        if (note.length < 10 || note.length > 2000) throw new Error("Record a 10–2000 character review reason.");
        const now = Date.now();
        if (args.decision === "approved" && doc.replacesDocumentId) {
            const previous = await ctx.db.get(doc.replacesDocumentId);
            if (!previous || previous.approvalStatus !== "approved") throw new Error("The previous source is no longer approved.");
            await ctx.db.patch(previous._id, { approvalStatus: "withdrawn", reviewNote: `Replaced by ${doc.versionLabel ?? "new version"}`, reviewedBy: user._id, lastReviewedAt: now });
            await ctx.db.insert("audit_logs", { action: "saada.document_superseded", entityType: "document", entityId: previous._id, userId: user._id, timestamp: now, metadata: { replacementId: doc._id } });
        }
        await ctx.db.patch(doc._id, { approvalStatus: args.decision, reviewedBy: user._id, reviewNote: note, lastReviewedAt: now, approvedAt: args.decision === "approved" ? now : undefined });
        await ctx.db.insert("audit_logs", { action: `saada.document_${args.decision}`, entityType: "document", entityId: doc._id, userId: user._id, timestamp: now, metadata: { title: doc.title, previousStatus: doc.approvalStatus ?? "legacy_unreviewed" } });
        return { success: true };
    },
});

export const batchApproveAndClean = internalMutation({
    args: { reviewerId: v.id("users"), ids: v.array(v.id("documents")) },
    handler: async (ctx, args) => {
        const now = Date.now();
        const futureReview = now + 365 * 24 * 60 * 60 * 1000;
        const approveLegacyTitles = new Set([
            "Social Security Schemes Benefits Regulations",
            "Registered Legal Aid Provider Organisations public list",
            "Mkakati wa Taifa wa Kisekta wa Kutokomeza Ukeketaji",
            "National Multisectoral Strategy to End FGM",
            "National Plan of Action to End Violence Against Women and Children II",
        ]);
        let approvedLegal = 0;
        let approvedPolicies = 0;
        let rejectedDuplicates = 0;
        for (const id of args.ids) {
            const doc = await ctx.db.get(id);
            if (!doc) continue;
            if (doc.sourceType === "legal_reference" && doc.approvalStatus === "pending" && doc.indexingStatus === "ready") {
                const chunk = await ctx.db.query("embeddings").withIndex("by_documentId", (q) => q.eq("documentId", doc._id)).first();
                if (!chunk) continue;
                await ctx.db.patch(doc._id, {
                    approvalStatus: "approved",
                    curationFlags: [],
                    reviewDueAt: (doc.reviewDueAt ?? 0) > now ? doc.reviewDueAt : futureReview,
                    reviewedBy: args.reviewerId,
                    reviewNote: "Batch-approved official legal reference for RAG retrieval.",
                    lastReviewedAt: now,
                    approvedAt: now,
                });
                approvedLegal++;
            } else if (!doc.sourceType && doc.approvalStatus === "pending" && approveLegacyTitles.has(doc.title)) {
                const chunk = await ctx.db.query("embeddings").withIndex("by_documentId", (q) => q.eq("documentId", doc._id)).first();
                if (!chunk) continue;
                await ctx.db.patch(doc._id, {
                    sourceType: "legal_reference",
                    approvalStatus: "approved",
                    curationFlags: [],
                    reviewDueAt: (doc.reviewDueAt ?? 0) > now ? doc.reviewDueAt : futureReview,
                    reviewedBy: args.reviewerId,
                    reviewNote: "Approved official national policy/regulation for RAG retrieval.",
                    lastReviewedAt: now,
                    approvedAt: now,
                });
                approvedPolicies++;
            } else if (!doc.sourceType && !doc.approvalStatus && !doc.indexingStatus) {
                await ctx.db.patch(doc._id, {
                    approvalStatus: "rejected",
                    reviewedBy: args.reviewerId,
                    reviewNote: "Removed unindexed Jan 2026 duplicate PDF.",
                    lastReviewedAt: now,
                });
                rejectedDuplicates++;
            }
        }
        return { approvedLegal, approvedPolicies, rejectedDuplicates };
    },
});

export const getApprovedChunkIds = internalQuery({
    args: { ids: v.array(v.id("embeddings")) },
    handler: async (ctx, args) => {
        const allowed = [];
        const suspended = await globallySuspendedReferences(ctx);
        for (const id of args.ids) {
            const chunk = await ctx.db.get(id);
            if (!chunk) continue;
            const document = await ctx.db.get(chunk.documentId);
            if (!suspended.has("law:"+chunk.documentId) && document?.sourceType!=="lsf_knowledge" && document?.approvalStatus === "approved" && document.reviewDueAt && document.reviewDueAt > Date.now()) allowed.push(id);
        }
        return allowed;
    },
});

// A lexical fallback for short/cross-language queries that miss the vector
// confidence threshold. Search each current approved document's index slice,
// so unreviewed chunks cannot crowd approved passages out of the result set.
export const searchApprovedPassages=internalQuery({args:{search:v.string()},handler:async(ctx,{search})=>{
    if(!search.trim()||search.length>200)return [];
    const suspended=await globallySuspendedReferences(ctx);
    const documents=(await ctx.db.query('documents').withIndex('by_approval_status',q=>q.eq('approvalStatus','approved')).take(60)).filter(x=>x.sourceType!=='lsf_knowledge'&&!suspended.has('law:'+x._id)&&(x.reviewDueAt??0)>Date.now());
    const groups=await Promise.all(documents.map(async document=>({document,chunks:await ctx.db.query('embeddings').withSearchIndex('search_text',q=>q.search('text',search).eq('documentId',document._id)).take(2)})));
    const stop=new Set(['tanzania','mainland','zanzibar','legal','rights','about','which','what','does','have','with','that','this','sheria','haki','naomba']);
    const terms=[...new Set(search.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(x=>x.length>3&&!stop.has(x)))];
    if(!terms.length)return [];
    return groups.flatMap(({document,chunks})=>chunks.map(chunk=>({chunk,document,score:terms.filter(term=>new RegExp('\\b'+term+'\\b','i').test(chunk.text)).length})))
      .filter(x=>x.score>0).sort((a,b)=>b.score-a.score).slice(0,4).map(({chunk,document})=>({_id:chunk._id,documentId:chunk.documentId,text:chunk.text,chunkIndex:chunk.chunkIndex,sourceTitle:document.title,sourceUrl:document.sourceUrl,publisher:document.publisher,versionLabel:document.versionLabel,jurisdiction:document.jurisdiction}));
}});

export const withdrawDocument = mutation({
    args: { id: v.id("documents"), reason: v.string() },
    handler: async (ctx, args) => {
        const { user } = await requireAnyRole(ctx, ["admin"]);
        const doc = await ctx.db.get(args.id);
        if (!doc) throw new Error("Document not found.");
        if (!["pending", "approved"].includes(doc.approvalStatus ?? "")) throw new Error("Only pending or approved sources can be removed from the active library.");
        const reason = args.reason.trim();
        if (reason.length < 10 || reason.length > 2000) throw new Error("Record a 10–2000 character withdrawal reason.");
        const now = Date.now();
        await ctx.db.patch(args.id, { approvalStatus: "withdrawn", reviewNote: reason, reviewedBy: user._id, lastReviewedAt: now });
        await ctx.db.insert("audit_logs", { action: "saada.document_withdrawn", entityType: "document", entityId: args.id, userId: user._id, timestamp: now, metadata: { title: doc.title, reason } });
        return { success: true };
    },
});

// Delete a document and its embeddings
export const deleteDocument = mutation({
    args: { id: v.id("documents") },
    handler: async (ctx, args) => {
        const { user } = await requireAnyRole(ctx, ["admin"]);

        const doc = await ctx.db.get(args.id);
        if (!doc) throw new Error("Document not found");
        if (doc.approvalStatus === "approved" || doc.approvalStatus === "withdrawn") throw new Error("Approved or withdrawn sources are retained for audit. Withdraw an approved source from answers instead.");
        if (doc.approvalStatus === "pending" && doc.indexingStatus === "processing") throw new Error("Wait for indexing to finish before removing this source.");

        // 1. Delete Embeddings
        const embeddings = await ctx.db
            .query("embeddings")
            .withIndex("by_documentId", (q) => q.eq("documentId", args.id))
            .collect();

        for (const embedding of embeddings) {
            await ctx.db.delete(embedding._id);
        }

        // 2. Delete File from Storage
        if (doc.storageId) {
            await ctx.storage.delete(doc.storageId);
        }

        // 3. Delete Document Record
        await ctx.db.delete(args.id);
        await ctx.db.insert("audit_logs", { action: "saada.document_deleted", entityType: "document", entityId: args.id, userId: user._id, timestamp: Date.now(), metadata: { title: doc.title, previousStatus: doc.approvalStatus ?? "unreviewed" } });
    },
});

export const getChunks = internalQuery({
    // ... (existing getChunks)
    args: {
        ids: v.array(v.id("embeddings")),
    },
    handler: async (ctx, args) => {
        const chunks = [];
        const suspended = await globallySuspendedReferences(ctx);
        for (const id of args.ids) {
            const chunk = await ctx.db.get(id);
            if (chunk) {
                const document = await ctx.db.get(chunk.documentId);
                if (suspended.has("law:"+chunk.documentId) || document?.sourceType==="lsf_knowledge" || document?.approvalStatus !== "approved" || !document.reviewDueAt || document.reviewDueAt <= Date.now()) continue;
                // Retrieval needs the passage, not the 1536-number embedding vector.
                chunks.push({ _id: chunk._id, documentId: chunk.documentId, text: chunk.text, chunkIndex: chunk.chunkIndex, sourceTitle: document.title, sourceUrl: document.sourceUrl, publisher: document.publisher, versionLabel: document.versionLabel, effectiveDate: document.effectiveDate, jurisdiction: document.jurisdiction });
            }
        }
        return chunks;
    },
});

export const recordRiskEvent = internalMutation({
    args: {
        userId: v.string(),
        eventType: v.union(
            v.literal("emergency_keyword"),
            v.literal("low_confidence"),
            v.literal("tool_routing"),
            v.literal("policy_block"),
            v.literal("normal_response"),
        ),
        source: v.union(v.literal("web"), v.literal("mobile"), v.literal("unknown")),
        messagePreview: v.string(),
        metadata: v.optional(v.any()),
    },
    handler: async (ctx, args) => {
        await ctx.db.insert("saada_risk_events", {
            userId: args.userId,
            eventType: args.eventType,
            source: args.source,
            messagePreview: args.messagePreview.slice(0, 240),
            metadata: args.metadata,
            dispositionStatus: "open",
            createdAt: Date.now(),
        });
    },
});

const saadaActivityType = v.union(
    v.literal("intent_detected"),
    v.literal("risk_check_started"),
    v.literal("risk_check_completed"),
    v.literal("knowledge_search_started"),
    v.literal("knowledge_search_completed"),
    v.literal("pathway_lookup_started"),
    v.literal("pathway_lookup_completed"),
    v.literal("service_search_started"),
    v.literal("service_search_completed"),
    v.literal("matching_started"),
    v.literal("matching_completed"),
    v.literal("document_analysis_started"),
    v.literal("document_analysis_completed"),
    v.literal("draft_started"),
    v.literal("draft_completed"),
    v.literal("confirmation_required"),
    v.literal("tool_execution_started"),
    v.literal("tool_execution_completed"),
    v.literal("human_review_requested"),
    v.literal("waiting_external_response"),
    v.literal("completed"),
    v.literal("failed"),
);

export const recordActivityEvent = internalMutation({
    args: {
        userId: v.string(),
        requestId: v.string(),
        source: v.union(v.literal("web"), v.literal("mobile"), v.literal("unknown")),
        type: saadaActivityType,
        status: v.union(v.literal("started"), v.literal("completed"), v.literal("failed"), v.literal("waiting")),
        labelKey: v.string(),
        summary: v.optional(v.string()),
        metadata: v.optional(v.any()),
    },
    handler: async (ctx, args) => {
        await ctx.db.insert("saada_activity_events", {
            ...args,
            createdAt: Date.now(),
        });
    },
});

// ==========================================
// INTERNAL QUERIES FOR SECURITY GATES
// ==========================================

/**
 * Internal query to get SARA config value (for Kill Switch)
 * Used by sara_actions.ts to check maintenance mode
 */
export const getConfigInternal = internalQuery({
    args: { key: v.string() },
    handler: async (ctx, args) => {
        const config = await ctx.db
            .query("sara_config")
            .withIndex("by_key", (q) => q.eq("key", args.key))
            .first();
        return config?.value ?? null;
    },
});

export const getApprovedPromptInternal = internalQuery({ args: {}, handler: async (ctx) => {
    const approved = await ctx.db.query("saada_prompt_versions").withIndex("by_status", (q) => q.eq("status", "approved")).collect();
    return approved.sort((a, b) => b.version - a.version)[0] ?? null;
} });

/**
 * Internal query to get all SARA chat messages (for Budget check)
 * Returns all messages to calculate total token usage
 */
export const getAllChats = internalQuery({
    args: {},
    handler: async (ctx) => {
        return await ctx.db.query("sara_chats").collect();
    },
});

// Bounded, aggregate diagnostics only. Never returns source text, people or conversations.
export const getReadiness = query({
    args: {},
    handler: async (ctx) => {
        await requireAnyRole(ctx, ["admin", "staff"]);
        const [originals, sources, guides, research, chunks] = await Promise.all([
            ctx.db.query("saada_research_pdfs").take(201),
            ctx.db.query("documents").take(201),
            ctx.db.query("legal_guides").take(201),
            ctx.db.query("directory_research").take(201),
            ctx.db.query("embeddings").take(1),
        ]);
        const now = Date.now();
        const bounded = <T,>(rows: T[]) => rows.slice(0, 200);
        return {
            checkedAt: now,
            countsAreLowerBounds: [originals, sources, guides, research].some(rows => rows.length > 200),
            privatePdfOriginals: bounded(originals).filter(row => !row.archived).length,
            sourceDocuments: bounded(sources).length,
            pendingSourceDocuments: bounded(sources).filter(row => row.approvalStatus === "pending").length,
            indexedSourceDocuments: bounded(sources).filter(row => row.indexingStatus === "ready").length,
            failedSourceDocuments: bounded(sources).filter(row => row.indexingStatus === "failed").length,
            approvedCurrentSourceDocuments: bounded(sources).filter(row => row.approvalStatus === "approved" && (row.reviewDueAt ?? 0) > now).length,
            hasAnyIndexedChunks: chunks.length > 0,
            pendingGuides: bounded(guides).filter(row => row.status === "pending").length,
            approvedCurrentGuides: bounded(guides).filter(row => row.status === "approved" && row.reviewDueAt > now).length,
            privateDirectoryResearch: bounded(research).filter(row => !row.archived).length,
        };
    },
});

// Curation records suitability concerns; it never approves a source or changes reviewer identity.
export const flagDocument = mutation({
 args: {id:v.id("documents"),flags:v.array(v.string()),note:v.string()},
 handler:async(ctx,{id,flags,note})=>{
  const {user}=await requireAnyRole(ctx,["admin"]);
  const doc=await ctx.db.get(id);
  if(!doc||doc.approvalStatus!=="pending")throw new Error("Only pending sources can have curation flags changed.");
  if(flags.length>12||flags.some(f=>!f.trim()||f.length>180)||note.trim().length<10||note.length>2000)throw new Error("Provide bounded review flags and a reason.");
  await ctx.db.patch(id,{curationFlags:[...new Set(flags.map(f=>f.trim()))],curationNote:note.trim()});
  await ctx.db.insert("audit_logs",{action:"saada.source_curated",entityType:"document",entityId:id,userId:user._id,timestamp:Date.now(),metadata:{previousFlags:doc.curationFlags??[],flags,note}});
 }
});
