import type { ActionCtx } from "../_generated/server";
import type { Id } from "../_generated/dataModel";
import type { FunctionReturnType } from "convex/server";
import { internal } from "../_generated/api";
export type LegalPassage = FunctionReturnType<typeof internal.sara.getChunks>[number];
const MAX_DISTINCT_SEMANTIC_SEARCHES = 3;
/** One request only: reuse vector candidate IDs, never approval decisions or text. */
export function makeLegalKnowledge(ctx: ActionCtx, options: {
  excluded: ReadonlySet<string>;
  embed: (query: string, remainingMs: number) => Promise<number[]>;
}) {
  const candidates = new Map<string, Promise<Id<"embeddings">[]>>();
  let semanticRequests = 0;
  return {
    clear() { candidates.clear(); },
    async search(raw: string, remainingMs = 15000): Promise<LegalPassage[]> {
      if (typeof raw !== "string" || !raw.trim() || remainingMs <= 0) return [];
      const search = raw.trim().replace(/\s+/g," ").slice(-600), key = search.toLocaleLowerCase();
      const employment = /\b(?:ajira|mwajiri|mshahara|sijalipwa|employment|employer|wages|salary|dismissal)\b/i.test(search);
      const lexicalQuery = employment && /\b(?:mkataba|contract|huandikwa|particulars)\b/i.test(search) ? "written employment contract particulars" : search.slice(-200);
      const zanzibar=/\bzanzibar\b/i.test(search),mainland=/\b(?:mainland|tanzania bara)\b/i.test(search);
      const relevant = (row: Pick<LegalPassage,"documentId"|"sourceTitle"|"jurisdiction">) => !options.excluded.has("law:"+row.documentId)
        && (!employment||/employment|labour|ajira/i.test(row.sourceTitle))
        && (zanzibar===mainland||row.jurisdiction==="national"||row.jurisdiction==="other"||row.jurisdiction===(zanzibar?"zanzibar":"tanzania_mainland"));
      // Run semantic vectorSearch whenever available so Swahili queries still
      // retrieve English Acts even when lexical Swahili hits exist (e.g. Katiba ya Zanzibar).
      let cached = candidates.get(key);
      if (!cached && semanticRequests < MAX_DISTINCT_SEMANTIC_SEARCHES) {
        semanticRequests++;
        cached = (async () => {
          try {
            const vector = await options.embed(search,Math.min(15000,remainingMs));
            const matches = await ctx.vectorSearch("embeddings","by_embedding",{vector,limit:64});
            return matches.filter(row=>row._score>=0.42).map(row=>row._id);
          } catch { return []; } // Failed/denied embeddings are not retried in this request.
        })();
        candidates.set(key,cached);
      }
      const semantic = cached ? await cached : [];
      const lexical = semantic.length < 4 ? await ctx.runQuery(internal.sara.searchApprovedPassages,{search:lexicalQuery}) : [];
      const usableLexical = lexical.filter(relevant);
      const ids = [...new Set([...semantic,...usableLexical.map(row=>row._id)])].slice(0,72);
      if (!ids.length) return [];
      const approved = new Set(await ctx.runQuery(internal.sara.getApprovedChunkIds,{ids}));
      const chunks = await ctx.runQuery(internal.sara.getChunks,{ids:ids.filter(id=>approved.has(id))});
      return chunks.filter(relevant)
        .slice(0,4).map(row=>({...row,text:row.text.slice(0,2500)}));
    },
  };
}
