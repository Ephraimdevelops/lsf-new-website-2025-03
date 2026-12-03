import { useLayoutEffect, useRef, useState } from "react";
import { useMutation, useQuery } from "convex/react";
import { Link } from "react-router-dom";
import { api } from "../../convex/_generated/api";
import type { Id } from "../../convex/_generated/dataModel";
import Layout from "@/components/layout/Layout";
import { Button } from "@/components/ui/button";
import BrandLoading from "@/components/shared/BrandLoading";
import ParalegalIllustration from "@/components/paralegal/ParalegalIllustration";
import { useLanguage } from "@/providers/LanguageProvider";
import { usePlainError } from "@/i18n/usePlainError";
import { routineRoutingEnabled } from "@/lib/routingFeature";

export default function HelpExceptions() {
  const { locale } = useLanguage(),
    access = useQuery(api.users.currentAccess),
    sw = locale === "sw";
  if (!routineRoutingEnabled)
    return (
      <Layout>
        <main className="work-page">
          <p>
            {sw
              ? "Eneo hili litasimamiwa wakati wa kuzindua huduma mpya."
              : "This workspace will become available with the new assistance flow."}
          </p>
        </main>
      </Layout>
    );
  if (!access)
    return (
      <Layout>
        <BrandLoading compact />
      </Layout>
    );
  return (
    <ExceptionWorkspace
      key={access.user._id}
      userId={access.user._id}
      roles={access.roles}
    />
  );
}
function ExceptionWorkspace({
  userId,
  roles,
}: {
  userId: Id<"users">;
  roles: readonly string[];
}) {
  const { locale } = useLanguage(),
    sw = locale === "sw",
    t = (a: string, b: string) => (sw ? a : b),
    readError = usePlainError();
  const canSupport = roles.some((r) =>
      ["admin", "staff", "supervisor"].includes(r),
    ),
    canSafeguard = roles.some((r) =>
      ["admin", "supervisor", "safeguarding_officer"].includes(r),
    );
  const canManage = roles.some((role) =>
    ["admin", "supervisor"].includes(role),
  );
  const alive = useRef(true),
    actionLock = useRef(false);
  useLayoutEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  const [managementId, setManagementId] =
      useState<Id<"help_exceptions"> | null>(null),
    [assigneeId, setAssigneeId] = useState(""),
    [assignmentReason, setAssignmentReason] = useState<
      "workload" | "coverage" | "absence" | "specialist" | "conflict"
    >("workload");
  const [scope, setScope] = useState<"support" | "safeguarding">(
    canSupport ? "support" : "safeguarding",
  );
  const [status, setStatus] = useState<"open" | "in_progress" | "resolved">(
      "open",
    ),
    [cursor, setCursor] = useState<string | null>(null),
    [previous, setPrevious] = useState<(string | null)[]>([]);
  const [dueOnly,setDueOnly]=useState(false),[refresh,setRefresh]=useState(0);
  const allowed = scope === "support" ? canSupport : canSafeguard;
  const page = useQuery(
    api.helpExceptions.queue,
    allowed
      ? { scope, status, dueOnly, refresh, paginationOpts: { numItems: 12, cursor } }
      : "skip",
  );
  const [selected, setSelected] = useState<Id<"help_exceptions"> | null>(null),
    [reply, setReply] = useState(""),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [notice, setNotice] = useState("");
  const detail = useQuery(
    api.helpExceptions.detail,
    selected ? { id: selected } : "skip",
  );
  const claim = useMutation(api.helpExceptions.claim),
    respond = useMutation(api.helpExceptions.respond),
    release = useMutation(api.helpExceptions.release),
    reassign = useMutation(api.helpExceptions.reassign),
    setFollowUp = useMutation(api.helpExceptions.setFollowUp);
  const assignees = useQuery(
    api.helpExceptions.assignees,
    canManage && managementId ? { scope } : "skip",
  );
  const management = page?.page.find((item) => item.id === managementId);
  async function followUp(delayHours:1|4|24|72|null){
    if(!alive.current||actionLock.current||!detail||detail.withdrawn||detail.exception.status!=="in_progress")return;
    actionLock.current=true;setBusy(true);setError("");
    try{await setFollowUp({id:detail.exception._id,expectedUpdatedAt:detail.exception.updatedAt,delayHours});if(alive.current)setNotice(t("Ufuatiliaji wa kazi umehifadhiwa.","Work follow-up saved."));}
    catch(caught){if(alive.current)setError(readError(caught,"Could not save follow-up. Open the latest task before retrying."));}
    finally{actionLock.current=false;if(alive.current)setBusy(false);}
  }
  async function assign() {
    if (
      !alive.current ||
      actionLock.current ||
      !canManage ||
      !management ||
      !assigneeId
    )
      return;
    actionLock.current = true;
    setBusy(true);
    setError("");
    setSelected(null);
    try {
      await reassign({
        id: management.id,
        expectedUpdatedAt: management.updatedAt,
        assigneeId: assigneeId as Id<"users">,
        reason: assignmentReason,
      });
      if (alive.current) {
        setManagementId(null);
        setAssigneeId("");
        setNotice(
          t(
            "Kazi imekabidhiwa. Mhudumu mpya ataifungua kwa ruhusa zake.",
            "Work reassigned. The new colleague can open it through their own access.",
          ),
        );
      }
    } catch (caught) {
      if (alive.current)
        setError(
          readError(
            caught,
            "Could not confirm reassignment. Check the current task before retrying.",
          ),
        );
    } finally {
      actionLock.current = false;
      if (alive.current) setBusy(false);
    }
  }
  async function releaseWork() {
    if (
      !alive.current ||
      actionLock.current ||
      !detail ||
      detail.exception.status !== "in_progress"
    )
      return;
    const row = detail.exception;
    actionLock.current = true;
    setBusy(true);
    setError("");
    setSelected(null);
    try {
      await release({ id: row._id, expectedUpdatedAt: row.updatedAt });
      if (alive.current)
        setNotice(
          t(
            "Kazi imerudishwa kwenye foleni kwa mhudumu mwingine.",
            "Work returned to the queue for another colleague.",
          ),
        );
    } catch (caught) {
      if (alive.current)
        setError(
          readError(
            caught,
            "Could not confirm release. Check the current task before retrying.",
          ),
        );
    } finally {
      actionLock.current = false;
      if (alive.current) setBusy(false);
    }
  }
  function reset() {
    setManagementId(null);
    setAssigneeId("");
    setCursor(null);
    setPrevious([]);
    setSelected(null);
    setReply("");
    setError("");
    setNotice("");
  }
  async function open(id: Id<"help_exceptions">) {
    if (!alive.current || actionLock.current) return;
    actionLock.current = true;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await claim({ id });
      if (!alive.current) return;
      setManagementId(null);
      setSelected(id);
      setReply("");
    } catch (caught) {
      if (alive.current)
        setError(readError(caught, "Could not open this support request."));
    } finally {
      actionLock.current = false;
      if (alive.current) setBusy(false);
    }
  }
  async function answer() {
    if (!detail || !alive.current || actionLock.current) return;
    actionLock.current = true;
    setBusy(true);
    setError("");
    try {
      await respond({
        id: detail.exception._id,
        expectedUpdatedAt: detail.exception.updatedAt,
        reply,
      });
      if (!alive.current) return;
      setSelected(null);
      setReply("");
      setNotice(
        t(
          "Jibu lako linapatikana kwa aliyeomba msaada kwenye ombi lake.",
          "Your reply is available to the person in their request.",
        ),
      );
    } catch (caught) {
      if (alive.current)
        setError(
          readError(
            caught,
            "Could not confirm the reply. Check the request before retrying.",
          ),
        );
    } finally {
      actionLock.current = false;
      if (alive.current) setBusy(false);
    }
  }
  const reason = (value: string) =>
    ({
      no_match: t("Hakuna msaidizi anayefaa", "No suitable provider"),
      human_requested: t(
        "Ameomba kuzungumza na mtu",
        "Person requested human support",
      ),
      specialist_support: t(
        "Msaada wa mtaalamu unahitajika",
        "Specialist support needed",
      ),
      review_needed: t(
        "Njia nyingine ya msaada inahitajika",
        "Another support route is needed",
      ),
    })[value] ?? t("Msaada unahitajika", "Support needed");
  return (
    <Layout hideAssistant>
      <main className="work-page mx-auto max-w-6xl space-y-5 px-4 py-6">
        <Link
          to="/dashboard/staff"
          className="inline-flex min-h-11 items-center text-sm font-semibold text-primary underline"
        >
          {t("Rudi kwenye kazi", "Back to work")}
        </Link>
        <header className="flex items-center gap-4">
          <div className="flex-1">
            <h1 className="text-2xl font-semibold">
              {t("Maombi yanayohitaji mhudumu", "Requests needing a person")}
            </h1>
            <p className="mt-2 text-sm leading-6 text-neutral-600">
              {t(
                "Chukua ombi kabla ya kufungua taarifa zake za faragha.",
                "Take responsibility for a request before opening its private details.",
              )}
            </p>
          </div>
          <ParalegalIllustration pose="contact" size={72} />
        </header>
        <div className="flex flex-wrap gap-3">
          <label className="text-sm font-semibold">
            {t("Eneo la kazi", "Work area")}
            <select
              value={scope}
              disabled={busy}
              onChange={(e) => {
                reset();
                setScope(e.target.value as typeof scope);
              }}
              className="ml-2 min-h-11 rounded-xl border bg-white px-3"
            >
              {canSupport && (
                <option value="support">
                  {t("Msaada wa kawaida", "General support")}
                </option>
              )}
              {canSafeguard && (
                <option value="safeguarding">
                  {t(
                    "Ulinzi na usalama — ruhusa maalumu",
                    "Safeguarding — restricted",
                  )}
                </option>
              )}
            </select>
          </label>
          <label className="text-sm font-semibold">
            {t("Hali", "Status")}
            <select
              value={status}
              disabled={busy}
              onChange={(e) => {
                reset();
                setStatus(e.target.value as typeof status);
                setDueOnly(false);
              }}
              className="ml-2 min-h-11 rounded-xl border bg-white px-3"
            >
              <option value="open">{t("Mapya", "New")}</option>
              <option value="in_progress">
                {t("Yanashughulikiwa", "In progress")}
              </option>
              <option value="resolved">{t("Yamejibiwa", "Answered")}</option>
            </select>
          </label>
        </div>
        <div className="flex flex-wrap items-center gap-4 text-sm">
          <label className="flex min-h-11 items-center gap-2"><input type="checkbox" checked={dueOnly} disabled={busy||status==="resolved"} onChange={event=>{reset();setDueOnly(event.target.checked);}}/>{t("Ufuatiliaji umefika","Follow-up due")}</label>
          <Button variant="outline" disabled={busy} onClick={()=>{setCursor(null);setPrevious([]);setRefresh(value=>value+1);}}>{t("Onyesha ya sasa","Refresh")}</Button>
          {page?.checkedAt&&<span className="text-neutral-600">{t("Imekaguliwa","Checked")} {new Date(page.checkedAt).toLocaleTimeString(sw?"sw-TZ":"en-TZ",{timeZone:"Africa/Dar_es_Salaam",hour:"2-digit",minute:"2-digit"})}</span>}
        </div>
        {(error || notice) && (
          <p
            role={error ? "alert" : "status"}
            className={`rounded-xl border bg-white p-4 text-sm ${error ? "text-red-700" : "text-[#176A67]"}`}
          >
            {error || notice}
          </p>
        )}
        {!allowed ? (
          <p>
            {t(
              "Huna ruhusa ya eneo hili.",
              "You do not have access to this work area.",
            )}
          </p>
        ) : (
          <div className="grid items-start gap-5 md:grid-cols-[minmax(240px,.9fr)_minmax(0,1.3fr)]">
            <section
              className="space-y-3"
              aria-label={t("Maombi ya kusaidia", "Support requests")}
            >
              {page === undefined ? (
                <BrandLoading compact />
              ) : !page.page.length ? (
                <p className="rounded-xl border bg-white p-5 text-sm">
                  {t(
                    "Hakuna ombi katika kundi hili.",
                    "No requests in this group.",
                  )}
                </p>
              ) : (
                page.page.map((item) => (
                  <article
                    key={item.id}
                    className="space-y-3 rounded-xl border bg-white p-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h2 className="break-all text-sm font-semibold">
                        {item.reference ?? t("Ombi", "Request")}
                      </h2>
                      <span className="rounded-full bg-[#EEF5F3] px-2 py-1 text-xs text-[#176A67]">
                        {reason(item.reason)}
                      </span>
                    </div>
                    <p className="text-xs text-neutral-500">
                      {new Date(item.createdAt).toLocaleString(
                        sw ? "sw-TZ" : "en-TZ",
                        { timeZone: "Africa/Dar_es_Salaam" },
                      )}
                    </p>
                    {item.followUpAt&&<p className={`text-sm ${item.followUpDue?"font-semibold text-amber-800":"text-neutral-600"}`}>{item.followUpDue?t("Ufuatiliaji umefika","Follow-up due"):t("Ufuatiliaji","Follow-up")}: {new Date(item.followUpAt).toLocaleString(sw?"sw-TZ":"en-TZ",{timeZone:"Africa/Dar_es_Salaam"})}</p>}
                    {canManage &&
                    ["open", "in_progress"].includes(item.status) ? (
                      <Button
                        variant="ghost"
                        disabled={busy}
                        onClick={() => {
                          setManagementId(item.id);
                          setAssigneeId("");
                          setSelected(null);
                        }}
                      >
                        {t("Kabidhi kazi", "Assign work")}
                      </Button>
                    ) : null}
                    {!item.assignedTo || item.assignedTo === userId ? (
                      <Button
                        variant={selected === item.id ? "default" : "outline"}
                        disabled={busy}
                        onClick={() =>
                          item.status === "resolved"
                            ? (setSelected(item.id), setReply(""))
                            : void open(item.id)
                        }
                      >
                        {item.status === "resolved"
                          ? t("Soma jibu", "Read reply")
                          : item.assignedTo
                            ? t("Endelea na ombi", "Continue request")
                            : t("Chukua na ufungue", "Take and open")}
                      </Button>
                    ) : (
                      <p className="text-sm text-neutral-600">
                        {t(
                          "Mhudumu mwingine anashughulikia ombi hili.",
                          "Another staff member is handling this request.",
                        )}
                      </p>
                    )}
                  </article>
                ))
              )}
              {page && (
                <nav
                  className="flex gap-3"
                  aria-label={t("Kurasa za maombi", "Request pages")}
                >
                  <Button
                    variant="outline"
                    disabled={!previous.length || busy}
                    onClick={() => {
                      setCursor(previous[previous.length - 1]);
                      setPrevious((v) => v.slice(0, -1));
                    }}
                  >
                    {t("Nyuma", "Previous")}
                  </Button>
                  <Button
                    variant="outline"
                    disabled={page.isDone || busy}
                    onClick={() => {
                      setPrevious((v) => [...v, cursor]);
                      setCursor(page.continueCursor);
                    }}
                  >
                    {t("Mbele", "Next")}
                  </Button>
                </nav>
              )}
            </section>
            <section
              className="min-w-0 rounded-2xl border bg-white p-5 sm:p-6"
              aria-label={t("Maelezo ya ombi", "Request details")}
            >
              {management ? (
                <div className="mb-5 space-y-4 rounded-xl border bg-[#F1F7F5] p-4">
                  <h2 className="text-base font-semibold">
                    {t(
                      "Kabidhi kazi bila kufungua maelezo binafsi",
                      "Assign work without opening private details",
                    )}
                  </h2>
                  <p className="text-sm">{management.reference}</p>
                  <label className="block text-sm">
                    {t("Mhudumu mwenye ruhusa", "Authorised colleague")}
                    <select
                      disabled={busy}
                      className="mt-2 min-h-11 w-full rounded-lg border p-3"
                      value={assigneeId}
                      onChange={(event) => setAssigneeId(event.target.value)}
                    >
                      <option value="">
                        {t("Chagua mhudumu", "Choose a colleague")}
                      </option>
                      {assignees?.candidates.map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  {assignees?.truncated ? (
                    <p className="text-xs">
                      {t(
                        "Orodha imefupishwa. Wasiliana na msimamizi ikiwa mhudumu hayupo.",
                        "The list is limited. Contact an administrator if a colleague is missing.",
                      )}
                    </p>
                  ) : null}
                  <label className="block text-sm">
                    {t("Sababu", "Reason")}
                    <select
                      disabled={busy}
                      className="mt-2 min-h-11 w-full rounded-lg border p-3"
                      value={assignmentReason}
                      onChange={(event) =>
                        setAssignmentReason(
                          event.target.value as typeof assignmentReason,
                        )
                      }
                    >
                      {[
                        ["workload", "Mgawanyo wa kazi", "Workload"],
                        ["coverage", "Eneo la huduma", "Service coverage"],
                        ["absence", "Mhudumu hayupo", "Staff absence"],
                        [
                          "specialist",
                          "Utaalamu unaohitajika",
                          "Specialist capability",
                        ],
                        [
                          "conflict",
                          "Mgongano wa maslahi",
                          "Conflict of interest",
                        ],
                      ].map(([value, sw, en]) => (
                        <option key={value} value={value}>
                          {t(sw, en)}
                        </option>
                      ))}
                    </select>
                  </label>
                  <div className="flex flex-wrap gap-3">
                    <Button
                      disabled={busy || !assigneeId}
                      onClick={() => void assign()}
                    >
                      {t("Thibitisha kukabidhi", "Confirm assignment")}
                    </Button>
                    <Button
                      variant="outline"
                      disabled={busy}
                      onClick={() => setManagementId(null)}
                    >
                      {t("Ghairi", "Cancel")}
                    </Button>
                  </div>
                </div>
              ) : null}
              {!selected ? (
                <p className="text-sm leading-6 text-neutral-600">
                  {t(
                    "Chagua ombi la kushughulikia. Maelezo ya watu hayaonyeshwi kwenye orodha.",
                    "Choose a request to handle. People’s stories stay out of the list.",
                  )}
                </p>
              ) : detail === undefined ? (
                <BrandLoading compact />
              ) : !detail.request ? (
                <p role="status" className="text-sm leading-6">
                  {t(
                    "Ombi limeondolewa au taarifa hazipatikani kwa kazi hii. Usitume jibu jipya.",
                    "The request was withdrawn or its details are unavailable for this task. Do not send a new reply.",
                  )}
                </p>
              ) : (
                <>
                  {detail.exception.status === "in_progress" ? (
                    <Button
                      variant="outline"
                      disabled={busy}
                      onClick={() => {
                        if (
                          window.confirm(
                            t(
                              "Rudisha kazi kwenye foleni ili mhudumu mwingine aichukue? Hii haifungi ombi la msaada.",
                              "Return this task to the queue for another colleague? This does not close the assistance request.",
                            ),
                          )
                        )
                          void releaseWork();
                      }}
                    >
                      {t("Rudisha kazi kwenye foleni", "Return work to queue")}
                    </Button>
                  ) : null}
                  <div className="flex items-start justify-between gap-3">
                    <h2 className="text-lg font-semibold">
                      {detail.request.reference}
                    </h2>
                    <Button
                      variant="ghost"
                      disabled={busy}
                      onClick={() => {
                        setSelected(null);
                        setReply("");
                      }}
                    >
                      {t("Funga", "Close")}
                    </Button>
                  </div>
                  <p className="mt-3 text-sm text-neutral-600">
                    {[detail.request.district, detail.request.region]
                      .filter(Boolean)
                      .join(", ")}{" "}
                    ·{" "}
                    {detail.request.preferredLanguage === "sw"
                      ? "Kiswahili"
                      : detail.request.preferredLanguage === "en"
                        ? "English"
                        : t("Lugha nyingine / zote", "Other / both languages")}
                  </p>
                  <p className="mt-3 rounded-xl bg-[#EEF5F3] p-3 text-sm leading-6">
                    <strong>{t("Mawasiliano salama", "Safe contact")}: </strong>
                    {detail.request.safeContactMethod === "none"
                      ? t(
                          "Usiwasiliane nje ya programu",
                          "No contact outside the app",
                        )
                      : detail.request.safeContactMethod === "in_app"
                        ? t("Ujumbe ndani ya programu", "In-app messages")
                        : detail.request.safeContactMethod === "phone"
                          ? t("Simu", "Phone")
                          : detail.request.safeContactMethod === "sms"
                            ? "SMS"
                            : detail.request.safeContactMethod === "email"
                              ? t("Barua pepe", "Email")
                              : t(
                                  "Thibitisha njia salama",
                                  "Confirm a safe method",
                                )}
                    {detail.request.safeContactValue
                      ? ` · ${detail.request.safeContactValue}`
                      : ""}
                  </p>
                  <p className="mt-4 max-h-[45vh] overflow-y-auto whitespace-pre-wrap break-words rounded-xl bg-[#FAF5F3] p-4 text-sm leading-7">
                    {detail.request.description}
                  </p>
                  {detail.exception.reply ? (
                    <div className="mt-5">
                      <h3 className="text-sm font-semibold">
                        {t("Jibu lililotumwa", "Reply sent")}
                      </h3>
                      <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-7">
                        {detail.exception.reply}
                      </p>
                    </div>
                  ) : (
                    <div className="mt-5 space-y-3">
                      <div className="space-y-2 rounded-xl bg-[#F1F7F5] p-3 text-sm">
                        <p>{t("Weka muda wa kufuatilia kazi hii. Huu si muda wa ahadi kwa mwombaji.", "Mark when to follow up on this work. This is not a promised reply time.")}</p>
                        <div className="flex flex-wrap gap-2">
                          {([1, 4, 24, 72] as const).map(hours => (
                            <Button key={hours} type="button" variant="outline" disabled={busy} onClick={() => void followUp(hours)}>
                              {t(`Baada ya saa ${hours}`, hours === 1 ? "In 1 hour" : `In ${hours} hours`)}
                            </Button>
                          ))}
                          {detail.exception.followUpAt && (
                            <Button type="button" variant="ghost" disabled={busy} onClick={() => void followUp(null)}>
                              {t("Ondoa muda", "Clear follow-up")}
                            </Button>
                          )}
                        </div>
                      </div>
                      <label className="block text-sm font-semibold">
                        {t("Jibu kwa aliyeomba msaada", "Reply to the person")}
                        <textarea
                          disabled={busy}
                          value={reply}
                          onChange={(e) => setReply(e.target.value)}
                          maxLength={3000}
                          className="mt-2 min-h-36 w-full rounded-xl border p-3 text-base font-normal leading-7"
                        />
                      </label>
                      <p className="text-xs leading-5 text-neutral-600">
                        {t(
                          "Jibu litaonekana ndani ya programu. Kwa simu au barua pepe, tumia mawasiliano salama yaliyoonyeshwa. Kutuma jibu hakumaanishi tatizo limetatuliwa.",
                          "Your reply appears in the app. For a call or email, use the safe contact details shown. Sending a reply does not mark the matter resolved.",
                        )}
                      </p>
                      <Button
                        disabled={busy || reply.trim().length < 10}
                        onClick={() => void answer()}
                      >
                        {t("Tuma jibu", "Send reply")}
                      </Button>
                    </div>
                  )}
                </>
              )}
            </section>
          </div>
        )}
      </main>
    </Layout>
  );
}
