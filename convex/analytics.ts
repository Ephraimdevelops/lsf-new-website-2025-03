import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import type { Doc, Id } from "./_generated/dataModel";
import type { MutationCtx } from "./_generated/server";
import { requireAnyRole } from "./lib/auth";

// ==========================================
// MISSION CONTROL ANALYTICS ENGINE
// Comprehensive user journey tracking
// ==========================================

/**
 * Extended Event Types for Full Funnel Tracking:
 * - page_view: General page visit
 * - news_view: Article read tracking
 * - publication_download: PDF download tracking
 * - paralegal_page_view: Recruitment funnel stage 1
 * - paralegal_signup_start: Recruitment funnel stage 2
 * - paralegal_signup_complete: Recruitment funnel stage 3
 * - sara_session_start: New AI chat session
 * - chat_topic: Classified chat topic
 * - click: CTA interactions
 * - search: Search queries
 */

// ==========================================
// CORE EVENT LOGGING
// ==========================================

type AnalyticsEvent = Doc<"analytics_events">;
type AnalyticsMeta = Record<string, unknown>;

function getStringMeta(meta: unknown, key: string) {
    if (!meta || typeof meta !== "object" || Array.isArray(meta)) return undefined;
    const value = (meta as AnalyticsMeta)[key];
    return typeof value === "string" ? value : undefined;
}

async function incrementCounter(
    ctx: MutationCtx,
    table: "publications",
    id: string,
    field: "downloadCount" | "views",
) {
    const normalizedId = ctx.db.normalizeId(table, id);
    if (!normalizedId) return;

    const publication = await ctx.db.get(normalizedId as Id<"publications">);
    if (!publication) return;
    await ctx.db.patch(publication._id, {
        [field]: (publication[field] ?? 0) + 1,
    });
}

async function incrementNewsViews(
    ctx: MutationCtx,
    id: string,
) {
    const normalizedId = ctx.db.normalizeId("news", id);
    if (!normalizedId) return;

    const article = await ctx.db.get(normalizedId as Id<"news">);
    if (!article) return;
    await ctx.db.patch(article._id, {
        views: (article.views ?? 0) + 1,
    });
}

export const logEvent = mutation({
    args: {
        type: v.union(
            v.literal("page_view"),
            v.literal("news_view"),
            v.literal("news_read"),
            v.literal("news_click"),
            v.literal("publication_download"),
            v.literal("paralegal_page_view"),
            v.literal("paralegal_signup_start"),
            v.literal("paralegal_signup_complete"),
            v.literal("sara_session_start"),
            v.literal("chat_topic"),
            v.literal("opportunity_view"),
            v.literal("opportunity_apply_click"),
            v.literal("story_view"),
            v.literal("donation_click"),
            v.literal("click"),
            v.literal("search")
        ),
        resourceId: v.optional(v.string()),
        resourceType: v.optional(v.string()),
        meta: v.optional(v.any()),
        visitorId: v.optional(v.string()),
    },
    handler: async (ctx, args) => {
        // Public callers may be stale or malicious. Never retain URL queries,
        // referrers, user agents, search text, or arbitrary metadata here.
        const safeMeta = args.type === "page_view" ? {
            sourceClass: ["direct", "search", "social", "other"].includes(getStringMeta(args.meta, "sourceClass") || "") ? getStringMeta(args.meta, "sourceClass") : undefined,
            deviceClass: ["mobile", "desktop"].includes(getStringMeta(args.meta, "deviceClass") || "") ? getStringMeta(args.meta, "deviceClass") : undefined,
        } : args.type === "search" ? undefined : args.meta;
        // 1. Deduplication Guard: Skip if same visitor logged same event in last 5s
        if (args.visitorId && (args.type === "page_view" || args.type.includes("_view"))) {
            const fiveSecsAgo = Date.now() - 5000;
            const recent = await ctx.db.query("analytics_events")
                .withIndex("by_type", q => q.eq("type", args.type))
                .filter(q => q.and(
                    q.eq(q.field("visitorId"), args.visitorId),
                    q.eq(q.field("resourceId"), args.resourceId),
                    q.gte(q.field("timestamp"), fiveSecsAgo)
                ))
                .first();

            if (recent) return; // Skip duplicate
        }

        const identity = await ctx.auth.getUserIdentity();

        await ctx.db.insert("analytics_events", {
            type: args.type,
            resourceId: args.resourceId,
            resourceType: args.resourceType,
            meta: safeMeta,
            userId: identity?.subject || "anonymous",
            visitorId: args.visitorId,
            timestamp: Date.now(),
            sessionDate: new Date().toISOString().split('T')[0],
        });

        // Sync counters to documents for easier admin display
        if (args.resourceId) {
            if (args.type === "publication_download") {
                await incrementCounter(ctx, "publications", args.resourceId, "downloadCount");
            } else if (args.type === "page_view" && args.resourceType === "publication") {
                await incrementCounter(ctx, "publications", args.resourceId, "views");
            } else if (args.type === "news_view") {
                await incrementNewsViews(ctx, args.resourceId);
            }
        }

        return { success: true };
    },
});

