// Local source inventory only: no credentials, network calls or stored user data.
import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';
const root=process.cwd(),calls=[];
function visit(directory){for(const entry of fs.readdirSync(directory,{withFileTypes:true})){
 if(entry.name==='_generated'||entry.name.startsWith('.'))continue;
 const file=path.join(directory,entry.name);if(entry.isDirectory()){visit(file);continue;}
 if(!file.endsWith('.ts'))continue;
 const text=fs.readFileSync(file,'utf8');if(!text.includes('storage.getUrl'))continue;
 const source=ts.createSourceFile(file,text,ts.ScriptTarget.Latest,true),relative=path.relative(root,file).split(path.sep).join('/');
 function inspect(node){
  if(ts.isCallExpression(node)&&node.expression.getText(source).endsWith('.storage.getUrl')){
   let parent=node.parent,owner='module';
   while(parent){
    if(ts.isVariableStatement(parent)&&parent.parent===source&&parent.modifiers?.some(m=>m.kind===ts.SyntaxKind.ExportKeyword)){owner=parent.declarationList.declarations[0].name.getText(source);break;}
    if(ts.isFunctionDeclaration(parent)&&parent.parent===source){owner=parent.name?.getText(source)??'helper';break;}
    parent=parent.parent;
   }
   const module=relative.replace(/^convex\//,'').replace(/\.ts$/,'');
   const privateModule=['caseManagement','legalHelp','personalDocuments','referrals','formSubmissions','sara','sara_actions','saadaResearchPdfs','saadaUploadReceipts','lib/privateFileDelivery'].includes(module);
   calls.push({file:relative,line:source.getLineAndCharacterOfPosition(node.getStart(source)).line+1,function:owner,classification:privateModule?'private_or_processing_boundary':'context_review_required',reviewStatus:'open'});
  }
  ts.forEachChild(node,inspect);
 }
 inspect(source);
}}
visit(path.join(root,'convex'));
calls.sort((a,b)=>a.file.localeCompare(b.file)||a.line-b.line);
const output={assessmentDate:'2026-11-18',scope:'Local getUrl call sites, not deployed behaviour, actual issued links or proof of exploit.',vendorSecurityReference:'https://docs.convex.dev/file-storage/overview',method:'TypeScript AST call-site inventory; classifications require contextual review, including public assets and server-only processing.',calls};
fs.writeFileSync(path.join(root,'docs/security/storage-delivery-inventory-2026-11-18.json'),JSON.stringify(output,null,2)+'\n');
console.log(`Inventoried ${calls.length} URL-generation calls across ${new Set(calls.map(x=>x.file)).size} files. ${calls.filter(x=>x.classification==='private_or_processing_boundary').length} require private/processing-boundary review. No records or URLs were accessed.`);
