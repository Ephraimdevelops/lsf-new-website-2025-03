import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {loadHandlerModule} from "./test-support/convex-handler-harness.mjs";

const read = path => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const select = read("mobile/src/intake/IntakeSelect.tsx");
const finder = read("mobile/app/find-services.tsx");
const intake = read("mobile/app/intake.tsx");
const filters = read("mobile/src/components/SearchFilters.tsx");

test("small selection sheets avoid search and generic Choose prompts", () => {
  assert.match(select, /const searchable = options\.length > 8 \|\| allowCustom/);
  assert.match(select, /chosen \|\| placeholder \|\| label/);
  assert.match(select, /accessibilityState=\{\{ disabled, expanded: open \}\}/);
  assert.match(select, /item\.value === value \? <Ionicons name="checkmark"/);
  assert.match(select, /search\.trim\(\)\.slice\(0, 100\)/);
});

test("Find Help opens directly to paralegals with a compact selector and online filter", () => {
  assert.doesNotMatch(finder, /hasSearched|Your issue|initialStage/);
  assert.match(finder, /useState<ProviderType>\("paralegal"\)/);
  assert.match(finder, /ParalegalSearchResults/);
  assert.match(finder, /onlineOnly/);
  assert.match(finder, /requestForegroundPermissionsAsync/);
});

test("intake distinguishes event location and clears dependent district", () => {
  assert.match(intake, /Mkoa ambako tatizo limetokea/);
  const {updateNativeDraft}=loadHandlerModule("mobile/src/intake/confirmedDraft.ts");
  const changed=updateNativeDraft({region:"Dar es Salaam",district:"Kinondoni"},{region:"Arusha"});
  assert.equal(changed.region,"Arusha");assert.equal(changed.district,"");
  assert.match(intake, /disabled=\{loading\|\|!draft\.region\}/);
});

test("dates use a bounded calendar with an optional unknown date", () => {
  assert.match(select, /<DateTimePicker value=\{pending\} mode="date"/);
  assert.match(select, /maximumDate=\{new Date\(\)\}/);
  assert.match(select, /type: "date"/);
  assert.match(select, /getFullYear\(\)/);
  assert.doesNotMatch(select, /toISOString\(\)/);
  assert.match(select, /Sikumbuki tarehe/);
  assert.doesNotMatch(select.slice(select.indexOf("export function IntakeDate")), /<IntakeSelect/);
});

test("filter action applies a guided search and uses explicit labels", () => {
  assert.match(filters, /setOpen\(false\); onSubmit\?\.\(\)/);
  assert.match(filters, /onSubmit \? \(sw \? "Tafuta msaada"/);
  assert.match(filters, /Onyesha matokeo/);
  assert.doesNotMatch(filters, /"Choose"|"Chagua"/);
});