// ==========================================
// KNOWLEDGE HUB METRICS (Section A)
// ==========================================

export const getKnowledgeStats = query({
    args: { days: v.optional(v.number()) },
    handler: async (ctx, args) => {
        await requireAnyRole(ctx, ["admin"]);

        const daysAgo = args.days || 30;
        const cutoff = Date.now() - (daysAgo * 24 * 60 * 60 * 1000);

        // Get all publication downloads
        const downloads = await ctx.db
            .query("analytics_events")
            .withIndex("by_type_timestamp", q => q.eq("type", "publication_download").gte("timestamp", cutoff))
            .collect();

        // Get all news views
        const newsViews = await ctx.db
            .query("analytics_events")
            .withIndex("by_type_timestamp", q => q.eq("type", "news_view").gte("timestamp", cutoff))
            .collect();

        // Aggregate top PDFs
        const pdfStats: Record<string, { count: number; title: string }> = {};
        for (const event of downloads) {
            const id = event.resourceId || "unknown";
            const title = getStringMeta(event.meta, "title") || id;
            if (!pdfStats[id]) pdfStats[id] = { count: 0, title };
            pdfStats[id].count++;
        }

        // Aggregate top news
        const newsStats: Record<string, { count: number; title: string }> = {};
        for (const event of newsViews) {
            const id = event.resourceId || "unknown";
            const title = getStringMeta(event.meta, "title") || id;
            if (!newsStats[id]) newsStats[id] = { count: 0, title };
            newsStats[id].count++;
        }

        const topPDFs = Object.entries(pdfStats)
            .sort(([, a], [, b]) => b.count - a.count)
            .slice(0, 5)
            .map(([id, data]) => ({ id, title: data.title, downloads: data.count }));

        const topNews = Object.entries(newsStats)
            .sort(([, a], [, b]) => b.count - a.count)
            .slice(0, 10)
            .map(([id, data]) => ({ id, title: data.title, views: data.count }));

        return {
            totalDownloads: downloads.length,
            totalNewsViews: newsViews.length,
            topPDFs,
            topNews,
            periodDays: daysAgo,
        };
    },
});

// ==========================================
// HUMAN NETWORK METRICS - Paralegal Funnel (Section B)
// ==========================================

export const getParalegalFunnel = query({
    args: { days: v.optional(v.number()) },
    handler: async (ctx, args) => {
        await requireAnyRole(ctx, ["admin"]);

        const daysAgo = args.days || 30;
        const cutoff = Date.now() - (daysAgo * 24 * 60 * 60 * 1000);

        // Stage 1: Page Views
        const pageViews = await ctx.db
            .query("analytics_events")
            .withIndex("by_type_timestamp", q => q.eq("type", "paralegal_page_view").gte("timestamp", cutoff))
            .collect();

        // Stage 2: Signup Starts
        const signupStarts = await ctx.db
            .query("analytics_events")
            .withIndex("by_type_timestamp", q => q.eq("type", "paralegal_signup_start").gte("timestamp", cutoff))
            .collect();

        // Stage 3: Signup Completes
        const signupCompletes = await ctx.db
            .query("analytics_events")
            .withIndex("by_type_timestamp", q => q.eq("type", "paralegal_signup_complete").gte("timestamp", cutoff))
            .collect();

        const stage1 = pageViews.length;
        const stage2 = signupStarts.length;
        const stage3 = signupCompletes.length;

        // Calculate conversion rates
        const conversionRate = stage1 > 0 ? Math.round((stage3 / stage1) * 100) : 0;
        const dropoffRate1 = stage1 > 0 ? Math.round(((stage1 - stage2) / stage1) * 100) : 0;
        const dropoffRate2 = stage2 > 0 ? Math.round(((stage2 - stage3) / stage2) * 100) : 0;

        return {
            funnel: [
                { stage: "Page View", count: stage1, label: "Visited Signup Page" },
                { stage: "Started", count: stage2, label: "Began Application" },
                { stage: "Completed", count: stage3, label: "Submitted Application" },
            ],
            conversionRate,
            dropoffRate1,
            dropoffRate2,
            periodDays: daysAgo,
        };
    },
});

// ==========================================
// SARA INTELLIGENCE METRICS (Section C)
// ==========================================

