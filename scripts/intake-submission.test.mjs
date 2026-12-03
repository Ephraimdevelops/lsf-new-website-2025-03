import assert from 'node:assert/strict';
import test from 'node:test';
import { build } from 'esbuild';
const bundle = await build({ entryPoints: ['convex/legalHelp.ts'], bundle: true, write: false, platform: 'node', format: 'esm' });
const intake = await import('data:text/javascript;base64,' + Buffer.from(bundle.outputFiles[0].text).toString('base64'));
const contextBundle = await build({entryPoints:['shared/confirmedHelpContext.ts'],bundle:true,write:false,platform:'node',format:'esm'});
const {emptyHelpContext,updateHelpFacts,reviewHelpContext} = await import('data:text/javascript;base64,'+Buffer.from(contextBundle.outputFiles[0].text).toString('base64'));
function confirmedContext(row) {
  return reviewHelpContext(updateHelpFacts(emptyHelpContext(),{
    description:row.description,incidentRegion:row.region,incidentDistrict:row.district,
    desiredHelp:row.desiredHelp,safeContactMethod:row.safeContactMethod,
    preferredLanguage:row.preferredLanguage,urgency:row.urgency,
  }),row.safeContactValue);
}
function fixture(actor = 'alice') {
  const rows = new Map(); let n = 0;
  const put = (table, id, value) => rows.set(id, { _id: id, table, ...value });
  put('users', 'alice-user', { clerkId: 'alice', role: 'user' });
  put('users', 'bob-user', { clerkId: 'bob', role: 'user' });
  put('managed_uploads', 'scan-receipt', { ownerId: 'alice-user', storageId: 'blob-one', purpose: 'request_attachment', status: 'clean', type: 'application/pdf', size: 100 });
  put('legal_help_requests', 'request', { ownerId: 'alice-user', clientRequestId: 'retry', status: 'draft', version: 1, publicId: 'HYR-TEST', locale: 'sw', description: 'Synthetic employment story', region: 'Test region', district: 'Test district', desiredHelp: 'Test guidance', safeContactMethod: 'in_app', preferredLanguage: 'sw', urgency: 'standard' });
  const db = {
    get: async id => rows.get(id) ?? null,
    insert: async (table, value) => { const id = 'insert-' + ++n; put(table, id, value); return id; },
    patch: async (id, value) => Object.assign(rows.get(id), value),
    query(table) {
      const filters = []; const q = {
        withIndex(_index, cb) { const chain = { eq(key, value) { filters.push([key,value]); return chain; } }; cb(chain); return q; },
        collect: async () => [...rows.values()].filter(r => r.table === table && filters.every(([key,value]) => r[key] === value)),
        unique: async () => (await q.collect())[0] ?? null,
        first: async () => (await q.collect())[0] ?? null,
      }; return q;
    },
  };
  return { rows, ctx: { db, auth: { getUserIdentity: async () => actor ? { subject: actor } : null }, scheduler: { runAfter: async () => undefined } } };
}
const attachment = { requestId: 'request', storageId: 'blob-one', name: 'synthetic.pdf', type: 'application/pdf', size: 100 };
test('attachment retry returns the same attachment and current version without duplicate evidence', async () => {
  const { ctx, rows } = fixture();
  const first = await intake.attachToDraft._handler(ctx, attachment);
  rows.get('request').version = 7;
  const retry = await intake.attachToDraft._handler(ctx, attachment);
  assert.equal(retry.attachmentId, first.attachmentId); assert.equal(retry.version, 7);
  assert.equal([...rows.values()].filter(r => r.table === 'request_attachments').length, 1);
  assert.equal(rows.get('request').version, 7);
  await assert.rejects(intake.attachToDraft._handler(ctx, { ...attachment, name: 'different.pdf' }), /retry must match/);
});
test('committed attachment can be acknowledged after submission but new attachments remain blocked', async () => {
  const { ctx, rows } = fixture();
  await intake.attachToDraft._handler(ctx, attachment); rows.get('request').status = 'submitted';
  await intake.attachToDraft._handler(ctx, attachment);
  await assert.rejects(intake.attachToDraft._handler(ctx, { ...attachment, storageId: 'different-blob' }), /cannot be changed/);
  const other = fixture('bob'); await assert.rejects(intake.attachToDraft._handler(other.ctx, attachment), /access denied/);
});
test('retrying submission creates one consent and one notification only', async () => {
  const { ctx, rows } = fixture();
  const args = { requestId: 'request', expectedVersion: 1, consentVersion: 'service-v1' };
  const first = await intake.submit._handler(ctx, args); const second = await intake.submit._handler(ctx, args);
  assert.equal(first.publicId, second.publicId);
  for (const table of ['consents','notifications']) assert.equal([...rows.values()].filter(r => r.table === table).length, 1);
});
test('submitted recovery survives retired service; new drafts still require an eligible service', async () => {
  const { ctx, rows } = fixture(); rows.get('request').status = 'submitted';
  const args = { clientRequestId: 'retry', locale: 'sw', sourceServiceId: 'retired-service' };
  const recovered = await intake.saveDraft._handler(ctx, args); assert.equal(recovered.requestId, 'request');
  await assert.rejects(intake.saveDraft._handler(ctx, { ...args, clientRequestId: 'new' }), /no longer available/);
  await assert.rejects(intake.saveDraft._handler(fixture('bob').ctx, args), /no longer available/);
});

