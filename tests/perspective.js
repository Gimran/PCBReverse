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
      const grid=()=>[...marks.querySelectorAll('[data-perspective-grid]')].map(e=>e.outerHTML).join('');
      const guides=()=>[...marks.querySelectorAll('[data-perspective-guide]')];
      const guidePositions=()=>guides().map(e=>e.outerHTML).join('');
      const gridBefore=grid();
      if(!gridBefore||guides().length!==4)throw Error('Missing perspective overlays');
      const first=guides()[0], start={x:+first.getAttribute('x1'),y:8}, moved={x:start.x+24,y:8};
      event('pointerdown',start);event('pointermove',moved);event('pointerup',moved);
      if(Math.abs(+guides()[0].getAttribute('x1')-moved.x)>1e-5||l.H||grid()!==gridBefore)
        throw Error('Dragging a guide should move only the guide');
      const guidesBefore=guidePositions();
      const before=layerCorners(l).map(v=>worldOf(l,v)),q=layerBox(l).q[0],end={x:q.x+40,y:q.y+25};
      histReset();event('pointerdown',q);event('pointermove',end);event('pointerup',end);
      if(!l.H)throw Error('No homography');
      if(grid()===gridBefore||guidePositions()!==guidesBefore)throw Error('Grid should follow warp and guides stay fixed');
      const now=layerCorners(l).map(v=>worldOf(l,v)),screen=layerBox(l).q[0];
      if(Math.hypot(screen.x-end.x,screen.y-end.y)>1e-5)throw Error('Corner does not follow cursor');
      for(let i=1;i<4;i++)if(Math.hypot(now[i].x-before[i].x,now[i].y-before[i].y)>1e-5)throw Error('Other corner moved');
      const H=l.H.slice(),bad=now.map(v=>({...v}));bad[0]={...now[2]};
      if(setLayerQuad(l,bad)||JSON.stringify(H)!==JSON.stringify(l.H))throw Error('Degenerate quad accepted');
      if($('moveBtn').disabled)throw Error('Warped layer cannot be edited');
      if(JSON.stringify(snapshot().layers.find(v=>v.id===l.id).H)!==JSON.stringify(H))throw Error('H missing from snapshot');
      saveNow(true);undo();if(sel_().H)throw Error('Undo failed');redo();if(!sel_().H)throw Error('Redo failed');
      click();if(xfMode!=='scale')throw Error('Perspective to scale');
      if(grid()||guides().length)throw Error('Perspective overlays leaked into scale mode');
      const box=layerBox(sel_()),pivot=box.P,c=box.q[1];
      event('pointerdown',c);event('pointermove',{x:pivot.x+(c.x-pivot.x)*1.1,y:pivot.y+(c.y-pivot.y)*1.1});event('pointerup',c);
      if(!sel_().H.every(Number.isFinite))throw Error('Scale after perspective failed');
      const layer=sel_(), warp=JSON.stringify(layer.H);
      clickMode='crop';drawMarks();
      const crop=cropScreenRect(layer);
      const handle=cropHandles(crop)[0].p, endCrop={x:handle.x+40,y:handle.y+30};
      event('pointerdown',handle);event('pointermove',endCrop);event('pointerup',endCrop);
      if(!layer.crop?.quad||!layer.el.style.clipPath.startsWith('polygon(')||JSON.stringify(layer.H)!==warp)
        throw Error('Cropped warped image should use its polygon mask without changing the warp');
      const near=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)<1e-5;
      const expected=rectPoints({...crop,x0:endCrop.x,y0:endCrop.y});
      if(!layerBox(layer).q.every((p,i)=>near(p,expected[i])))throw Error('Transform frame does not follow rectangular crop');
      if(!cropHandles(cropScreenRect(layer)).slice(0,4).every((h,i)=>near(h.p,expected[i])))
        throw Error('Crop handles are not rectangular after perspective');
      clickMode='move';xfMode='persp';drawMarks();
      const movedCrop={x:endCrop.x+12,y:endCrop.y+10};
      event('pointerdown',endCrop);event('pointermove',movedCrop);event('pointerup',movedCrop);
      if(!near(layerBox(layer).q[0],movedCrop)||!layerBox(layer).q.slice(1).every((p,i)=>near(p,expected[i+1])))
        throw Error('Perspective does not use crop corners as handles');
      layer.H=null;layer.crop={x0:60,y0:40,x1:320,y1:250};applyLayer(layer);
      const oldCropFrame=rectPoints(layer.crop).map(p=>screenOf(worldOf(layer,p)));
      if(!layerBox(layer).q.every((p,i)=>near(p,oldCropFrame[i]))||!layer.el.style.clipPath.startsWith('inset('))
        throw Error('Legacy crop not preserved');
      return true;
    });
    assert.ok(result);assert.deepEqual(errors,[]);
    console.log('OK perspective, guides, undo/redo, rectangular crop after warp, transform around crop, legacy crop');
  }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
