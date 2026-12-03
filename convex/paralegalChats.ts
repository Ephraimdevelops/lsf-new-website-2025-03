import { confirmAndOfferForOwner } from "./helpRouting";
import { createNotification } from "./lib/notifications";
import { createHelpDraft } from "./lib/helpDraft";
import {
  approvedRoutingProvider,
  requireRoutineRoutingEnabled,
  routingAffiliation,
  routingCapacity,
  routineRequestHold,
} from "./lib/routineRouting";
import {
  emptyHelpContext,
  reviewHelpContext,
  updateHelpFacts,
} from "../shared/confirmedHelpContext";
import { ConvexError, v } from "convex/values";
import { paginationOptsValidator } from "convex/server";
import { mutation, query, type QueryCtx } from "./_generated/server";
import type { Doc, Id } from "./_generated/dataModel";
import { getActiveRoles, requireAuthenticatedUser } from "./lib/auth";
import { isParalegalReady } from "./lib/paralegalAccess";
import {
  globallySuspendedReferences,
  referenceExcluded,
} from "./lib/aiCorrections";
import { canAccessCaseParticipant, getActorRoleSet } from "./lib/hakiYangu";
import { enforceRateLimit } from "./lib/rateLimits";
import { normalizeText } from "./lib/security";

async function activeProfile(
  ctx: QueryCtx,
  profileId: Id<"paralegal_applications">,
) {
  const profile = await ctx.db.get(profileId);
  if (
    !profile ||
    profile.syntheticDevelopmentFixture ||
    !isParalegalReady(profile)
  )
    return null;
  const excluded = await globallySuspendedReferences(ctx);
  if (
    excluded.size >= 1000 ||
    referenceExcluded(excluded, "paralegal:" + profile._id, profile.phone)
  )
    return null;
  const account = await ctx.db
    .query("users")
    .withIndex("by_email", (q) => q.eq("email", profile.email.toLowerCase()))
    .first();
  if (
    !account ||
    account.isDeleted ||
    !(await getActiveRoles(ctx, account._id)).includes("paralegal")
  )
    return null;
  return { profile, account };
}

async function participant(
  ctx: QueryCtx,
  id: Id<"paralegal_chats">,
  user: Doc<"users">,
) {
  const chat = await ctx.db.get(id);
  if (
    !chat ||
    (chat.beneficiaryId !== user._id && chat.paralegalId !== user._id)
  )
    return null;
  const provider = chat.paralegalId === user._id;
  const current = await activeProfile(ctx, chat.profileId);
  const verified = current?.account._id === chat.paralegalId;
  if (provider && !verified) return null;
  const beneficiary = await ctx.db.get(chat.beneficiaryId);
  if (provider && (!beneficiary || beneficiary.isDeleted)) return null;
  return {
    user,
    chat,
    provider,
    canSend:
      verified &&
      current?.profile.acceptsDirectMessages === true &&
      !!beneficiary &&
      !beneficiary.isDeleted,
    name: provider
      ? (beneficiary?.name ?? "Haki Yangu")
      : (current?.profile.fullName ?? chat.paralegalName),
  };
}

async function availableCaseProfile(ctx: QueryCtx, userId: Id<"users">) {
  if (process.env.HAKI_ROUTINE_ROUTING_ENABLED !== "true") return null;
  const now = Date.now();
  const profiles = (
    await ctx.db
      .query("provider_routing_profiles")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .collect()
  ).filter(
    (profile) =>
      profile.status === "approved" &&
      profile.reviewedBy &&
      profile.availabilityDeclaredBy === userId &&
      profile.availabilityDeclaredAt &&
      profile.availabilityDeclaredAt <= now &&
      profile.reviewExpiresAt &&
      profile.reviewExpiresAt > now,
  );
  // An offer must name exactly one reviewed professional identity.
  if (profiles.length !== 1) return null;
  const profile = profiles[0];
  const [affiliation, capacity] = await Promise.all([
    routingAffiliation(ctx, profile),
    routingCapacity(ctx, profile),
  ]);
  return affiliation && capacity.canOffer ? { profile, affiliation } : null;
}

export const open = mutation({
  args: { profileId: v.id("paralegal_applications") },
  handler: async (ctx, { profileId }) => {
    const { user } = await requireAuthenticatedUser(ctx);
    const target = await activeProfile(ctx, profileId);
    if (
      !target?.profile.acceptsDirectMessages ||
      target.account._id === user._id
    )
      throw new ConvexError("This paralegal is unavailable for messages.");
    const previous = await ctx.db
      .query("paralegal_chats")
      .withIndex("by_pair", (q) =>
        q.eq("beneficiaryId", user._id).eq("paralegalId", target.account._id),
      )
      .unique();
    if (previous) return previous._id;
    await enforceRateLimit(
      ctx,
      "direct-chat-open:" + user._id,
      8,
      24 * 60 * 60_000,
    );
    return ctx.db.insert("paralegal_chats", {
      beneficiaryId: user._id,
      paralegalId: target.account._id,
      profileId,
      paralegalName: target.profile.fullName,
      updatedAt: Date.now(),
    });
  },
});