test('withdrawn submission rejects replay rather than reporting success', async () => {
  const { ctx, rows } = fixture(); rows.get('request').status = 'withdrawn';
  await assert.rejects(intake.submit._handler(ctx, { requestId: 'request', expectedVersion: 1, consentVersion: 'service-v1' }), /withdrawn request/);
  assert.equal([...rows.values()].filter(r => r.table === 'consents').length, 0);
});

test('simplified requests can submit an unknown desired remedy without fabricating one', async () => {
  const { ctx, rows } = fixture();
  Object.assign(rows.get('request'), { intakeVersion: 2, desiredHelp: undefined, issueCategory: undefined });
  const args = { requestId: 'request', expectedVersion: 1, consentVersion: 'service-v1' };
  await intake.submit._handler(ctx, args);
  await intake.submit._handler(ctx, args);
  assert.equal(rows.get('request').status, 'submitted');
  assert.equal(rows.get('request').desiredHelp, undefined);
  assert.equal([...rows.values()].filter(r => r.table === 'consents').length, 1);
});

test('legacy clients retain the existing desired-help requirement', async () => {
  const { ctx, rows } = fixture(); rows.get('request').desiredHelp = '';
  await assert.rejects(intake.submit._handler(ctx, { requestId: 'request', expectedVersion: 1, consentVersion: 'service-v1' }), /required intake/);
  assert.equal(rows.get('request').status, 'draft');
});

test('simplified requests still enforce ownership, reviewed version and necessary facts', async () => {
  const args = { requestId: 'request', expectedVersion: 1, consentVersion: 'service-v1' };
  const other = fixture('bob'); other.rows.get('request').intakeVersion = 2;
  await assert.rejects(intake.submit._handler(other.ctx, args), /access denied/);
  const stale = fixture(); stale.rows.get('request').intakeVersion = 2;
  await assert.rejects(intake.submit._handler(stale.ctx, {...args, expectedVersion: 0}), /latest draft/);
  for (const field of ['description','region','district','safeContactMethod','preferredLanguage','urgency']) {
    const f = fixture(); Object.assign(f.rows.get('request'), {intakeVersion:2,[field]:undefined});
    await assert.rejects(intake.submit._handler(f.ctx,args), /required intake/);
    assert.equal([...f.rows.values()].some(r => r.table === 'consents'), false);
  }
});

test('a legacy draft save does not erase an existing simplified contract version', async () => {
  const { ctx, rows } = fixture(); rows.get('request').intakeVersion = 2;
  await intake.saveDraft._handler(ctx, {clientRequestId:'retry',locale:'sw',description:'Updated synthetic question'});
  assert.equal(rows.get('request').intakeVersion,2);
});