// Cost calculation using GPT-4o pricing
export const getCostMetrics = query({
    args: { days: v.optional(v.number()) },
    handler: async (ctx, args) => {
        await requireAnyRole(ctx, ["admin"]);

        const daysAgo = args.days || 30;
        const cutoff = Date.now() - (daysAgo * 24 * 60 * 60 * 1000);

        // Get all SARA chats
        const chats = await ctx.db
            .query("sara_chats")
            .withIndex("by_timestamp", q => q.gte("timestamp", cutoff))
            .collect();

        // Calculate total tokens
        let totalInputTokens = 0;
        let totalOutputTokens = 0;
        let totalTokens = 0;

        for (const chat of chats) {
            const tokens = chat.tokens || 0;
            totalTokens += tokens;

            // Estimate 60% input, 40% output (typical chat ratio)
            if (chat.role === "user") {
                totalInputTokens += tokens;
            } else {
                totalOutputTokens += tokens;
            }
        }

        // GPT-4o Pricing: $2.50/1M input, $10.00/1M output
        const inputCost = (totalInputTokens / 1_000_000) * 2.50;
        const outputCost = (totalOutputTokens / 1_000_000) * 10.00;
        const totalCost = inputCost + outputCost;

        // Count unique sessions
        const sessions = await ctx.db
            .query("analytics_events")
            .withIndex("by_type_timestamp", q => q.eq("type", "sara_session_start").gte("timestamp", cutoff))
            .collect();

        const sessionCount = sessions.length || 1;
        const costPerChat = totalCost / sessionCount;

        return {
            totalTokens,
            totalInputTokens,
            totalOutputTokens,
            totalCost: Math.round(totalCost * 100) / 100,
            costPerChat: Math.round(costPerChat * 100) / 100,
            sessionCount,
            periodDays: daysAgo,
        };
    },
});

// Get chat topic breakdown
export const getChatTopicStats = query({
    args: { days: v.optional(v.number()) },
    handler: async (ctx, args) => {
        await requireAnyRole(ctx, ["admin"]);

        const daysAgo = args.days || 30;
        const cutoff = Date.now() - (daysAgo * 24 * 60 * 60 * 1000);

        const events = await ctx.db
            .query("analytics_events")
            .withIndex("by_type_timestamp", q => q.eq("type", "chat_topic").gte("timestamp", cutoff))
            .collect();

        // Aggregate by topic
        const topicStats: Record<string, number> = {
            "Land": 0,
            "Probate": 0,
            "GBV": 0,
            "Child": 0,
            "Employment": 0,
            "Other": 0,
        };

        for (const event of events) {
            const topic = getStringMeta(event.meta, "topic") || event.resourceId || "Other";
            if (topicStats[topic] !== undefined) {
                topicStats[topic]++;
            } else {
                topicStats["Other"]++;
            }
        }

        const total = events.length || 1;

        return {
            topics: Object.entries(topicStats)
                .filter(([, count]) => count > 0)
                .map(([name, value]) => ({
                    name,
                    value,
                    percentage: Math.round((value / total) * 100),
                })),
            totalClassified: total,
            periodDays: daysAgo,
        };
    },
});

// Daily chat trends
export const getDailyChats = query({
    args: { days: v.optional(v.number()) },
    handler: async (ctx, args) => {
        await requireAnyRole(ctx, ["admin"]);

        const daysAgo = args.days || 30;
        const cutoff = Date.now() - (daysAgo * 24 * 60 * 60 * 1000);

        const sessions = await ctx.db
            .query("analytics_events")
            .withIndex("by_type_timestamp", q => q.eq("type", "sara_session_start").gte("timestamp", cutoff))
            .collect();

        // Aggregate by date
        const dailyStats: Record<string, number> = {};
        for (const event of sessions) {
            const date = event.sessionDate || new Date(event.timestamp).toISOString().split('T')[0];
            dailyStats[date] = (dailyStats[date] || 0) + 1;
        }

        // Fill in missing days
        const result = [];
        for (let i = daysAgo - 1; i >= 0; i--) {
            const date = new Date();
            date.setDate(date.getDate() - i);
            const dateStr = date.toISOString().split('T')[0];
            result.push({
                date: dateStr,
                chats: dailyStats[dateStr] || 0,
            });
        }

        return result;
    },
});

// ==========================================
// USER GROWTH METRICS (Section D)
// ==========================================

export const getUserGrowth = query({
    args: { days: v.optional(v.number()) },
    handler: async (ctx, args) => {
        await requireAnyRole(ctx, ["admin"]);

        const daysAgo = args.days || 30;
        const cutoff = Date.now() - (daysAgo * 24 * 60 * 60 * 1000);

        // Get all users and filter by creation time
        const users = await ctx.db.query("users").collect();

        // Aggregate by date
        const dailyStats: Record<string, number> = {};
        for (const u of users) {
            if (u._creationTime >= cutoff) {
                const date = new Date(u._creationTime).toISOString().split('T')[0];
                dailyStats[date] = (dailyStats[date] || 0) + 1;
            }
        }

        // Build cumulative chart data
        const result = [];
        let cumulative = users.filter(u => u._creationTime < cutoff).length;

        for (let i = daysAgo - 1; i >= 0; i--) {
            const date = new Date();
            date.setDate(date.getDate() - i);
            const dateStr = date.toISOString().split('T')[0];
            cumulative += dailyStats[dateStr] || 0;
            result.push({
                date: dateStr,
                users: cumulative,
                newUsers: dailyStats[dateStr] || 0,
            });
        }

        return {
            data: result,
            totalUsers: users.length,
            newUsersInPeriod: users.filter(u => u._creationTime >= cutoff).length,
        };
    },
});

