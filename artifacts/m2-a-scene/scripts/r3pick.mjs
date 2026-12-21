import { chromium } from '@playwright/test';
const B='https://localhost:5193/scene-harness.html';
const places=['court','projects','work','research','education','personal','press'];
const browser=await chromium.launch({args:['--enable-unsafe-webgpu','--ignore-gpu-blocklist','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
let multi=0,drag=0;
for(const p of places){
 const ctx=await browser.newContext({viewport:{width:1280,height:800},ignoreHTTPSErrors:true});const page=await ctx.newPage();const errs=[];page.on('pageerror',e=>errs.push(e.message));
 await page.goto(`${B}?quality=low&forceWebGL=1&place=${p}`);await page.waitForSelector('html[data-ready="1"]',{timeout:90000,state:'attached'});
 await page.evaluate(()=>{window.__scan=(drag)=>{const c=document.querySelector('canvas');const h=window.__harness;const out={};let multi=0,dn=0;
  const fire=(t,x,y)=>c.dispatchEvent(new PointerEvent(t,{clientX:x,clientY:y,bubbles:true,pointerType:'mouse'}));
  for(let y=10;y<800;y+=10)for(let x=10;x<1250;x+=10){h.events.length=0;fire('pointerdown',x,y);fire('pointerup',x+(drag?30:0),y);
   const e=h.events.filter(v=>v.name==='scene:picked');if(e.length>1)multi++;dn+=drag?e.length:0;if(!drag)for(const v of e){const k=JSON.stringify(v.payload.target);out[k]=(out[k]||0)+1}}
  return {out,multi,dn}}});
 const all={};
 for(const yaw of [0,-70,-110,70,110,180]){
  await page.evaluate(async(yaw)=>{const h=window.__harness;const f=h.scene.endFrame(h.place||new URLSearchParams(location.search).get('place'));const P=f.position,T=f.target;const arr=Array.isArray(P);
   const g=(v,i,k)=>arr?v[i]:v[k];const px=g(P,0,'x'),pz=g(P,2,'z'),dx=g(T,0,'x')-px,dz=g(T,2,'z')-pz,d=yaw*Math.PI/180;
   const nx=px+dx*Math.cos(d)-dz*Math.sin(d),nz=pz+dx*Math.sin(d)+dz*Math.cos(d);
   h.scene.setCameraPose({...f,target:arr?[nx,g(T,1,'y'),nz]:{x:nx,y:g(T,1,'y'),z:nz}});await h.scene.renderNow()},yaw);
  const r=await page.evaluate(()=>window.__scan(false));multi+=r.multi;for(const[k,v]of Object.entries(r.out))all[k]=(all[k]||0)+v;
  if(yaw===0){const d=await page.evaluate(()=>window.__scan(true));drag+=d.dn;}
 }
 console.log(p,Object.keys(all).join(' | '),'errs',errs.length);
 await ctx.close();
}
console.log('multi-emit',multi,'drag-emits',drag);
await browser.close();
