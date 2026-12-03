import test from "node:test";
import assert from "node:assert/strict";
import { basicPhoneIntake } from "../shared/basicPhoneIntake.ts";

const area = { region: "Dar es Salaam", district: "Kinondoni" };
const contact = { name: "Test service", phone: "07XX XXX XXX" };
const matches = need => need.issue === "employment"
  ? { publicContact: contact, canRequestCallback: true }
  : { canRequestCallback: false };
const play = (...path) => basicPhoneIntake(path, [area], matches);

test("a match uses the caller’s issue, district and language before explicit safe-phone confirmation", () => {
  assert.deepEqual(play("1", "1", "1", "2", "1").callbackIntent, { locale: "sw", area, issue: "employment" });
  assert.equal(play("2", "1", "1", "2", "1").callbackIntent.locale, "en");
  assert.equal(play("1", "1", "1", "1").text, "Test service\n07XX XXX XXX");
  for (const path of [
    ["1", "1", "1", "1"], ["1", "1", "1", "2"], ["1", "1", "1", "2", "0"],
    ["1", "1", "1", "2", "1", "1"], ["1", "1", "2", "2", "1"], ["1", "2", "1", "2", "1"],
  ]) assert.equal(play(...path).callbackIntent, undefined);
});

test("safety choices exit routine matching before collecting location", () => {
  const response = basicPhoneIntake(["1", "5"], [area], () => assert.fail("must not look up routine matches"));
  assert.equal(response.kind, "end");
  assert.equal(response.callbackIntent, undefined);
});