export const get = query({
  args: { id: v.id("paralegal_chats") },
  handler: async (ctx, { id }) => {
    const { user } = await requireAuthenticatedUser(ctx);
    const access = await participant(ctx, id, user);
    if (!access) return null;
    const recentCases = await ctx.db
      .query("cases")
      .withIndex("by_beneficiary", (q) =>
        q.eq("beneficiaryId", access.chat.beneficiaryId),
      )
      .order("desc")
      .take(25);
    const roles = await getActorRoleSet(ctx, access.chat.paralegalId);
    const sharedCases = await Promise.all(
      recentCases.map(async (record) => {
        if (
          record.status === "closed" ||
          (record.creationSource === "automatic" &&
            record.status === "assignment_pending")
        )
          return null;
        const link = await ctx.db
          .query("case_participants")
          .withIndex("by_case_user", (q) =>
            q.eq("caseId", record._id).eq("userId", access.chat.paralegalId),
          )
          .filter((q) => q.eq(q.field("status"), "active"))
          .first();
        return link &&
          (await canAccessCaseParticipant(ctx, link, roles, record))
          ? { caseId: record._id, publicId: record.publicId }
          : null;
      }),
    );
    const latest = access.chat.caseOfferMessageId
      ? await ctx.db.get(access.chat.caseOfferMessageId)
      : null;
    const offer = latest?.caseOffer;
    const pending = Boolean(
      offer && !latest?.openedCaseId && offer.expiresAt > Date.now(),
    );
    const activeCases = sharedCases.filter((record) => record !== null);
    return {
      name: access.name,
      canOfferCase:
        access.provider &&
        access.canSend &&
        !pending &&
        access.chat.hasMessages === true &&
        Boolean(await availableCaseProfile(ctx, user._id)),
      caseOffer:
        !latest || !offer
          ? undefined
          : {
              messageId: latest._id,
              providerName: offer.providerName,
              organizationName: offer.organizationName,
              state: latest.openedCaseId
                ? ("opened" as const)
                : pending && access.canSend
                  ? ("waiting" as const)
                  : ("unavailable" as const),
              caseId: activeCases.find(
                (record) => record.caseId === latest.openedCaseId,
              )?.caseId,
            },
      sharedCases: activeCases,
      provider: access.provider,
      canSend: access.canSend,
      outcome: access.chat.outcome,
    };
  },
});

export const messages = query({
  args: {
    id: v.id("paralegal_chats"),
    paginationOpts: paginationOptsValidator,
  },
  handler: async (ctx, { id, paginationOpts }) => {
    const { user } = await requireAuthenticatedUser(ctx);
    const access = await participant(ctx, id, user);
    if (!access) return { page: [], isDone: true, continueCursor: "" };
    const result = await ctx.db
      .query("paralegal_chat_messages")
      .withIndex("by_chat", (q) => q.eq("chatId", id))
      .order("desc")
      .paginate(paginationOpts);
    return {
      ...result,
      page: result.page.map((row) => ({
        _id: row._id,
        body: row.body,
        sentAt: row.sentAt,
        mine: row.senderId === access.user._id,
      })),
    };
  },
});

