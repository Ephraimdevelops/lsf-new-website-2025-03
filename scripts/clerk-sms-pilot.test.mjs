import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import test from "node:test";
import { clerkSmsEvent, validClerkSmsSignature } from "../convex/lib/clerkSms.ts";
import { suggestedContactPhone } from "../shared/contactPreferences.ts";
import { normalizeTanzanianMobile, verifiedAccountPhone } from "../shared/tanzaniaPhone.ts";

const now = 1_796_227_200_000;
const instance = "ins_test_fixture";
const event = {
  type: "sms.created",
  instance_id: instance,
  timestamp: now,
  data: {
    id: "sms_test_fixture",
    to_phone_number: "+255712345678",
    message: "Synthetic message",
    delivered_by_clerk: false,
  },
};
const raw = JSON.stringify(event);
const secret = Buffer.from("fixture-signing-secret");
const webhookSecret = "whsec_" + secret.toString("base64");
const messageId = "msg_test_fixture";
const timestamp = String(now / 1000);
const signature = createHmac("sha256", secret).update(messageId + "." + timestamp + "." + raw).digest("base64");
const headers = new Headers({
  "svix-id": messageId,
  "svix-timestamp": timestamp,
  "svix-signature": "v1," + signature,
});

test("the OTP bridge rejects a tampered, stale, or unsigned webhook", async () => {
  assert.equal(await validClerkSmsSignature(webhookSecret, raw, headers, now), true);
  assert.equal(await validClerkSmsSignature(webhookSecret, raw + " ", headers, now), false);
  assert.equal(await validClerkSmsSignature(webhookSecret, raw, headers, now + 301_000), false);
  assert.equal(await validClerkSmsSignature(webhookSecret, raw, new Headers(), now), false);
});

test("the OTP bridge accepts only a fresh custom-delivery event from the configured Clerk instance", () => {
  assert.deepEqual(clerkSmsEvent(raw, instance, now), {
    reference: event.data.id,
    to: event.data.to_phone_number,
    text: event.data.message,
  });
  assert.equal(clerkSmsEvent(raw, "another_instance", now), null);
  assert.equal(clerkSmsEvent(raw, instance, now + 301_000), null);
  const alreadyDelivered = { ...event, data: { ...event.data, delivered_by_clerk: true } };
  assert.equal(clerkSmsEvent(JSON.stringify(alreadyDelivered), instance, now), null);
});

test("Tanzanian users can enter a local or international mobile number", () => {
  for (const value of ["0712 345 678", "+255 712 345 678", "255712345678"]) {
    assert.equal(normalizeTanzanianMobile(value), "+255712345678");
  }
  for (const value of ["+254712345678", "0712345", "0222601534"]) {
    assert.equal(normalizeTanzanianMobile(value), null);
  }
});

test("contact suggestions use a verified account phone and prefer a verified primary", () => {
  const primary = { phoneNumber: "+255712345678", verification: { status: "verified" } };
  const another = { phoneNumber: "+255712345679", verification: { status: "verified" } };
  const unverified = { phoneNumber: "+255712345670", verification: { status: "unverified" } };
  assert.equal(verifiedAccountPhone({ primaryPhoneNumber: primary, phoneNumbers: [another, primary] }), primary.phoneNumber);
  assert.equal(verifiedAccountPhone({ primaryPhoneNumber: unverified, phoneNumbers: [unverified, another] }), another.phoneNumber);
  assert.equal(verifiedAccountPhone({ primaryPhoneNumber: unverified, phoneNumbers: [unverified] }), undefined);
  assert.equal(verifiedAccountPhone(null), undefined);
});

test("a saved contact number remains separate from the current sign-in number", () => {
  const account = "+255712345678";
  const saved = { method: "phone", phoneNumber: "+255712345679" };
  assert.equal(suggestedContactPhone(saved, account), saved.phoneNumber);
  assert.equal(suggestedContactPhone({ method: "in_app" }, account), account);
  assert.equal(suggestedContactPhone(null, undefined), undefined);
});