// ==========================================
// LEGACY COMPATIBILITY
// ==========================================

export const getPageViewStats = query({
    args: { days: v.optional(v.number()) },
    handler: async (ctx, args) => {
        await requireAnyRole(ctx, ["admin"]);

        const daysAgo = args.days || 30;
        const cutoff = Date.now() - (daysAgo * 24 * 60 * 60 * 1000);

        const events = await ctx.db
            .query("analytics_events")
            .withIndex("by_type_timestamp", q => q.eq("type", "page_view").gte("timestamp", cutoff))
            .collect();

        const pageStats: Record<string, number> = {};
        for (const event of events) {
            const page = event.resourceId || "unknown";
            pageStats[page] = (pageStats[page] || 0) + 1;
        }

        const sorted = Object.entries(pageStats)
            .sort(([, a], [, b]) => b - a)
            .slice(0, 20);

        return {
            totalViews: events.length,
            topPages: sorted.map(([page, count]) => ({ page, count })),
            periodDays: daysAgo,
        };
    },
});

// ==========================================
// MASTER DASHBOARD QUERY
// Aggregates all metrics for the Enhanced Dashboard
// ==========================================

export const getDashboardOverview = query({
    args: { days: v.optional(v.number()) },
    handler: async (ctx, args) => {
        await requireAnyRole(ctx, ["admin"]);

        // 2. Time Range
        const daysAgo = args.days || 30;
        const cutoff = Date.now() - (daysAgo * 24 * 60 * 60 * 1000);

        // 3. Fetch Events (Optimization: parallel fetch)
        const [
            allPageViews,
            allDownloads,
            allNewsViews, // Legacy views
            allNewsReads,
            allNewsClicks,
            allOpportunityViews,
            allOpportunityApplies,
            allStoryViews,
            allDonationClicks,
            allProgramViews, // Actually Paralegal Page views (stage 1)
            allParalegalStarts, // Stage 2
            allParalegalCompletes, // Stage 3
            allSaraSessions,
            totalNewsDocs,
            totalPubDocs,
            recentNews,
            recentPubs
        ] = await Promise.all([
            ctx.db.query("analytics_events").withIndex("by_type_timestamp", q => q.eq("type", "page_view").gte("timestamp", cutoff)).collect(),
            ctx.db.query("analytics_events").withIndex("by_type_timestamp", q => q.eq("type", "publication_download").gte("timestamp", cutoff)).collect(),
            ctx.db.query("analytics_events").withIndex("by_type_timestamp", q => q.eq("type", "news_view").gte("timestamp", cutoff)).collect(),
            ctx.db.query("analytics_events").withIndex("by_type_timestamp", q => q.eq("type", "news_read").gte("timestamp", cutoff)).collect(),
            ctx.db.query("analytics_events").withIndex("by_type_timestamp", q => q.eq("type", "news_click").gte("timestamp", cutoff)).collect(),
            ctx.db.query("analytics_events").withIndex("by_type_timestamp", q => q.eq("type", "opportunity_view").gte("timestamp", cutoff)).collect(),
            ctx.db.query("analytics_events").withIndex("by_type_timestamp", q => q.eq("type", "opportunity_apply_click").gte("timestamp", cutoff)).collect(),
            ctx.db.query("analytics_events").withIndex("by_type_timestamp", q => q.eq("type", "story_view").gte("timestamp", cutoff)).collect(),
            ctx.db.query("analytics_events").withIndex("by_type_timestamp", q => q.eq("type", "donation_click").gte("timestamp", cutoff)).collect(),

            // Programs tracked via page reads (legacy or specific events)
            ctx.db.query("analytics_events").withIndex("by_type_timestamp", q => q.eq("type", "paralegal_page_view").gte("timestamp", cutoff)).collect(),
            ctx.db.query("analytics_events").withIndex("by_type_timestamp", q => q.eq("type", "paralegal_signup_start").gte("timestamp", cutoff)).collect(),
            ctx.db.query("analytics_events").withIndex("by_type_timestamp", q => q.eq("type", "paralegal_signup_complete").gte("timestamp", cutoff)).collect(),
            ctx.db.query("analytics_events").withIndex("by_type_timestamp", q => q.eq("type", "sara_session_start").gte("timestamp", cutoff)).collect(),

            // Document counts
            ctx.db.query("news").collect().then(res => res.length),
            ctx.db.query("publications").collect().then(res => res.length),

            // Recent Items
            ctx.db.query("news").order("desc").take(5),
            ctx.db.query("publications").order("desc").take(5),
        ]);


        // 4. Calculate Key Metrics
        const totalPageViews = allPageViews.length;
        const totalDownloads = allDownloads.length;

        // Accurate Unique Visitors Calculation
        const uniqueVisitors = new Set<string>();
        [
            ...allPageViews,
            ...allDownloads,
            ...allNewsViews,
            ...allNewsReads,
            ...allNewsClicks,
            ...allOpportunityViews,
            ...allOpportunityApplies,
            ...allStoryViews,
            ...allDonationClicks,
            ...allProgramViews,
            ...allParalegalStarts,
            ...allParalegalCompletes,
            ...allSaraSessions
        ].forEach(event => {
            // Count by visitorId if present, otherwise fallback to userId, otherwise fallback to a generic anonymous hash
            if (event.visitorId) {
                uniqueVisitors.add(`vid_${event.visitorId}`);
            } else if (event.userId && event.userId !== "anonymous") {
                uniqueVisitors.add(`uid_${event.userId}`);
            }
        });

        const totalVisitors = uniqueVisitors.size;

        // 5. Daily Stats
        const dailyMap = new Map<string, { visitors: number; pageViews: number; downloads: number }>();

        // Initialize last 30 days
        for (let i = 0; i < daysAgo; i++) {
            const d = new Date();
            d.setDate(d.getDate() - i);
            dailyMap.set(d.toISOString().split('T')[0], { visitors: 0, pageViews: 0, downloads: 0 });
        }

        // Fill data
        const fillDaily = (events: AnalyticsEvent[], type: 'visitors' | 'pageViews' | 'downloads') => {
            events.forEach(e => {
                const date = new Date(e.timestamp).toISOString().split('T')[0];
                if (dailyMap.has(date)) {
                    const entry = dailyMap.get(date)!;
                    entry[type]++;
                    dailyMap.set(date, entry);
                }
            });
        };

        fillDaily(allPageViews, 'pageViews');
        fillDaily(allDownloads, 'downloads');
        const dailyVisitors = new Map<string, Set<string>>();
        allPageViews.forEach(event => {
            const id = event.visitorId || (event.userId !== "anonymous" ? event.userId : undefined);
            if (!id) return;
            const date = new Date(event.timestamp).toISOString().split('T')[0];
            if (!dailyVisitors.has(date)) dailyVisitors.set(date, new Set());
            dailyVisitors.get(date)!.add(id);
        });
        dailyVisitors.forEach((ids, date) => {
            const entry = dailyMap.get(date);
            if (entry) entry.visitors = ids.size;
        });

        const dailyStats = Array.from(dailyMap.entries())
            .map(([date, stats]) => ({ date, ...stats }))
            .sort((a, b) => a.date.localeCompare(b.date));

        // 6. Top Pages
        const pageCounts: Record<string, number> = {};
        allPageViews.forEach(e => {
            const url = e.resourceId || 'unknown';
            pageCounts[url] = (pageCounts[url] || 0) + 1;
        });

        const topPages = Object.entries(pageCounts)
            .sort(([, a], [, b]) => b - a)
            .slice(0, 5)
            .map(([page, views]) => ({ page, views }));

        // 7. Content Performance
        // Merge news and downloads info
        const contentPerf = [
            ...allDownloads.map(d => ({ title: d.resourceId || "Document", type: "Publication", action: "download" })),
            ...allNewsViews.map(n => ({ title: n.resourceId || "Article", type: "News", action: "view" }))
        ];

        // Group by title
        const contentMap: Record<string, { views: number; downloads: number; type: string }> = {};
        contentPerf.forEach(c => {
            if (!contentMap[c.title]) contentMap[c.title] = { views: 0, downloads: 0, type: c.type };
            if (c.action === 'view') contentMap[c.title].views++;
            if (c.action === 'download') contentMap[c.title].downloads++;
        });

        const contentPerformance = Object.entries(contentMap)
            .sort(([, a], [, b]) => (b.views + b.downloads * 5) - (a.views + a.downloads * 5))
            .slice(0, 5)
            .map(([title, stats]) => ({ title, ...stats }));

        const recentActivity = [
            ...recentNews.map(n => ({
                id: n._id,
                type: "news",
                action: "Published",
                description: n.title,
                timestamp: n.date // Assuming date exists
            })),
            ...recentPubs.map(p => ({
                id: p._id,
                type: "publication",
                action: "Uploaded",
                description: p.title,
                timestamp: p.publishedDate
            }))
        ].sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
            .slice(0, 10);


        // 8. Real Aggregations (Replacing Mocks)
        const allEvents = [
            ...allPageViews, ...allDownloads, ...allNewsViews, ...allNewsReads, ...allNewsClicks,
            ...allOpportunityViews, ...allOpportunityApplies, ...allStoryViews, ...allDonationClicks,
            ...allProgramViews, ...allParalegalStarts, ...allParalegalCompletes, ...allSaraSessions
        ];

        // Active Users (last 5 minutes)
        const fiveMinsAgo = Date.now() - (5 * 60 * 1000);
        const activeVisitors = new Set<string>();
        allEvents.forEach(e => {
            if (e.timestamp >= fiveMinsAgo) {
                if (e.visitorId) activeVisitors.add(`vid_${e.visitorId}`);
                else if (e.userId && e.userId !== "anonymous") activeVisitors.add(`uid_${e.userId}`);
            }
        });
        const activeUsersCount = activeVisitors.size;

        // Traffic Sources & Device Types
        let directCount = 0, searchCount = 0, socialCount = 0, otherSourceCount = 0;
        let desktopCount = 0, mobileCount = 0;
        let visitorsWithReferrer = 0, visitorsWithDevice = 0;

        const visitorSources = new Map<string, string>();
        const visitorDevices = new Map<string, string>();

        // Sort ascending to get first event
        const sortedEvents = [...allEvents].sort((a, b) => a.timestamp - b.timestamp);

        sortedEvents.forEach(e => {
            const vid = e.visitorId ? `vid_${e.visitorId}` : (e.userId !== "anonymous" ? `uid_${e.userId}` : null);
            if (!vid) return;
            const userAgent = getStringMeta(e.meta, "userAgent");
            const deviceClass = getStringMeta(e.meta, "deviceClass");
            const referrer = getStringMeta(e.meta, "referrer");
            const sourceClass = getStringMeta(e.meta, "sourceClass");

            // Device Tracking
            if (deviceClass && ["mobile", "desktop"].includes(deviceClass) && !visitorDevices.has(vid)) {
                visitorDevices.set(vid, deviceClass);
            } else if (userAgent && !visitorDevices.has(vid)) {
                const ua = userAgent.toLowerCase();
                const isMobile = /mobile|android|webos|iphone|ipad|ipod|blackberry|iemobile|opera mini/i.test(ua);
                visitorDevices.set(vid, isMobile ? 'mobile' : 'desktop');
            }
            // Source Tracking
            if (sourceClass && ["direct", "search", "social", "other"].includes(sourceClass) && !visitorSources.has(vid)) {
                visitorSources.set(vid, sourceClass);
            } else if (referrer !== undefined && !visitorSources.has(vid)) {
                const ref = referrer.toLowerCase();
                if (!ref || ref === 'direct') visitorSources.set(vid, 'direct');
                else if (ref.includes('google') || ref.includes('bing') || ref.includes('yahoo')) visitorSources.set(vid, 'search');
                else if (ref.includes('facebook') || ref.includes('twitter') || ref.includes('instagram') || ref.includes('linkedin') || ref.includes('t.co')) visitorSources.set(vid, 'social');
                else visitorSources.set(vid, 'other');
            }
        });

        visitorDevices.forEach(device => {
            visitorsWithDevice++;
            if (device === 'mobile') mobileCount++;
            else desktopCount++;
        });
        visitorSources.forEach(source => {
            visitorsWithReferrer++;
            if (source === 'direct') directCount++;
            else if (source === 'search') searchCount++;
            else if (source === 'social') socialCount++;
            else otherSourceCount++;
        });

        const trafficSources = visitorsWithReferrer > 0 ? [
            { source: 'Direct', visitors: directCount, percentage: Math.round((directCount / visitorsWithReferrer) * 100) },
            { source: 'Search', visitors: searchCount, percentage: Math.round((searchCount / visitorsWithReferrer) * 100) },
            { source: 'Social', visitors: socialCount, percentage: Math.round((socialCount / visitorsWithReferrer) * 100) },
            { source: 'Other', visitors: otherSourceCount, percentage: Math.round((otherSourceCount / visitorsWithReferrer) * 100) }
        ].filter(t => t.visitors > 0) : [];

        const deviceTypes = visitorsWithDevice > 0 ? [
            { device: 'Desktop', users: desktopCount, percentage: Math.round((desktopCount / visitorsWithDevice) * 100) },
            { device: 'Mobile', users: mobileCount, percentage: Math.round((mobileCount / visitorsWithDevice) * 100) },
        ] : [];

        // The existing events have no session boundary or end signal. Do not infer
        // duration or bounce rate from a visitor's entire history.
        const bounceRate = null;
        const avgSessionDuration = null;

        return {
            totalVisitors,
            totalPageViews,
            totalDownloads,
            avgSessionDuration,
            bounceRate,
            topPages,
            trafficSources,
            deviceTypes,
            contentPerformance,
            dailyStats,
            realTimeStats: {
                activeUsers: activeUsersCount, // Real 5-minute activity window
                currentPageViews: allPageViews.filter(event => event.timestamp >= Date.now() - 60 * 60 * 1000).length
            },
            documentCounts: {
                news: totalNewsDocs,
                publications: totalPubDocs
            },
            recentActivity,

            // New deep analytics metrics
            detailedMetrics: {
                news: {
                    views: allNewsViews.length,
                    reads: allNewsReads.length,
                    clicks: allNewsClicks.length,
                    conversionRate: allNewsViews.length > 0 ? Math.round((allNewsReads.length / allNewsViews.length) * 100) : 0,
                },
                opportunities: {
                    views: allOpportunityViews.length,
                    applies: allOpportunityApplies.length,
                    conversionRate: allOpportunityViews.length > 0 ? Math.round((allOpportunityApplies.length / allOpportunityViews.length) * 100) : 0,
                },
                stories: {
                    views: allStoryViews.length,
                },
                donations: {
                    clicks: allDonationClicks.length,
                },
                paralegalFunnel: {
                    stage1Views: allProgramViews.length,
                    stage2Starts: allParalegalStarts.length,
                    stage3Completes: allParalegalCompletes.length,
                    overallConversion: allProgramViews.length > 0 ? Math.round((allParalegalCompletes.length / allProgramViews.length) * 100) : 0,
                },
                saadaAI: {
                    sessions: allSaraSessions.length,
                }
            }
        };
    },
});

