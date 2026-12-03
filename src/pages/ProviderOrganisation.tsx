import { useLanguage } from "@/providers/LanguageProvider";
import BrandLoading from '@/components/shared/BrandLoading';
import { useStatusLabel } from "@/i18n/useStatusLabel";
import { usePlainError } from "@/i18n/usePlainError";
import { useCopy } from "@/i18n/useCopy";
import SearchFilterBar from '@/components/shared/SearchFilterBar';
import ParalegalIllustration from '@/components/paralegal/ParalegalIllustration';
import { useEffect, useState } from 'react';
import { useMutation, useQuery } from 'convex/react';
import { Link } from 'react-router-dom';
import { api } from '../../convex/_generated/api';
import type { Id } from '../../convex/_generated/dataModel';
import Layout from '@/components/layout/Layout';
import { WorkHeader, WorkPanel } from '@/components/dashboard/WorkArea';
import { Button } from '@/components/ui/button';
import { Building2, ShieldCheck, Users, MapPin } from 'lucide-react';
import ProviderRoutingSetup from '@/components/provider/ProviderRoutingSetup';
import { ProviderInviteManager } from '@/components/auth/ProviderInvitations';

type IntakeState = 'open' | 'limited' | 'closed' | 'emergency_only';
type OrgTab = 'services' | 'team' | 'trust';
export default function ProviderOrganisation() {
  const { locale } = useLanguage();
  const statusLabel = useStatusLabel();
  const c = useCopy();
  const memberships = useQuery(api.justiceServices.myOrganizations, {});
  const [selectedId, setSelectedId] = useState<Id<'justice_service_organizations'> | null>(null);
  const selected = memberships?.find((item) => item._id === selectedId) ?? memberships?.[0];
  const record = useQuery(api.justiceServices.myOrganization, memberships !== undefined ? { organizationId: selected?._id } : 'skip');
  const canManage = selected?.roles.includes('provider_staff') ?? false;
  const members = useQuery(api.justiceServices.myOrganizationMembers, canManage && selected ? { organizationId: selected._id } : 'skip');
  const [notice, setNotice] = useState('');
  const [search, setSearch] = useState('');
  const [tab, setTab] = useState<OrgTab>('services');
  return <Layout><main className="work-page">
    <Link className="mb-4 inline-flex items-center text-sm font-semibold text-primary underline" to={canManage ? "/dashboard/provider" : "/dashboard/paralegal"}>{c("← Back to service work")}</Link>
    <WorkHeader
      eyebrow={record ? statusLabel(record.organization.organizationType) : c("Organisation")}
      title={record ? record.organization.name : c("Our organisation")}
      description={c("Keep your services ready. Update available places, team access, and directory details.")}
      aside={<ParalegalIllustration pose="location" size={84} />}
    />
    {memberships && memberships.length > 1 && <label className="mb-6 block max-w-md text-sm font-semibold">{c("Choose organisation")}<select className="mt-2 w-full rounded-xl border bg-white p-3" value={selected?._id ?? ''} onChange={(e) => { setSelectedId(e.target.value as Id<'justice_service_organizations'>); setNotice(''); }}>{memberships.map((item) => <option key={item._id} value={item._id}>{item.name}</option>)}</select></label>}
    {memberships === undefined || record === undefined ? <BrandLoading compact text={c("Loading your organisation…")}/> : !record ? <WorkPanel title={c("No approved organisation linked yet")}><p className="text-sm text-[#6e6879]">{c("Your LSF-approved professional affiliation will appear here when it is connected to your account.")}</p></WorkPanel> : <>
      <nav className="work-tabs" aria-label={c("Organisation sections")}>
        {([['services', 'Services & capacity'], ['team', 'Team & access'], ['trust', 'Trust & corrections']] as const).map(([value, label]) => (
          <button key={value} type="button" aria-current={tab === value ? 'page' : undefined} onClick={() => setTab(value)}>{c(label)}</button>
        ))}
      </nav>
      {notice && <p role="status" className="mb-5 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">{notice}</p>}
      {tab === 'services' && <div className="space-y-6">
        <WorkPanel title={c("Our services")} description={c("Update intake availability and available places for each service point.")}>
          <SearchFilterBar value={search} onChange={setSearch} placeholder={c("Find a service or place")} />
          {record.services.length === 0 ? <p className="text-sm text-[#6e6879]">{c("No service points are linked to this organisation yet.")}</p> : <div className="space-y-4">{record.services.filter(service => [service.name,service.region,service.district].join(" ").toLowerCase().includes(search.trim().toLowerCase())).map((service) => <ServiceCard key={service._id} service={service} canManage={canManage} organisationVerified={record.organization.verificationStatus === 'verified'} onNotice={setNotice} />)}</div>}
          {record.services.length > 0 && !record.services.some(service => [service.name,service.region,service.district].join(" ").toLowerCase().includes(search.trim().toLowerCase())) && <p className="mt-3 text-sm">{c("No matching services.")}</p>}
        </WorkPanel>
        <ProviderRoutingSetup />
      </div>}
      {tab === 'team' && <div className="grid gap-6 lg:grid-cols-2">
        {canManage && selected && record.organization.verificationStatus === 'verified' && record.organization.referralAgreementStatus === 'active' && <ProviderInviteManager key={selected._id} organizationId={selected._id} />}
        <WorkPanel title={c("People with access")} description={c("LSF approves new memberships and handles access revocation.")}>
          {!canManage ? <p className="text-sm text-[#6e6879]">{c("Only organisation coordinators can manage team members.")}</p> : members === undefined ? <BrandLoading compact text={c("Loading members…")}/> : members.length === 0 ? <p className="text-sm">{c("No linked professional roles.")}</p> : <ul className="space-y-3">{members.map((member) => <li key={member.id} className="rounded-xl border border-[#e8e5ed] bg-[#faf8fc] p-3"><p className="font-semibold text-[#292735]">{member.name}</p><p className="text-xs capitalize text-[#6e6879]">{statusLabel(member.role)} · {statusLabel(member.status)}</p></li>)}</ul>}
        </WorkPanel>
      </div>}
      {tab === 'trust' && <div className="grid gap-6 lg:grid-cols-[340px_minmax(0,1fr)]">
        <WorkPanel title={c("Trust and safeguarding")}>
          <dl className="space-y-3 text-sm">
            <div className="flex items-center gap-2 text-primary"><ShieldCheck className="h-5 w-5" /><span className="font-semibold">{c("Verification status")}</span></div>
            <div><dt className="text-[#6e6879]">{c("Verification")}</dt><dd className="font-semibold capitalize">{statusLabel(record.organization.verificationStatus)}</dd></div>
            <div><dt className="text-[#6e6879]">{c("Referral agreement")}</dt><dd className="font-semibold capitalize">{statusLabel(record.organization.referralAgreementStatus)}</dd></div>
            <div><dt className="text-[#6e6879]">{c("Safeguarding")}</dt><dd className="font-semibold">{record.organization.safeguardingReady ? c("Ready") : c("Needs LSF review")}</dd></div>
            {record.organization.slaHours && <div><dt className="text-[#6e6879]">{c("Response target")}</dt><dd className="font-semibold">{record.organization.slaHours}{c(" hours")}</dd></div>}
          </dl>
        </WorkPanel>
        <WorkPanel title={c("My correction requests")} description={c("Your latest 50 requests. LSF reviews changes before they appear in public.")}>
          {record.corrections.length ? record.corrections.map(item => <article key={item._id} className="border-t border-[#e8e5ed] py-3 first:border-t-0 first:pt-0"><strong>{record.services.find(service => service._id === item.serviceId)?.name ?? c("Service record")}</strong><p className="mb-1 text-sm">{item.status === "pending" ? c("Waiting for LSF review") : item.status === "applied" ? c("Correction applied") : c("Not approved")} · {new Date(item.submittedAt).toLocaleDateString(locale === "sw" ? "sw-TZ" : "en-TZ", {timeZone:"Africa/Dar_es_Salaam"})}</p><p className="mb-0 whitespace-pre-wrap text-sm text-[#6e6879]">{item.proposedDetails}</p></article>) : <p className="mb-0 text-sm text-[#6e6879]">{c("No correction requests yet.")}</p>}
        </WorkPanel>
      </div>}
    </>}
  </main></Layout>;
}

