import { chromium } from '@playwright/test';
const B='https://localhost:5199/scene-harness.html';
const browser=await chromium.launch({args:['--enable-unsafe-webgpu','--ignore-gpu-blocklist','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
async function open(url,init,vp={width:1280,height:800}){
  const ctx=await browser.newContext({viewport:vp,ignoreHTTPSErrors:true}); const page=await ctx.newPage(); const logs=[];
  page.on('console',m=>logs.push(m.type()+': '+m.text())); page.on('pageerror',e=>logs.push('PAGEERROR: '+e.message));
  if(init) await page.addInitScript(init); const t=Date.now(); await page.goto(url);
  let st='timeout'; try{await page.waitForSelector('html[data-ready="1"], html[data-error]',{timeout:60000,state:'attached'}); st=await page.evaluate(()=>document.documentElement.dataset.error??'ready');}catch{}
  return {ctx,page,logs,st,ms:Date.now()-t};
}
// press cold, no forceWebGL (WebGPU attempt) and forceWebGL, 3 repeats
for(const q of ['place=press&forceWebGL=1','place=press','place=press&quality=high&forceWebGL=1']){
  const r=await open(`${B}?${q}&stats=1`); const s=r.st==='ready'?await r.page.evaluate(()=>window.__harness.scene.stats()):null;
  console.log('press',q,r.st,r.ms,s&&s.backend,r.logs.filter(l=>/error|warn|deprec/i.test(l)).slice(0,3)); await r.ctx.close();
}
// FR-24, quality
{ const r=await open(`${B}?quality=low&forceWebGL=1&stats=1`); 
  console.log('built after init',await r.page.evaluate(()=>window.__harness.scene.stats().built));
  const o=await r.page.evaluate(async()=>{const h=window.__harness;await h.scene.attachRoom('projects');const a=h.scene.stats().built.slice();const dc=h.scene.stats().drawCalls;await h.scene.attachRoom('projects');return {a,b:h.scene.stats().built}});
  console.log('attach twice',JSON.stringify(o));
  const s0=await r.page.evaluate(()=>window.__harness.scene.stats()); console.log('low stats',JSON.stringify(s0));
  const n0=await r.page.evaluate(()=>window.__harness.events.length);
  const s1=await r.page.evaluate(async()=>{const h=window.__harness;h.scene.setQuality('high');await h.scene.renderNow();return {s:h.scene.stats(),ev:h.events.filter(e=>e.name==='quality:changed')}});
  console.log('setQuality high',JSON.stringify(s1));
  await r.ctx.close(); }
// FR-19
{ const r=await open(`${B}?place=court`,`delete Navigator.prototype.gpu; try{Object.defineProperty(navigator,'gpu',{value:undefined,configurable:true})}catch(e){}; const g=HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext=function(t,...a){ if(t==='webgl2'||t==='webgl'||t==='experimental-webgl')return null; return g.call(this,t,...a)}`);
  console.log('FR19',r.st,r.logs); await r.ctx.close(); }
await browser.close();
