import { createInterface } from "node:readline";
import { basicPhoneIntake } from "../shared/basicPhoneIntake.ts";
import { routingFit } from "../shared/providerRouting.ts";

const sampleAreas = [
  { region: "Dar es Salaam", district: "Kinondoni" },
  { region: "Dar es Salaam", district: "Ilala" },
];

const sampleScope = {
  jurisdiction: "tanzania_mainland",
  areas: [{ region: "Dar es Salaam", districts: ["Kinondoni"], allDistricts: false }],
  issues: ["employment"],
  languages: ["sw", "en"],
  acceptsUnclassified: false,
};

function findSampleMatch(need) {
  const match = routingFit(sampleScope, {
    ...need.area,
    issueCategory: need.issue,
    preferredLanguage: need.locale,
  });
  return match.eligible
    ? { publicContact: { name: "Sample service", phone: "07XX XXX XXX" }, canRequestCallback: true }
    : { canRequestCallback: false };
}

const path = [];
const input = createInterface({ input: process.stdin, output: process.stdout });
console.log("Haki Yangu basic-phone preview. Sample areas. No phone number, SMS or backend required.");

function render() {
  const response = basicPhoneIntake(path, sampleAreas, findSampleMatch);
  console.log(response.text);
  if (response.kind === "end") {
    if (response.callbackIntent) console.log("Preview only. Callback intent:", JSON.stringify(response.callbackIntent));
    input.close();
    return;
  }
  input.prompt();
}

input.on("line", line => {
  path.push(line.trim());
  render();
});
render();
