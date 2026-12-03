import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import ts from "typescript";
import {loadHandlerModule} from "./test-support/convex-handler-harness.mjs";

const issues=loadHandlerModule("mobile/src/helpIssues.ts");
const goals=loadHandlerModule("mobile/src/helpGoals.ts");
const theme=loadHandlerModule("mobile/src/theme.ts");
const flush=()=>new Promise(resolve=>setImmediate(resolve));
function runtime(params={}, location={}) {
  const states=[],refs=[],queries=[],routes=[],writes=[];
  let stateIndex=0,refIndex=0,focus,blur;
  const react={
    useState(initial){const index=stateIndex++;if(!(index in states))states[index]=initial;return [states[index],value=>{states[index]=typeof value==="function"?value(states[index]):value;}];},
    useRef(initial){const index=refIndex++;return refs[index]??=( {current:initial} );},
    useCallback(callback){return callback;},
  };
  const deps={
    react,
    "react-native":{Platform:{OS:"web"},StyleSheet:{create:value=>value}},
    "expo-router":{useLocalSearchParams:()=>params,useFocusEffect:value=>{focus=value;},router:{push:route=>routes.push(route)}},
    "expo-location":{Accuracy:{Balanced:1},requestForegroundPermissionsAsync:async()=>({granted:true}),getForegroundPermissionsAsync:async()=>({granted:true}),getCurrentPositionAsync:async()=>({coords:{latitude:-6.8,longitude:39.2},timestamp:Date.now()}),...location},
    "../src/helpIssues":issues,
    "../src/helpGoals":goals,
    "../src/theme":theme,
    "../src/backend/api":{api:{justiceServices:{listPublicServices:"public"}}},
    "../src/backend/usePublicDirectoryQuery":{usePublicDirectoryQuery:(_fn,args,options)=>{queries.push({args,...options});return {};}},
    "../src/backend/requestDeadline":{withRequestDeadline:work=>work},
    "../src/intake/IntakeDraftContext":{useIntakeDraft:()=>({draft:{description:"PRIVATE narrative"},updateDraft:(...args)=>writes.push(args)})},
    "../src/i18n":{useLanguage:()=>({locale:"en"})},
  };
  const original=fs.readFileSync("mobile/app/find-services.tsx","utf8");
  const raw=original.replace("  return <Screen>","  return {kind,setKind,origin,area,chooseArea,askForHelp};\n  return <Screen>");
  const compiled=ts.transpileModule(raw,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX}}).outputText;
  const module={exports:{}};
  vm.runInNewContext(`(function(require,module,exports){${compiled}\n})`,{Date,setInterval,clearInterval})(name=>deps[name]??{},module,module.exports);
  return {queries,routes,writes,render(){stateIndex=refIndex=0;return module.exports.FindServicesScreen();},focus(){blur=focus();},blur(){blur?.();}};
}

test("paralegals are the first view and fresh GPS drives nearby results without modifying the request",async()=>{
  const r=runtime();
  assert.equal(r.render().kind,"paralegal");
  assert.equal(r.queries.at(-1).enabled,false);
  r.focus();await flush();
  const result=r.render();
  assert.equal(result.origin.latitude,-6.8);
  assert.equal(r.writes.length,0);
  result.setKind("legal_aid_provider");r.render();
  assert.equal(r.queries.at(-1).enabled,true);
  assert.equal(r.queries.at(-1).args.providerType,"legal_aid_provider");
  r.blur();
});
test("an explicit area change wins over late GPS and keeps geography as a search hint",async()=>{
  let complete;
  const pending=new Promise(resolve=>{complete=resolve;});
  const r=runtime({}, {getCurrentPositionAsync:()=>pending});
  r.render();r.focus();await flush();
  r.render().chooseArea("Dar es Salaam","Kinondoni");
  complete({coords:{latitude:-6.8,longitude:39.2},timestamp:Date.now()});
  await flush();
  assert.equal(r.render().origin,undefined);
  r.render().askForHelp();
  const [patch,options]=r.writes.at(-1);
  assert.equal(options.area,"search");assert.equal(options.origin,"directory_hint");
  assert.equal(patch.district,"Kinondoni");assert.equal("description" in patch,false);
  assert.equal(r.routes[0],"/intake");
  r.blur();
});
test("a deep link keeps the requested area and the issue filter without prompting for GPS",async()=>{
  let requested=false;
  const r=runtime({issue:"employment",region:"Dar es Salaam",district:"Kinondoni"}, {requestForegroundPermissionsAsync:async()=>{requested=true;return {granted:false};}});
  r.render();r.focus();r.render().setKind("legal_aid_provider");r.render();
  assert.equal(requested,false);
  assert.equal(r.queries.at(-1).args.issueCategory,"employment");
  assert.equal(r.queries.at(-1).args.district,"Kinondoni");
  assert.equal(r.writes.length,0);
  r.blur();
});

test("denied location still supports an area search and never starts a nationwide nearby search", async () => {
  const r = runtime({}, { requestForegroundPermissionsAsync: async () => ({ granted: false }) });
  r.render();
  r.focus();
  await flush();
  const result = r.render();
  assert.equal(result.origin, undefined);
  assert.equal(result.area, undefined);
  result.setKind("legal_aid_provider");
  r.render();
  assert.equal(r.queries.at(-1).enabled, false);
  result.chooseArea("Dar es Salaam", "Kinondoni");
  r.render();
  assert.equal(r.queries.at(-1).enabled, true);
  assert.equal(r.queries.at(-1).args.district, "Kinondoni");
  r.blur();
});
