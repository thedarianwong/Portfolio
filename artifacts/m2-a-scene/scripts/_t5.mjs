import { chromium } from '@playwright/test';
const B='https://localhost:5199/scene-harness.html';
const browser=await chromium.launch({args:['--enable-unsafe-webgpu','--ignore-gpu-blocklist','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
for(const p of ['court','projects','work','research','education','personal','press']) for(const q of ['low','high']){
 const ctx=await browser.newContext({viewport:{width:1280,height:800},ignoreHTTPSErrors:true});const page=await ctx.newPage();const l=[];
 page.on('console',m=>{if(['error','warning'].includes(m.type())||/deprec/i.test(m.text()))l.push(m.text().slice(0,120))});page.on('pageerror',e=>l.push('PAGEERROR '+e.message));
 await page.goto(`${B}?place=${p}&quality=${q}&stats=1`);await page.waitForSelector('html[data-ready="1"], html[data-error]',{timeout:60000,state:'attached'});await page.waitForTimeout(800);
 const s=await page.evaluate(()=>window.__harness.scene.stats());console.log(p,q,s.backend,s.drawCalls,s.triangles,l.length,l.slice(0,2));await ctx.close()}
// FR19 stack
const ctx=await browser.newContext({ignoreHTTPSErrors:true});const page=await ctx.newPage();
page.on('pageerror',e=>console.log('STACK',e.stack));
await page.addInitScript(`try{Object.defineProperty(navigator,'gpu',{value:undefined,configurable:true})}catch(e){};const g=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(t,...a){if(/webgl/.test(t))return null;return g.call(this,t,...a)}`);
await page.goto(`${B}?place=court`);await page.waitForSelector('html[data-error]',{state:'attached'});await page.waitForTimeout(1500);
console.log(await page.evaluate(()=>document.documentElement.dataset.error+' | '+document.body.innerText));
await browser.close();
