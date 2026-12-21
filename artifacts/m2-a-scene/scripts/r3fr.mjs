import { chromium } from '@playwright/test';
const B='https://localhost:5193/scene-harness.html';
const browser=await chromium.launch({args:['--enable-unsafe-webgpu','--ignore-gpu-blocklist','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
async function open(url,init){const ctx=await browser.newContext({viewport:{width:1280,height:800},ignoreHTTPSErrors:true});const page=await ctx.newPage();const logs=[];
 page.on('console',m=>logs.push(m.type()+': '+m.text()));page.on('pageerror',e=>logs.push('PAGEERROR: '+e.message));
 if(init)await page.addInitScript(init);await page.goto(url);let st='timeout';
 try{await page.waitForSelector('html[data-ready="1"], html[data-error]',{timeout:90000,state:'attached'});st=await page.evaluate(()=>document.documentElement.dataset.error??'ready')}catch{}
 return{ctx,page,logs,st}}
// FR-19
{const r=await open(`${B}?place=court`,`delete Navigator.prototype.gpu;try{Object.defineProperty(navigator,'gpu',{value:undefined,configurable:true})}catch(e){};const g=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(t,...a){if(/webgl/.test(t))return null;return g.call(this,t,...a)};window.addEventListener('unhandledrejection',e=>console.log('UNHANDLED '+e.reason))`);
 await r.page.waitForTimeout(1500);console.log('FR19',r.st,JSON.stringify(r.logs.filter(l=>!/vite/.test(l))));await r.ctx.close()}
// FR-22
{const r=await open(`${B}?quality=low&forceWebGL=1&stats=1&place=projects`);
 const a=await r.page.evaluate(async()=>{const h=window.__harness;const lo=h.scene.stats();await h.scene.attachRoom('projects');const b1=h.scene.stats().built.slice();h.events.length=0;h.scene.setQuality('high');await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));await h.scene.renderNow();const hi=h.scene.stats();return{lo,b1,hi,ev:h.events.filter(e=>e.name==='quality:changed')}});
 console.log('FR22',JSON.stringify({lo:[a.lo.drawCalls,a.lo.triangles,a.lo.shadows,a.lo.bloom,a.lo.dpr??a.lo.pixelRatio],hi:[a.hi.drawCalls,a.hi.triangles,a.hi.shadows,a.hi.bloom],built:a.b1,ev:a.ev}),r.logs.filter(l=>/error|PAGEERR/i.test(l)));await r.ctx.close()}
// ReadPixels source: with and without stats overlay, several loads
for(const q of ['stats=1','']){for(let i=0;i<2;i++){const r=await open(`${B}?quality=high&forceWebGL=1&place=court&${q}`);await r.page.waitForTimeout(1500);
 console.log('RP',q||'nostats',i,r.logs.filter(l=>/ReadPixels/.test(l)).length);await r.ctx.close()}}
// instrument readPixels calls
{const r=await open(`${B}?quality=high&forceWebGL=1&place=court&stats=1`,`const w=WebGL2RenderingContext.prototype.readPixels;window.__rp=[];WebGL2RenderingContext.prototype.readPixels=function(...a){window.__rp.push(new Error().stack.split('\\n').slice(2,5).join(' <- '));return w.apply(this,a)}`);
 await r.page.waitForTimeout(1500);console.log('readPixels calls',JSON.stringify(await r.page.evaluate(()=>window.__rp.slice(0,3))),'warn',r.logs.filter(l=>/ReadPixels/.test(l)).length);await r.ctx.close()}
await browser.close();
