import { chromium } from '@playwright/test';
import fs from 'node:fs';
const B='https://localhost:5193/scene-harness.html';
const OUT=process.argv[2];
const places=['court','projects','work','research','education','personal','press'];
const res={};
const browser=await chromium.launch({args:['--enable-unsafe-webgpu','--ignore-gpu-blocklist','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
async function open(url,vp,init){
  const ctx=await browser.newContext({viewport:vp,ignoreHTTPSErrors:true,deviceScaleFactor:1});
  const page=await ctx.newPage(); const logs=[];
  page.on('console',m=>logs.push(m.type()+': '+m.text())); page.on('pageerror',e=>logs.push('PAGEERROR: '+e.message));
  if(init) await page.addInitScript(init);
  const t=Date.now(); await page.goto(url);
  let st='timeout';
  try{ await page.waitForSelector('html[data-ready="1"], html[data-error]',{timeout:90000,state:'attached'}); st=await page.evaluate(()=>document.documentElement.dataset.error??'ready'); }catch{}
  return {ctx,page,logs,st,ms:Date.now()-t};
}
const vps={desk:{width:1280,height:800},mob:{width:390,height:844}};
// per place x tier x vp
for(const tier of ['high','low']) for(const p of places){
  for(const [vn,vp] of Object.entries(vps)){
    const r=await open(`${B}?place=${p}&quality=${tier}&forceWebGL=1&stats=1`,vp);
    let s=null; if(r.st==='ready'){ await r.page.waitForTimeout(1500); s=await r.page.evaluate(()=>window.__harness.scene.stats());
      await r.page.screenshot({path:`${OUT}/shots/${p}-${tier}-${vn}.png`}); }
    res[`${p}|${tier}|${vn}`]={st:r.st,ms:r.ms,stats:s,bad:r.logs.filter(l=>/^(error|warning|PAGEERROR)/i.test(l)||/deprecat/i.test(l)).slice(0,5)};
    console.log(p,tier,vn,r.st,r.ms,JSON.stringify(s&&{dc:s.drawCalls,tr:s.triangles,b:s.backend,built:s.built}),res[`${p}|${tier}|${vn}`].bad.length);
    await r.ctx.close();
  }
}
fs.writeFileSync(`${OUT}/results.json`,JSON.stringify(res,null,1));
await browser.close();
