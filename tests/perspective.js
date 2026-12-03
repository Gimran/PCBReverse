const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const path=require('node:path');
(async()=>{
  const b=await chromium.launch({channel:'chrome'});
  try{
    const p=await b.newPage({viewport:{width:1500,height:950}}),errors=[];
    p.on('pageerror',e=>errors.push(e.message));
    await p.goto(pathToFileURL(path.resolve(__dirname,'../index.html')).href+'?nodemo');
    await p.waitForFunction(()=>typeof booted!=='undefined'&&booted);
    const result=await p.evaluate(()=>{
      const l=sel_(); l.w=400;l.h=300;l.x=l.y=0;l.scale=l.sx=l.sy=1;l.rot=0;l.H=null;l.fh=l.fv=false;
      view={x:0,y:0,z:1,rot:27,fh:true,fv:false};clickMode='move';xfMode='scale';applyAll();sync();
      const event=(type,q)=>{const r=vp.getBoundingClientRect();vp.dispatchEvent(new PointerEvent(type,{bubbles:true,button:0,pointerId:1,clientX:r.left+q.x,clientY:r.top+q.y}));};
      // Avoid native capture for synthetic events in this isolated page.
      vp.setPointerCapture=()=>{};
      const click=()=>{const q=screenOf(worldOf(l,{x:160,y:120}));event('pointerdown',q);event('pointerup',q);};
      click();if(xfMode!=='rot')throw Error('Scale to rotation');click();if(xfMode!=='persp')throw Error('Rotation to perspective');
      const before=layerCorners(l).map(v=>worldOf(l,v)),q=layerBox(l).q[0],end={x:q.x+40,y:q.y+25};
      histReset();event('pointerdown',q);event('pointermove',end);event('pointerup',end);
      if(!l.H)throw Error('No homography');
      const now=layerCorners(l).map(v=>worldOf(l,v)),screen=layerBox(l).q[0];
      if(Math.hypot(screen.x-end.x,screen.y-end.y)>1e-5)throw Error('Corner does not follow cursor');
      for(let i=1;i<4;i++)if(Math.hypot(now[i].x-before[i].x,now[i].y-before[i].y)>1e-5)throw Error('Other corner moved');
      const H=l.H.slice(),bad=now.map(v=>({...v}));bad[0]={...now[2]};
      if(setLayerQuad(l,bad)||JSON.stringify(H)!==JSON.stringify(l.H))throw Error('Degenerate quad accepted');
      if($('moveBtn').disabled)throw Error('Warped layer cannot be edited');
      if(JSON.stringify(snapshot().layers.find(v=>v.id===l.id).H)!==JSON.stringify(H))throw Error('H missing from snapshot');
      saveNow(true);undo();if(sel_().H)throw Error('Undo failed');redo();if(!sel_().H)throw Error('Redo failed');
      click();if(xfMode!=='scale')throw Error('Perspective to scale');
      const box=layerBox(sel_()),pivot=box.P,c=box.q[1];
      event('pointerdown',c);event('pointermove',{x:pivot.x+(c.x-pivot.x)*1.1,y:pivot.y+(c.y-pivot.y)*1.1});event('pointerup',c);
      if(!sel_().H.every(Number.isFinite))throw Error('Scale after perspective failed');
      return true;
    });
    assert.ok(result);assert.deepEqual(errors,[]);
    console.log('OK perspective: mode cycle, mirrored/rotated drag, fixed other corners, degenerate rejection, snapshot, undo/redo, scale after warp');
  }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
