import { chromium } from '@playwright/test';
import fs from 'node:fs'; import path from 'node:path';
const D=path.resolve('artifacts/m2-a-scene'); const places=['court','projects','work','research','education','personal','press'];
const b=await chromium.launch(); const pg=await b.newPage({viewport:{width:1600,height:900}});
for(const vn of ['desk','mob']) for(const tier of ['high','low']){
  const w=vn==='desk'?420:200;
  const cells=places.map(p=>`<figure><img src="file://${D}/shots/${p}-${tier}-${vn}.png" width=${w}><figcaption>${p}</figcaption></figure>`).join('');
  fs.writeFileSync('/private/tmp/claude-501/s/885898646056/scratchpad/sheet.html',`<body style="margin:8px;background:#222;color:#eee;font:12px sans-serif"><div style="display:flex;flex-wrap:wrap;gap:8px">${cells}</div>`);
  await pg.goto('file:///private/tmp/claude-501/s/885898646056/scratchpad/sheet.html'); await pg.waitForTimeout(300);
  await pg.screenshot({path:`${D}/contact-${vn==='desk'?'1280x800':'390x844'}-${tier}.png`,fullPage:true});
}
await b.close();
