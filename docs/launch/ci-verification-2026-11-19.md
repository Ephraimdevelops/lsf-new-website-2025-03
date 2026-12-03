# Repeatable source verification

19 November 2026. Prepared locally only. No commit/push, GitHub workflow run, branch-protection change, deployment, channel cutover or publication.

## Prepared workflow

`.github/workflows/verify.yml` has three separately named jobs:

- **Contracts, types and web build**: locked root dependency install, high-severity dependency advisory gate, read-only local API declaration check, web/Node/backend types, all non-scanner contract tests and web build/security.
- **Private scanner contracts**: synthetic loopback scanner tests. These use Node built-ins and do not need the root dependency install. This job is separate because local scanner execution has required extra loopback permission.
- **Mobile types and Expo web export**: locked root/mobile installs, mobile advisory gate, mobile type check and offline Expo web export to the runner's temporary directory. It does not produce signed native releases or prove device behaviour.

Triggers are pull_request, selected branch pushes and manual workflow dispatch. There is no pull_request_target/workflow_run trigger, deployment environment, deployment secret reference, artifact upload or deployment step. Contents permission is read-only; checkout credentials are not persisted, package-manager caches are disabled, jobs use hosted Ubuntu 24.04 runners with timeouts and obsolete runs are cancelled. These are configuration properties, not evidence the remote repository is currently protected.

Checkout and setup-node are pinned to full commits inspected from their official repositories: [checkout v7.0.1](https://github.com/actions/checkout/commit/3d3c42e5aac5ba805825da76410c181273ba90b1), [setup-node v7.1.0](https://github.com/actions/setup-node/commit/949feb2413d6458794dcd2491c4babbbce0c15c1). Their pinned action metadata uses Node 24 to run the actions; the application/test runtime remains the project's documented Node 22. The workflow is for GitHub-hosted runners; self-hosted runner compatibility is not established.

Installs use lockfiles and disable lifecycle scripts. Fresh Linux binary/package compatibility still needs a real clean CI run; do not enable arbitrary install hooks merely to bypass a failing check. The existing resolved YAML 2.8.0 dependency is now explicitly declared for workflow-policy parsing, without changing its resolved package/integrity. Advisory checks contact the package registry in future CI runs. Current advisory status is unverified; a failed advisory/network gate must be investigated rather than ignored.

## Local commands

```sh
npm run convex:codegen:check
npm run test:contracts
npm run test:scanner
npm run test:release
```

`convex:codegen:check` compares installed official pure-template output with the current local declaration file. It changes no file, loads no deployment credentials, uploads no source and activates no backend. Stale declarations fail with instructions to regenerate locally and review the diff. It is not hosted Convex validation.

The test selector partitions the current `.test.mjs` convention into contracts/scanner and includes future files using that convention. Missing scanner files, empty selections and unknown suite names fail. `test:release` retains the previous all-test command. Passing `test:contracts` does not establish scanner success; all three workflow jobs must eventually be required. No local permission restriction was bypassed or scanner rerun attempted in this step.

## Evidence

- New workflow/runner/codegen checks passed **4/4**: parsed YAML/security properties, separate job coverage, complete/non-overlapping suite selection and an actual temporary stale-declaration/no-write/regenerate/check cycle.
- `npm run test:contracts` passed **1,027/1,027**. Seven scanner-listener tests remain outside this local run, with earlier evidence separately dated. The hosted scanner job has not run.
- `npm run convex:codegen:check` matched 162 modules without changes. Dependency manifest/lockfile resolve YAML 2.8.0 consistently. Whitespace check passed.
- No application/backend runtime code changed. Preceding app type/build/export evidence remains separately dated; it is not a fresh clean-install or Linux/GitHub run.

## Remaining release controls

After an authorised checkpoint push, observe all jobs on a clean hosted run and fix failures, including registry advisories and package/binary compatibility. Configure protected target branches to require all three jobs and appropriate independent reviews, including workflow/security changes, with scoped maintainer/admin access. Those settings are not configured here. No private credentials, real beneficiary documents, local environment files or test DM transcripts belong in CI artifacts/logs; this workflow uploads no artifacts.

The existing `haki:preflight:release` reports configuration and manual reminders; it must not be treated as full launch approval. CI also does not prove eligible live data, current source/directory reviews, governance closure, native/device/Meta acceptance, backups/recovery or institutional decisions. Prepare/verify those and the release/rollback runbook separately. Production push remains deferred; a green source workflow cannot authorise promotion by itself.