function ServiceCard({ service, canManage, organisationVerified, onNotice }: { service: { _id: Id<'justice_services'>; name: string; district: string; region: string; verificationStatus: string; active: boolean; currentIntakeState: IntakeState; capacity?: number; servicePointType: string; phone?: string; openingHours?: string }; canManage: boolean; organisationVerified: boolean; onNotice: (notice: string) => void }) {
  const statusLabel = useStatusLabel();
  const readError = usePlainError();
  const c = useCopy();
  const updateIntake = useMutation(api.justiceServices.updateOwnIntake);
  const submitCorrection = useMutation(api.justiceServices.submitServiceCorrection);
  const [expanded, setExpanded] = useState(false);
  const [state, setState] = useState<IntakeState>(service.currentIntakeState);
  const [capacity, setCapacity] = useState(service.capacity === undefined ? '' : String(service.capacity));
  const [showCorrection, setShowCorrection] = useState(false);
  const [reason, setReason] = useState('');
  const [details, setDetails] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => { setState(service.currentIntakeState); setCapacity(service.capacity === undefined ? '' : String(service.capacity)); }, [service.currentIntakeState, service.capacity]);
  const numericCapacity = capacity.trim() ? Number(capacity) : undefined;
  const validCapacity = numericCapacity === undefined || (Number.isInteger(numericCapacity) && numericCapacity >= 0 && numericCapacity <= 100000 && ((numericCapacity ?? service.capacity) !== 0 || state === 'closed'));
  const verified = organisationVerified && service.verificationStatus === 'verified' && service.active;
  async function saveIntake() { setBusy(true); setError(''); try { await updateIntake({ serviceId: service._id, state, capacity: numericCapacity }); onNotice(`${service.name}: ${c("Service availability saved.")}`); } catch (caught) { setError(readError(caught, 'Could not save availability.')); } finally { setBusy(false); } }
  async function requestCorrection() { setBusy(true); setError(''); try { await submitCorrection({ serviceId: service._id, reason: reason.trim(), proposedDetails: details.trim() }); setShowCorrection(false); setReason(''); setDetails(''); onNotice(`${service.name}: ${c("Correction request sent to LSF for review.")}`); } catch (caught) { setError(readError(caught, 'Could not send correction request.')); } finally { setBusy(false); } }
  return <article className="rounded-3xl border border-[#EFDFE3] bg-white p-6"><div className="flex flex-wrap items-start justify-between gap-3"><div><h3 className="text-xl font-bold">{service.name}</h3><p className="mt-1 flex items-center gap-2 text-sm text-[#665963]"><MapPin className="h-4 w-4" />{service.district}, {service.region}</p></div><span className="rounded-full bg-[#FFF0F3] px-3 py-1 text-xs font-semibold capitalize text-primary">{statusLabel(service.verificationStatus)}</span></div><p className="mt-3 text-sm capitalize text-[#665963]">{statusLabel(service.servicePointType)}{` · ${c("Taking requests:")} `}{statusLabel(service.currentIntakeState)}{service.capacity !== undefined ? ` · ${service.capacity} ${c("places")}` : ''}</p>{(service.phone || service.openingHours) && <p className="mt-3 text-sm text-neutral-600">{[service.phone,service.openingHours].filter(Boolean).join(" · ")}</p>}{canManage && <div className="mt-5 border-t pt-5">{verified ? <><Button variant="outline" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>{expanded ? c("Hide changes") : c("Change availability")}</Button>{expanded && <div className="mt-4 grid gap-3 sm:grid-cols-[1fr_1fr_auto]"><label className="text-sm font-semibold">{c("Service availability")}<select className="mt-2 w-full rounded-xl border p-2" value={state} onChange={(e) => setState(e.target.value as IntakeState)}><option value="open">{c("Taking new requests")}</option><option value="limited">{c("Limited")}</option><option value="closed">{c("Closed")}</option><option value="emergency_only">{c("Emergency only")}</option></select></label><label className="text-sm font-semibold">{c("Available places")}<input className="mt-2 w-full rounded-xl border p-2" type="number" min="0" max="100000" value={capacity} onChange={(e) => setCapacity(e.target.value)} placeholder={c("Unknown")} /></label><div className="flex items-end"><Button disabled={busy || !validCapacity || (state === service.currentIntakeState && (numericCapacity === undefined || numericCapacity === service.capacity))} onClick={() => void saveIntake()}>{c("Save availability")}</Button></div></div>}</> : <p className="rounded-xl bg-amber-50 p-3 text-sm">{c("Intake cannot change until LSF verifies this organisation and service again.")}</p>}<button className="mt-4 text-sm font-semibold text-primary underline" onClick={() => setShowCorrection(!showCorrection)}>{showCorrection ? c("Close correction request") : c("Request a directory correction")}</button>{showCorrection && <div className="mt-4 space-y-3 rounded-xl bg-[#FFF9F8] p-4"><label className="block text-sm font-semibold">{c("Why is the current record incorrect?")}<textarea className="mt-2 min-h-20 w-full rounded-xl border p-2" maxLength={1000} value={reason} onChange={(e) => setReason(e.target.value)} /></label><label className="block text-sm font-semibold">{c("Proposed correct details")}<textarea className="mt-2 min-h-20 w-full rounded-xl border p-2" maxLength={2000} value={details} onChange={(e) => setDetails(e.target.value)} /></label><p className="text-xs text-[#665963]">{c("LSF will review before changing the public record.")}</p><Button disabled={busy || reason.trim().length < 10 || details.trim().length < 10} onClick={() => void requestCorrection()}>{c("Send to LSF")}</Button></div>}{error && <p role="alert" className="mt-3 text-sm text-red-700">{error}</p>}</div>}</article>;
}
