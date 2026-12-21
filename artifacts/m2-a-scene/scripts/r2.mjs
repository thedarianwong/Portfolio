import { chromium } from '@playwright/test';
import fs from 'node:fs';
const B='https://localhost:5193/scene-harness.html';
const OUT='artifacts/m2-a-scene';
const places=['court','projects','work','research','education','personal','press'];
const browser=await chromium.launch({args:['--enable-unsafe-webgpu','--ignore-gpu-blocklist','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
async function open(url,init,vp={width:1280,height:800}){
  const ctx=await browser.newContext({viewport:vp,ignoreHTTPSErrors:true}); const page=await ctx.newPage(); const logs=[];
  page.on('console',m=>logs.push(m.type()+': '+m.text())); page.on('pageerror',e=>logs.push('PAGEERROR: '+e.message));
  page.on('requestfailed',r=>logs.push('REQFAIL '+r.url()));
  if(init) await page.addInitScript(init); await page.goto(url);
  let st='timeout'; try{await page.waitForSelector('html[data-ready="1"], html[data-error]',{timeout:90000,state:'attached'}); st=await page.evaluate(()=>document.documentElement.dataset.error??'ready');}catch{}
  return {ctx,page,logs,st};
}
// FR-19
{ const r=await open(`${B}?place=court`,`delete Navigator.prototype.gpu; try{Object.defineProperty(navigator,'gpu',{value:undefined,configurable:true})}catch(e){}; const g=HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext=function(t,...a){ if(t==='webgl2'||t==='webgl'||t==='experimental-webgl')return null; return g.call(this,t,...a)}; window.addEventListener('unhandledrejection',e=>console.log('UNHANDLED '+e.reason))`);
  await r.page.waitForTimeout(1500); console.log('FR19',r.st,JSON.stringify(r.logs)); await r.ctx.close(); }
// stats after live setQuality
{ for(const fw of ['1','0']){ const r=await open(`${B}?quality=low&forceWebGL=${fw}&stats=1&place=projects`);
  const o=await r.page.evaluate(async()=>{const h=window.__harness;const lo=h.scene.stats();h.scene.setQuality('high');await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));await h.scene.renderNow();return {lo:[lo.drawCalls,lo.triangles],hi:h.scene.stats()}});
  const f=await open(`${B}?quality=high&forceWebGL=${fw}&stats=1&place=projects`); const fs2=await f.page.evaluate(()=>window.__harness.scene.stats());
  console.log('live',fw,JSON.stringify({lo:o.lo,hi:[o.hi.drawCalls,o.hi.triangles,o.hi.backend,o.hi.quality??o.hi.tier],fresh:[fs2.drawCalls,fs2.triangles]}),JSON.stringify(r.logs.filter(l=>/error|PAGEERR/i.test(l))));
  await r.ctx.close(); await f.ctx.close(); } }
// court high shots both backends
for(const fw of ['1','0']) for(const [vn,vp] of [['desk',{width:1280,height:800}],['mob',{width:390,height:844}]]){
  const r=await open(`${B}?place=court&quality=high&forceWebGL=${fw}&stats=1`,null,vp); await r.page.waitForTimeout(1500);
  const b=await r.page.evaluate(()=>window.__harness.scene.stats().backend);
  await r.page.screenshot({path:`${OUT}/shots/r2-court-high-${vn}-${fw==='1'?'webgl':'gpu'}.png`}); console.log('court',fw,vn,b,r.st,r.logs.filter(l=>/error|PAGEERR/i.test(l)));
  await r.ctx.close(); }
// all places both tiers
for(const tier of ['high','low']) for(const p of places) for(const [vn,vp] of [['desk',{width:1280,height:800}],['mob',{width:390,height:844}]]){
  for(const fw of (vn==='desk'?['1','0']:['1'])){
  const r=await open(`${B}?place=${p}&quality=${tier}&forceWebGL=${fw}&stats=1`,null,vp);
  if(r.st==='ready'){await r.page.waitForTimeout(1200); if(fw==='1') await r.page.screenshot({path:`${OUT}/shots/${p}-${tier}-${vn}.png`});}
  const bad=r.logs.filter(l=>/^(error|warning)|PAGEERR|deprecat/i.test(l)&&!/GPU stall|ReadPixels/.test(l));
  console.log(p,tier,vn,fw,r.st,JSON.stringify(bad)); await r.ctx.close(); } }
await browser.close();