test('context-backed submission requires a current reviewed and confirmed snapshot', async () => {
  const args = {requestId:'request',expectedVersion:1,consentVersion:'service-v1'};
  const f=fixture(); const row=f.rows.get('request');
  row.intakeVersion=2; row.intakeContext=confirmedContext(row);
  await intake.submit._handler(f.ctx,args);
  assert.equal(row.status,'submitted');
  for(const kind of ['unreviewed','unconfirmed','different-root']){
    const next=fixture(), r=next.rows.get('request');r.intakeVersion=2;r.intakeContext=confirmedContext(r);
    if(kind==='unreviewed')delete r.intakeContext.reviewedRevision;
    if(kind==='unconfirmed')r.intakeContext.facts.find(x=>x.field==='incidentDistrict').confirmed=false;
    if(kind==='different-root')r.district='Different district';
    await assert.rejects(intake.submit._handler(next.ctx,args),/Review|review|required intake/);
    assert.equal([...next.rows.values()].some(r=>r.table==='consents'),false);
  }
});

test('saving context rejects stale fact revisions and unsynchronised root fields', async () => {
  const f=fixture();const row=f.rows.get('request');row.intakeVersion=2;row.intakeContext=confirmedContext(row);
  const args={clientRequestId:'retry',expectedVersion:1,locale:'sw',intakeVersion:2,
    description:row.description,region:row.region,district:row.district,desiredHelp:row.desiredHelp,
    safeContactMethod:row.safeContactMethod,preferredLanguage:row.preferredLanguage,urgency:row.urgency};
  await assert.rejects(intake.saveDraft._handler(f.ctx,{...args,district:'Ilala',intakeContext:row.intakeContext}),/review district/);
  const changed=updateHelpFacts(row.intakeContext,{incidentDistrict:'Ilala'});
  await assert.rejects(intake.saveDraft._handler(f.ctx,{...args,expectedVersion:undefined,district:'Ilala',intakeContext:changed}),/latest draft/);
  await assert.rejects(intake.saveDraft._handler(f.ctx,{...args,district:'Ilala',intakeContext:{...changed,revision:row.intakeContext.revision}}),/details changed/);
  await intake.saveDraft._handler(f.ctx,{...args,district:'Ilala',intakeContext:changed});
  assert.equal(row.district,'Ilala');assert.equal(row.intakeContext.reviewedRevision,undefined);
});

test('version-2 outbound contact requires a usable destination instead of a profile assumption', async () => {
  const args={requestId:'request',expectedVersion:1,consentVersion:'service-v1'};
  for(const value of [undefined,'not a phone','+']){
    const f=fixture();Object.assign(f.rows.get('request'),{intakeVersion:2,safeContactMethod:'phone',safeContactValue:value});
    await assert.rejects(intake.submit._handler(f.ctx,args),/required intake/);
    assert.equal([...f.rows.values()].some(r=>r.table==='consents'),false);
  }
  const f=fixture();const row=f.rows.get('request');Object.assign(row,{intakeVersion:2,safeContactMethod:'phone',safeContactValue:'+255 700 000 000'});
  row.intakeContext=confirmedContext(row);
  assert.equal(JSON.stringify(row.intakeContext).includes('700 000'),false);
  await intake.submit._handler(f.ctx,args);assert.equal(row.status,'submitted');
});

test('changed private contact needs a new reviewed revision even when public facts stay the same', async () => {
  const f=fixture();const row=f.rows.get('request');Object.assign(row,{intakeVersion:2,safeContactMethod:'phone',safeContactValue:'+255 700 000 000'});
  row.intakeContext=confirmedContext(row);
  const args={clientRequestId:'retry',expectedVersion:1,locale:'sw',intakeVersion:2,intakeContext:row.intakeContext,
    description:row.description,region:row.region,district:row.district,desiredHelp:row.desiredHelp,
    safeContactMethod:row.safeContactMethod,safeContactValue:'+255 700 000 001',preferredLanguage:row.preferredLanguage,urgency:row.urgency};
  await assert.rejects(intake.saveDraft._handler(f.ctx,args),/details changed/);
});