function classifyLegalTopic(text: string): string {
    const t = text.toLowerCase();
    if (/(ardhi|land|nyumba|mpaka|kiwanja|hati|pango|kodi ya nyumba|evict)/.test(t)) return "Land & Housing";
    if (/(gbv|ukatili|ubakaji|ndoa|talaka|mtoto|watoto|mirathi|urithi|domestic|custody|maintenance)/.test(t)) return "GBV & Family";
    if (/(polisi|dhamana|mahakama|jinai|kamatwa|arrest|bail|criminal|theft|wizi|shambulio)/.test(t)) return "Criminal & Arrest";
    if (/(kazi|ajira|mshahara|fukuzwa|mwajiri|labour|labor|employment|cma|salary|termination)/.test(t)) return "Employment & Labour";
    if (/(mtandao|faragha|picha|data|cyber|privacy|hack|impersonat|tiktok|instagram|facebook)/.test(t)) return "Digital & Privacy";
    if (/(ulemavu|disability|ukimwi|hiv|aids|afya|matibabu|climate|tabianchi|maji)/.test(t)) return "Health, Disability & Climate";
    if (/(msaidizi|paralegal|kliniki|clinic|msaada wa kisheria|legal aid|kinondoni|ilala|temeke|arusha|mwanza|dodoma)/.test(t)) return "Paralegal & Clinic Lookup";
    return "General / Other";
}

