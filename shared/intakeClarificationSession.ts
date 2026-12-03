import { parseHelpContext, type ConfirmedHelpContext } from "./confirmedHelpContext";
import { clarificationPayload, INTAKE_CLARIFICATION_POLICY, type ClarificationResult, type SuggestedIssue } from "./intakeClarification";
export type ClarificationCall = { inquiryId: string; context: ConfirmedHelpContext; locale: "sw" | "en"; consent: boolean; round: number };
export type ClarificationView = { ready: boolean; permission: boolean; busy: boolean; rounds: number; result: ClarificationResult | null; failed: boolean };
export function emptyClarificationView(): ClarificationView { return {ready:false,permission:false,busy:false,rounds:0,result:null,failed:false}; }
/** One mounted owner/inquiry only. Nothing is written to persistent storage. */
export class IntakeClarificationSession {
  private view = emptyClarificationView();
  private context: ConfirmedHelpContext | null = null;
  private locale: "sw" | "en" = "sw";
  private identity = "";
  private cacheKey = "";
  private generation = 0;
  private disposed = false;
  private cache = new Map<string, ClarificationResult>();
  constructor(private execute: (args: ClarificationCall) => Promise<ClarificationResult>, private changed: (view: ClarificationView) => void, private inquiryId: string) {}
  private emit() { if (!this.disposed) this.changed({...this.view}); }
  update(input: ConfirmedHelpContext, locale: "sw" | "en") {
    if (this.disposed) return;
    let canonical: ConfirmedHelpContext;
    try { canonical = parseHelpContext(input); }
    catch {
      this.generation++; this.identity = ""; this.context = null; this.cacheKey = "";
      this.view = {...this.view,ready:false,permission:false,busy:false,result:null,failed:false}; this.emit(); return;
    }
    const identity = JSON.stringify([locale,canonical]);
    if (identity === this.identity) return;
    this.identity = identity; this.generation++; this.locale = locale;
    this.context = null; this.cacheKey = "";
    this.view = {...this.view,ready:false,permission:false,busy:false,result:null,failed:false};
    try {
      const payload = clarificationPayload(canonical, locale);
      const {revision:_revision,...semanticInput} = payload;
      this.cacheKey = JSON.stringify(semanticInput);
      // The server needs no separate contact value, search hint or selected ID.
      this.context = {...canonical,facts:canonical.facts.filter(f => f.field === "description" || payload.known.some(k => k.field === f.field))};
      delete this.context.reviewedRevision;
      const cached = this.cache.get(this.cacheKey);
      this.view = {...this.view,ready:true,result:cached ? {...cached,revision:canonical.revision} : null};
    } catch { /* An empty/very short story still uses the normal manual form. */ }
    this.emit();
  }
  permission(value: boolean) { if (!this.disposed && !this.view.busy) { this.view = {...this.view,permission:value}; this.emit(); } }
  async run() {
    if (this.disposed || !this.context || !this.view.ready || !this.view.permission || this.view.busy || this.view.result || this.view.rounds >= INTAKE_CLARIFICATION_POLICY.maxRounds) return;
    const generation = this.generation, cacheKey = this.cacheKey, revision = this.context.revision;
    const args = {inquiryId:this.inquiryId,context:this.context,locale:this.locale,consent:true,round:this.view.rounds};
    this.view = {...this.view,busy:true,failed:false,rounds:this.view.rounds+1}; this.emit();
    try {
      const result = await this.execute(args);
      if (this.disposed || generation !== this.generation) return;
      if (result.revision !== revision || !["manual","suggestion"].includes(result.status)) throw Error("Stale interpretation");
      this.cache.set(cacheKey, result);
      this.view = {...this.view,result,permission:false};
    } catch { if (!this.disposed && generation === this.generation) this.view = {...this.view,failed:true,permission:false}; }
    finally { if (!this.disposed && generation === this.generation) { this.view = {...this.view,busy:false}; this.emit(); } }
  }
  takeIssue(): SuggestedIssue | null {
    if (this.disposed || this.view.busy || !this.context || this.view.result?.revision !== this.context.revision || this.view.result.status !== "suggestion") return null;
    const issue = this.view.result.issueCategory;
    this.view = {...this.view,result:{...this.view.result,issueCategory:null}}; this.emit();
    return issue;
  }
  dispose() { this.disposed = true; this.generation++; this.cache.clear(); this.context = null; this.identity = ""; this.cacheKey = ""; this.view = emptyClarificationView(); }
}