export const send = mutation({
  args: {
    id: v.id("paralegal_chats"),
    body: v.string(),
    clientId: v.string(),
    startHelping: v.optional(v.boolean()),
  },
  handler: async (ctx, { id, body, clientId, startHelping }) => {
    const { user } = await requireAuthenticatedUser(ctx);
    const access = await participant(ctx, id, user);
    if (!access) throw new ConvexError("This conversation is unavailable.");
    const text = normalizeText(body, "Message", 3000);
    const key = normalizeText(clientId, "Message identity", 100);
    const prior = await ctx.db
      .query("paralegal_chat_messages")
      .withIndex("by_chat_sender_client", (q) =>
        q.eq("chatId", id).eq("senderId", access.user._id).eq("clientId", key),
      )
      .unique();
    if (prior) {
      if (
        prior.body !== text ||
        Boolean(prior.caseOffer) !== Boolean(startHelping)
      )
        throw new ConvexError("Message retry must match the original.");
      return prior._id;
    }
    if (!access.canSend)
      throw new ConvexError("This conversation is closed to new messages.");
    await enforceRateLimit(
      ctx,
      "direct-chat-send:" + access.user._id,
      15,
      60_000,
    );
    const sentAt = Date.now();
    let caseOffer: Doc<"paralegal_chat_messages">["caseOffer"];
    if (startHelping) {
      if (!access.provider || !access.chat.hasMessages)
        throw new ConvexError(
          "Only the paralegal can offer to start casework.",
        );
      const latest = access.chat.caseOfferMessageId
        ? await ctx.db.get(access.chat.caseOfferMessageId)
        : null;
      if (
        latest?.caseOffer &&
        !latest.openedCaseId &&
        latest.caseOffer.expiresAt > sentAt
      ) {
        throw new ConvexError(
          "A case offer is already waiting for confirmation.",
        );
      }
      const eligible = await availableCaseProfile(ctx, user._id);
      if (!eligible)
        throw new ConvexError(
          "A current reviewed casework profile and capacity are required.",
        );
      caseOffer = {
        routingProfileId: eligible.profile._id,
        scopeVersion: eligible.profile.scopeVersion,
        providerName: eligible.profile.publicName,
        organizationName: eligible.affiliation.organizationName,
        organizationAgreementVersion:
          eligible.affiliation.organizationAgreementVersion,
        expiresAt: sentAt + 48 * 3_600_000,
      };
    }
    const message = await ctx.db.insert("paralegal_chat_messages", {
      chatId: id,
      senderId: access.user._id,
      body: text,
      clientId: key,
      sentAt,
      caseOffer,
    });
    await ctx.db.patch(id, {
      updatedAt: sentAt,
      hasMessages: true,
      ...(caseOffer ? { caseOfferMessageId: message } : {}),
    });
    // A direct chat has no case-specific safe-contact choice. Keep these alerts in the app.
    await ctx.db.insert("notifications", {
      userId: access.provider
        ? access.chat.beneficiaryId
        : access.chat.paralegalId,
      type: "message.received",
      titleKey: "notifications.update.title",
      bodyKey: "notifications.messageReceived.body",
      resourceType: "paralegal_chat",
      resourceId: id,
      createdAt: sentAt,
    });
    return message;
  },
});

export const confirmCase = mutation({
  args: {
    id: v.id("paralegal_chats"),
    messageId: v.id("paralegal_chat_messages"),
    description: v.string(),
    region: v.string(),
    district: v.string(),
    issueCategory: v.optional(
      v.union(
        v.literal("employment"),
        v.literal("land"),
        v.literal("family"),
        v.literal("safety"),
        v.literal("consumer"),
        v.literal("other"),
      ),
    ),
    urgency: v.union(
      v.literal("standard"),
      v.literal("urgent"),
      v.literal("immediate_safety"),
    ),
    locale: v.union(v.literal("sw"), v.literal("en")),
    preferredLanguage: v.union(
      v.literal("sw"),
      v.literal("en"),
      v.literal("both"),
    ),
    disclosureVersion: v.literal("provider-sharing-v1"),
  },
  handler: async (ctx, args) => {
    const { user } = await requireAuthenticatedUser(ctx);
    const access = await participant(ctx, args.id, user);
    if (!access || access.provider)
      throw new ConvexError("Only the person seeking help can confirm a case.");
    const message = await ctx.db.get(args.messageId);
    const offer = message?.caseOffer;
    if (
      !message ||
      message.chatId !== args.id ||
      message.senderId !== access.chat.paralegalId ||
      !offer
    ) {
      throw new ConvexError("Case offer unavailable.");
    }
    if (message.openedCaseId) return { caseId: message.openedCaseId };
    requireRoutineRoutingEnabled();
    if (
      !access.canSend ||
      access.chat.caseOfferMessageId !== message._id ||
      offer.expiresAt <= Date.now()
    ) {
      throw new ConvexError("This case offer is no longer available.");
    }
    const description = normalizeText(args.description, "Case summary", 3000);
    const region = normalizeText(args.region, "Region", 100);
    const district = normalizeText(args.district, "District", 100);
    const details = {
      description,
      region,
      district,
      issueCategory: args.issueCategory,
      urgency: args.urgency,
      preferredLanguage: args.preferredLanguage,
      safeContactMethod: "in_app" as const,
      locale: args.locale,
      intakeVersion: 2 as const,
    };
    if (description.length < 10)
      throw new ConvexError("Enter a brief case summary.");
    if (routineRequestHold(details))
      throw new ConvexError(
        "This request needs LSF or specialist support. Use Ask for Help.",
      );
    const profile = await ctx.db.get(offer.routingProfileId);
    const candidate =
      profile &&
      profile.userId === access.chat.paralegalId &&
      profile.scopeVersion === offer.scopeVersion
        ? await approvedRoutingProvider(ctx, profile, details)
        : null;
    if (
      !profile ||
      !candidate ||
      candidate.name !== offer.providerName ||
      candidate.organizationName !== offer.organizationName ||
      candidate.organizationAgreementVersion !==
        offer.organizationAgreementVersion
    ) {
      throw new ConvexError(
        "This helper’s approved area, service or capacity does not match the case. Use Ask for Help for alternatives.",
      );
    }
    const provider = await ctx.db.get(profile.userId);
    if (!provider || provider.isDeleted)
      throw new ConvexError("This helper is unavailable.");
    const intakeContext = reviewHelpContext(
      updateHelpFacts(emptyHelpContext(), {
        description,
        incidentRegion: region,
        incidentDistrict: district,
        issueCategory: details.issueCategory,
        urgency: details.urgency,
        preferredLanguage: details.preferredLanguage,
        safeContactMethod: details.safeContactMethod,
      }),
    );
    const action = "chat-case-" + message._id.replace(/[^a-zA-Z0-9_-]/g, "-");
    await enforceRateLimit(
      ctx,
      `intake-create:${user._id}`,
      10,
      60 * 60 * 1000,
    );
    const draft = await createHelpDraft(ctx, user._id, action, {
      ...details,
      intakeContext,
    });
    const request = await ctx.db.get(draft.requestId);
    if (!request) throw new ConvexError("Request unavailable.");
    const result = await confirmAndOfferForOwner(
      ctx,
      {
        requestId: draft.requestId,
        expectedVersion: draft.version,
        contextRevision: intakeContext.revision,
        profileId: profile._id,
        scopeVersion: offer.scopeVersion,
        clientActionId: action,
        disclosureVersion: args.disclosureVersion,
      },
      { user, request },
      { acceptedByProvider: provider },
    );
    if (!result.caseId || result.status !== "accepted")
      throw new ConvexError("Unable to open the case.");
    await ctx.db.patch(message._id, {
      openedCaseId: result.caseId,
    });
    await ctx.db.patch(args.id, { updatedAt: Date.now() });
    await createNotification(ctx, {
      userId: provider._id,
      type: "case.chat_opened",
      titleKey: "notifications.update.title",
      bodyKey: "notifications.caseChatOpened.body",
      resourceType: "case",
      resourceId: result.caseId,
    });
    return { caseId: result.caseId };
  },
});