export const getAiChatbotAnalytics = query({
    args: { days: v.optional(v.number()) },
    handler: async (ctx, args) => {
        await requireAnyRole(ctx, ["admin"]);

        const daysAgo = Math.min(Math.max(args.days || 30, 1), 365);
        const cutoff = Date.now() - daysAgo * 24 * 60 * 60 * 1000;

        const [
            socialConversations,
            allSocialMessages,
            allSaraChats,
            allWebsiteTurns,
            allUsageCalls,
        ] = await Promise.all([
            ctx.db.query("social_conversations").collect(),
            ctx.db.query("social_messages").collect(),
            ctx.db.query("sara_chats").withIndex("by_timestamp", (q) => q.gte("timestamp", cutoff)).collect(),
            ctx.db.query("website_ai_turns").collect(),
            ctx.db.query("ai_usage_calls").collect(),
        ]);

        const socialMessages = allSocialMessages.filter((m) => m.sentAt >= cutoff);
        const websiteTurns = allWebsiteTurns.filter((w) => w.createdAt >= cutoff);
        const usageCalls = allUsageCalls.filter((u) => u.createdAt >= cutoff);

        const consentedCount = socialConversations.filter((c) => c.consent).length;
        const consentRate = socialConversations.length > 0
            ? Math.round((consentedCount / socialConversations.length) * 100)
            : 0;

        const appUserMessages = allSaraChats.filter((c) => c.role === "user");
        const appAssistantMessages = allSaraChats.filter((c) => c.role === "assistant");

        const channelLabels: Record<string, string> = {
            whatsapp: "WhatsApp",
            messenger: "Messenger",
            instagram: "Instagram",
        };
        const channelCounts: Record<string, { messages: number; conversations: number; consented: number }> = {
            WhatsApp: { messages: 0, conversations: 0, consented: 0 },
            Messenger: { messages: 0, conversations: 0, consented: 0 },
            Instagram: { messages: 0, conversations: 0, consented: 0 },
            "Haki Yangu App": { messages: appUserMessages.length, conversations: new Set(appUserMessages.map((m) => m.userId)).size, consented: new Set(appUserMessages.map((m) => m.userId)).size },
            "Website AI": { messages: websiteTurns.length, conversations: new Set(websiteTurns.map((w) => w.sessionId)).size, consented: new Set(websiteTurns.map((w) => w.sessionId)).size },
        };

        for (const conv of socialConversations) {
            const label = channelLabels[conv.channel] ?? conv.channel;
            if (!channelCounts[label]) channelCounts[label] = { messages: 0, conversations: 0, consented: 0 };
            channelCounts[label].conversations += 1;
            if (conv.consent) channelCounts[label].consented += 1;
        }
        for (const msg of socialMessages) {
            const label = channelLabels[msg.channel] ?? msg.channel;
            if (!channelCounts[label]) channelCounts[label] = { messages: 0, conversations: 0, consented: 0 };
            channelCounts[label].messages += 1;
        }

        const languageCounts: Record<string, number> = { Swahili: 0, English: 0, Unspecified: 0 };
        for (const msg of socialMessages) {
            if (msg.replyLocale === "sw") languageCounts.Swahili += 1;
            else if (msg.replyLocale === "en") languageCounts.English += 1;
            else languageCounts.Unspecified += 1;
        }

        const dailyMap: Record<string, { date: string; whatsapp: number; messenger: number; instagram: number; app: number; website: number }> = {};
        for (let i = daysAgo - 1; i >= 0; i--) {
            const d = new Date(Date.now() - i * 24 * 60 * 60 * 1000);
            const dateStr = d.toISOString().split("T")[0];
            dailyMap[dateStr] = { date: dateStr, whatsapp: 0, messenger: 0, instagram: 0, app: 0, website: 0 };
        }
        for (const msg of socialMessages) {
            const dateStr = new Date(msg.sentAt).toISOString().split("T")[0];
            if (dailyMap[dateStr]) {
                if (msg.channel === "whatsapp") dailyMap[dateStr].whatsapp += 1;
                else if (msg.channel === "messenger") dailyMap[dateStr].messenger += 1;
                else if (msg.channel === "instagram") dailyMap[dateStr].instagram += 1;
            }
        }
        for (const chat of appUserMessages) {
            const dateStr = new Date(chat.timestamp).toISOString().split("T")[0];
            if (dailyMap[dateStr]) dailyMap[dateStr].app += 1;
        }
        for (const turn of websiteTurns) {
            const dateStr = new Date(turn.createdAt).toISOString().split("T")[0];
            if (dailyMap[dateStr]) dailyMap[dateStr].website += 1;
        }

        const topicCounts: Record<string, number> = {};
        for (const msg of socialMessages) {
            const topic = classifyLegalTopic(msg.transcribedText || msg.text || "");
            topicCounts[topic] = (topicCounts[topic] || 0) + 1;
        }
        for (const chat of appUserMessages) {
            const topic = classifyLegalTopic(chat.content || "");
            topicCounts[topic] = (topicCounts[topic] || 0) + 1;
        }

        const totalCostMicroUsd = usageCalls.reduce((sum, u) => sum + (u.costMicroUsd ?? 0), 0);

        return {
            summary: {
                totalSocialConversations: socialConversations.length,
                consentedConversations: consentedCount,
                consentRate,
                totalSocialMessages: socialMessages.length,
                totalAppMessages: appUserMessages.length,
                totalWebsiteTurns: websiteTurns.length,
                humanHandoffs: socialMessages.filter((m) => Boolean(m.escalationReason) || m.status === "human_handoff").length,
                voiceNotes: socialMessages.filter((m) => m.inputType === "audio").length,
                estimatedCostUsd: Number((totalCostMicroUsd / 1_000_000).toFixed(4)),
            },
            channelBreakdown: Object.entries(channelCounts).map(([channel, stats]) => ({
                channel,
                ...stats,
            })),
            languageBreakdown: Object.entries(languageCounts)
                .filter(([, count]) => count > 0)
                .map(([language, count]) => ({ language, count })),
            dailyTrend: Object.values(dailyMap),
            topicBreakdown: Object.entries(topicCounts)
                .sort((a, b) => b[1] - a[1])
                .map(([topic, count]) => ({ topic, count })),
            aiPerformance: {
                ragBackedReplies: socialMessages.filter((m) => (m.aiLegalEvidenceIds?.length ?? 0) > 0 || (m.aiReferences?.length ?? 0) > 0).length,
                toolAssistedReplies: socialMessages.filter((m) => (m.aiTools?.length ?? 0) > 0).length,
                positiveFeedback: appAssistantMessages.filter((m) => m.feedback === "positive").length,
                negativeFeedback: appAssistantMessages.filter((m) => m.feedback === "negative").length,
            },
        };
    },
});
