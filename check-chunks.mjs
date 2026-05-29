// Verifies the bug: chunks referenced by the App Router framework-default
// _not-found / _global-error pages that next build produced but OpenNext
// dropped from the Lambda bundle.
import { existsSync, readFileSync, readdirSync, lstatSync } from 'node:fs';
import path from 'node:path';

const NEXT = path.resolve('.next/server');
const ON = path.resolve('.open-next');
if (!existsSync(NEXT)) { console.error('run `npm run build` first'); process.exit(2); }
if (!existsSync(ON)) { console.error('run `npm run opennext` first'); process.exit(2); }

function findServerDir(root) {
  let r = null;
  (function rec(d){ if(r||!existsSync(d))return; for(const e of readdirSync(d)){const f=path.join(d,e);let s;try{s=lstatSync(f)}catch{continue} if(!s.isDirectory())continue; if(f.endsWith(path.sep+path.join('.next','server'))&&existsSync(path.join(f,'chunks','ssr'))){r=f;return} rec(f);}})(root);
  return r;
}
const bundle = findServerDir(path.join(ON, 'server-functions'));
if (!bundle) { console.error('no .next/server bundle found in .open-next'); process.exit(2); }

let missing = 0, total = 0;
for (const pg of ['app/_not-found/page.js','app/_global-error/page.js']) {
  const src = path.join(NEXT, pg);
  if (!existsSync(src)) continue;
  const refs = [...new Set((readFileSync(src,'utf-8').match(/chunks\/ssr\/[^"]+/g)||[]))];
  for (const c of refs) {
    total++;
    const inBundle = existsSync(path.join(bundle, c));
    if (!inBundle) { missing++; console.log('  DROPPED:', c); }
  }
}
console.log(`\n.next ssr chunks:        ${readdirSync(path.join(NEXT,'chunks','ssr')).filter(f=>f.endsWith('.js')&&!f.endsWith('.map')).length}`);
console.log(`.open-next ssr chunks:   ${readdirSync(path.join(bundle,'chunks','ssr')).filter(f=>f.endsWith('.js')&&!f.endsWith('.map')).length}`);
console.log(`error-page chunks referenced: ${total}, DROPPED from bundle: ${missing}`);
process.exit(missing > 0 ? 1 : 0);
