// Read-only observer. Does not deploy code, approve records, call a model or export raw rows.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { ConvexHttpClient } from 'convex/browser';
import { anyApi } from 'convex/server';
import { build } from 'esbuild';
import { MAINLAND_REGIONS, ZANZIBAR_REGIONS, routingAreaKey } from '../shared/providerRouting.ts';
import { validateMetadataPage, summarizeMetadata, summarizePublic } from './lib/liveLaunchInventory.mjs';

const allowedArgs = new Set(['--metadata']);
if (process.argv.slice(2).some(arg => !allowedArgs.has(arg))) throw Error('Only --metadata is supported');
// Bundle the existing pure parser locally; its backend imports use extensionless TS paths.
const bundle = await build({ entryPoints: ['convex/lib/publishedParalegals.ts'], bundle: true, platform: 'node', format: 'esm', write: false });
const { preparePublishedParalegals } = await import('data:text/javascript;base64,' + Buffer.from(bundle.outputFiles[0].text).toString('base64'));
const local = fs.readFileSync('.env.local', 'utf8');
const readEnv = name => (process.env[name] || local.split(/\r?\n/).find(line => line.startsWith(name + '='))?.slice(name.length + 1) || '').trim().replace(/^['"]|['"]$/g, '');
const url = readEnv('VITE_CONVEX_URL');
const selection = readEnv('CONVEX_DEPLOYMENT').match(/^dev:([a-z0-9-]+)(?:\s|$)/);
if (!selection || url !== `https://${selection[1]}.convex.cloud`) throw Error('Audit requires a matched configured development deployment');
const deployment = selection[1];
const startedAt = new Date().toISOString();
const evidence = { schemaVersion: 1, mode: 'live_read_only', startedAt, completedAt: null, target: { type: 'development', matchedConfiguration: true, urlSha256: createHash('sha256').update(url).digest('hex') }, releaseReady: false, approvalsOrBackendWrites: 0, publicQueries: {}, metadata: {}, flags: {}, externalPublishedDirectory: {}, limitations: ['Paginated queries are separate observations, not an atomic database snapshot.', 'Public contacts do not establish verified assignable provider accounts, capacity or acceptance.', 'Metadata approval does not establish independent claim-level legal correctness.', 'Projection v2 distinguishes explicit source types and metadata-ready providers; absent legacy fields remain unknown. Public references are separately enumerated using exclusions.', 'No actual contact, real channel retrieval, provider acceptance or production activation is tested.'] };
const client = new ConvexHttpClient(url);
for (const [name, ref] of [['guides', anyApi.publications.listPublicLegalGuides], ['services', anyApi.justiceServices.listPublicServices], ['paralegals', anyApi.paralegals.listApprovedParalegals], ['references', anyApi.directoryResearch.searchPublicReferences]]) {
  const capturedAt = new Date().toISOString();
  try {
    if (name === 'references') {
      const rows = [], seen = new Set(); let complete = false, queries = 0;
      while (queries < 38 && seen.size <= 300) {
        const page = await client.query(ref, { excludedIds: [...seen] }); queries++;
        if (!Array.isArray(page)) throw Error('Invalid references');
        if (!page.length) { complete = true; break; }
        for (const row of page) { if (typeof row.id !== 'string' || seen.has(row.id)) throw Error('Repeated reference'); seen.add(row.id); rows.push(row); }
      }
      evidence.publicQueries[name] = { status: 'observed', capturedAt, ...summarizePublic(rows, name), exclusionTraversalComplete: complete, queries, totalPublished: complete ? rows.length : null };
    } else evidence.publicQueries[name] = { status: 'observed', capturedAt, ...summarizePublic(await client.query(ref, {}), name) };
  }
  catch { evidence.publicQueries[name] = { status: 'query_failed', capturedAt }; }
}
// CLI args are structured: cursors never pass through a shell. Fixed read-only query only.
function cli(args) {
  // This CLI can exit before a piped stdout flushes. A private temporary regular
  // file preserves complete JSON; delete it immediately after each invocation.
  const temporary = fs.mkdtempSync(path.join(os.tmpdir(), 'haki-readonly-audit-'));
  const filename = path.join(temporary, 'result');
  const fd = fs.openSync(filename, 'wx', 0o600);
  try {
    const result = spawnSync(path.resolve('node_modules/.bin/convex'), args, { shell: false, encoding: 'utf8', timeout: 45000, maxBuffer: 100_000, stdio: ['ignore', fd, 'pipe'] });
    if (result.status !== 0 || fs.fstatSync(fd).size > 4_000_000) throw Error('Read-only CLI query failed');
    return fs.readFileSync(filename, 'utf8').trim(); // Never log stderr or raw results.
  } finally { fs.closeSync(fd); fs.rmSync(temporary, { recursive: true, force: true }); }
}
if (process.argv.includes('--metadata')) {
  for (const table of ['documents','legal_guides','saada_research_pdfs','directory_research','providers','organizations','professionals']) {
    const capturedAt = new Date().toISOString();
    try {
      const rows = [], seenIds = new Set(), seenCursors = new Set();
      let cursor, done = false, pages = 0, resources;
      while (!done && pages < 100) {
        const queryName=table==='providers'?'providerPage':table==='organizations'?'organizationPage':table==='professionals'?'professionalPage':'page';
        const args = { ...(queryName==='page'?{table}:{}), ...(cursor ? { cursor } : {}) };
        const page = validateMetadataPage(JSON.parse(cli(['run','--deployment-name',deployment,'--no-push','--codegen','disable','--typecheck','disable','saadaReadinessAudit:'+queryName,JSON.stringify(args)])), seenIds);
        if(page.resources&&pages===0)resources=page.resources;
        pages++; rows.push(...page.rows); done = page.isDone;
        if (!done && seenCursors.has(page.cursor)) throw Error('Repeated continuation');
        seenCursors.add(page.cursor); cursor = page.cursor;
      }
      if (!done) throw Error('Pagination bound reached');
      evidence.metadata[table] = { status: 'observed', capturedAt, completedAt: new Date().toISOString(), paginationComplete: true, pages, ...summarizeMetadata(table, rows, Date.now()),...(resources?{resources}:{}) };
    } catch { evidence.metadata[table] = { status: 'query_or_pagination_failed', capturedAt, paginationComplete: false }; }
  }
  for (const name of ['LSF_PUBLIC_PARALEGAL_DIRECTORY_ENABLED','WEBSITE_AI_ENABLED']) {
    try { const value = cli(['env','get',name,'--deployment-name',deployment]); evidence.flags[name] = value === 'true' ? 'enabled' : value === 'false' ? 'disabled' : value === '' ? 'unset' : 'unrecognised'; }
    catch { evidence.flags[name] = 'unverified'; }
  }
}
try {
  const response = await fetch('https://dusty-ox-781.convex.cloud/api/query', { method: 'POST', credentials: 'omit', redirect: 'error', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ path: 'paralegals:listApprovedParalegals', format: 'convex_encoded_json', args: [{}] }), signal: AbortSignal.timeout(10000) });
  if (!response.ok || !response.body) throw Error('Publisher unavailable');
  const chunks = []; let size = 0;
  for await (const chunk of response.body) { size += chunk.byteLength; if (size > 4_000_000) throw Error('Publisher size limit'); chunks.push(chunk); }
  const body = JSON.parse(Buffer.concat(chunks).toString('utf8'));
  if (body.status !== 'success') throw Error('Invalid publisher result');
  const { stats, contacts } = preparePublishedParalegals(body.value);
  const regions = [...MAINLAND_REGIONS, ...ZANZIBAR_REGIONS];
  const normal = value => regions.find(region => routingAreaKey(region) === routingAreaKey(value));
  const byRegion = Object.fromEntries(regions.map(region => [region, contacts.filter(row => normal(row.region) === region).length]));
  evidence.externalPublishedDirectory = { status: 'observed', capturedAt: new Date().toISOString(), scope: 'fixed publisher adapter endpoint; contacts only', sourcePage: 'https://lsftz.org/legal-help', stats, regionCatalogue: 'application_routing_constants', byRegion, regionsWithoutUsableContact: regions.filter(region => !byRegion[region]), unknownRegionRows: contacts.filter(row => !normal(row.region)).length, missingWard: contacts.filter(row => !row.ward).length, platformVerificationOrAvailability: 'not_established' };
} catch { evidence.externalPublishedDirectory = { status: 'query_failed' }; }
evidence.completedAt = new Date().toISOString();
const output = `docs/launch/evidence/live-data-inventory-${startedAt.replace(/[:.]/g, '-')}.json`;
fs.mkdirSync(path.dirname(output), { recursive: true });
fs.writeFileSync(output, JSON.stringify(evidence, null, 2) + '\n', { flag: 'wx', mode: 0o600 });
console.log(output);
if (Object.values(evidence.publicQueries).some(value => value.status !== 'observed') || (process.argv.includes('--metadata') && Object.values(evidence.metadata).some(value => value.status !== 'observed')) || evidence.externalPublishedDirectory.status !== 'observed') process.exitCode = 1;