export const recordOutcome = mutation({
  args: {
    id: v.id("paralegal_chats"),
    outcome: v.union(
      v.literal("help_given"),
      v.literal("signposted"),
      v.literal("follow_up"),
    ),
  },
  handler: async (ctx, { id, outcome }) => {
    const { user } = await requireAuthenticatedUser(ctx);
    const access = await participant(ctx, id, user);
    if (!access?.provider || !access.canSend)
      throw new ConvexError(
        "Only the active paralegal can record the next step.",
      );
    const message = await ctx.db
      .query("paralegal_chat_messages")
      .withIndex("by_chat", (q) => q.eq("chatId", id))
      .first();
    if (!message)
      throw new ConvexError(
        "Start the conversation before recording an outcome.",
      );
    await ctx.db.patch(id, { outcome, updatedAt: Date.now() });
  },
});

export const inbox = query({
  args: { asProvider: v.boolean() },
  handler: async (ctx, { asProvider }) => {
    const { user } = await requireAuthenticatedUser(ctx);
    const rows = asProvider
      ? await ctx.db
          .query("paralegal_chats")
          .withIndex("by_paralegal_inbox", (q) =>
            q.eq("paralegalId", user._id).eq("hasMessages", true),
          )
          .order("desc")
          .take(30)
      : await ctx.db
          .query("paralegal_chats")
          .withIndex("by_beneficiary_updated", (q) =>
            q.eq("beneficiaryId", user._id),
          )
          .order("desc")
          .take(30);
    const threads = await Promise.all(
      rows.map(async (row) => {
        const access = await participant(ctx, row._id, user);
        if (!access) return null;
        const latest = await ctx.db
          .query("paralegal_chat_messages")
          .withIndex("by_chat", (q) => q.eq("chatId", row._id))
          .order("desc")
          .first();
        if (asProvider && !latest) return null;
        const offerMessage = row.caseOfferMessageId
          ? await ctx.db.get(row.caseOfferMessageId)
          : null;
        return {
          id: row._id,
          name: access.name,
          preview: latest?.body.slice(0, 160),
          updatedAt: row.updatedAt,
          closed: !access.canSend,
          caseAwaitingConfirmation: Boolean(
            access.canSend &&
            offerMessage?.caseOffer &&
            !offerMessage.openedCaseId &&
            offerMessage.caseOffer.expiresAt > Date.now(),
          ),
        };
      }),
    );
    return threads.filter((thread) => thread !== null);
  },
});
