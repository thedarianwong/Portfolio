import { chromium } from '@playwright/test';
const B='https://localhost:5199/scene-harness.html';
const browser=await chromium.launch({args:['--enable-unsafe-webgpu','--ignore-gpu-blocklist','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const ctx=await browser.newContext({viewport:{width:1280,height:800},ignoreHTTPSErrors:true});
const page=await ctx.newPage(); const errs=[]; page.on('pageerror',e=>errs.push(e.message));
await page.goto(`${B}?quality=low&forceWebGL=1`); await page.waitForSelector('html[data-ready="1"]',{timeout:60000,state:'attached'});
await page.evaluate(()=>{
  window.__scan=()=>{const c=document.querySelector('canvas');const h=window.__harness;const out={};let multi=0;
   const fire=(t,x,y,ts)=>c.dispatchEvent(new PointerEvent(t,{clientX:x,clientY:y,bubbles:true,pointerType:'mouse'}));
   for(let y=10;y<800;y+=8)for(let x=10;x<1280;x+=8){h.events.length=0;fire('pointerdown',x,y);fire('pointerup',x,y);
     const e=h.events.filter(v=>v.name==='scene:picked');if(e.length>1)multi++;for(const v of e){const k=JSON.stringify(v.payload.target);out[k]=(out[k]||0)+1}}
   return {out,multi}};
  window.__drag=()=>{const c=document.querySelector('canvas');const h=window.__harness;h.events.length=0;let n=0;
   for(let y=10;y<800;y+=8)for(let x=10;x<1250;x+=8){c.dispatchEvent(new PointerEvent('pointerdown',{clientX:x,clientY:y,bubbles:true}));c.dispatchEvent(new PointerEvent('pointerup',{clientX:x+30,clientY:y,bubbles:true}));}
   return h.events.filter(v=>v.name==='scene:picked').length};
});
const all={};let multi=0;
async function run(label){const r=await page.evaluate(()=>window.__scan());multi+=r.multi;for(const[k,v]of Object.entries(r.out))all[k]=(all[k]||0)+v;console.log(label,Object.keys(r.out).length)}
await page.evaluate(p=>window.__harness.go(p),'work');
for(const yaw of [0,-70,-110,70,110]){
 await page.evaluate(async(yaw)=>{const h=window.__harness;const f=h.scene.endFrame('work');const P=f.position,T=f.target;const arr=Array.isArray(P);
  const g=(v,i,k)=>arr?v[i]:v[k];const px=g(P,0,'x'),pz=g(P,2,'z'),dx=g(T,0,'x')-px,dz=g(T,2,'z')-pz,d=yaw*Math.PI/180;
  const nx=px+dx*Math.cos(d)-dz*Math.sin(d),nz=pz+dx*Math.sin(d)+dz*Math.cos(d);
  h.scene.setCameraPose({...f,target:arr?[nx,g(T,1,'y'),nz]:{x:nx,y:g(T,1,'y'),z:nz}});await h.scene.renderNow()},yaw);
 await run('work yaw'+yaw)}
console.log(Object.entries(all).map(([k,v])=>k+' clicks '+v).join('\n'));console.log('multi-emit',multi);
await browser.close();
