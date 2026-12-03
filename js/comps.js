/* ---------- components ---------- */
function compCorners(c){
  const g=PKG[c.size], k=mmScale||1;
  const hl=g.L/2*k, hw=g.W/2*k, t=g.T*k;
  const a=(c.rot||0)*Math.PI/180, co=Math.cos(a), si=Math.sin(a);
  const put=(u,v)=>({x:c.x+u*co-v*si, y:c.y+u*si+v*co});
  return {
    body:[put(-hl,-hw),put(hl,-hw),put(hl,hw),put(-hl,hw)],
    p1:[put(-hl,-hw),put(-hl+t,-hw),put(-hl+t,hw),put(-hl,hw)],
    p2:[put(hl-t,-hw),put(hl,-hw),put(hl,hw),put(hl-t,hw)],
    centre:{x:c.x,y:c.y}
  };
}
/* manual transform (mode M): click cycles scale / rotate / perspective handles,
   ⊕ = pivot for both (image px of the layer, runtime, default centre, drag to move, double-click resets) */
let xfMode='scale';
const pivotImg=l=>l.piv||midpoint(visibleLayerCorners(l)[0],visibleLayerCorners(l)[2]);
const evXY=e=>{ const r=vp.getBoundingClientRect(); return {x:e.clientX-r.left,y:e.clientY-r.top}; };
const lerpPoint=(a,b,t)=>({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t});
const midpoint=(a,b)=>lerpPoint(a,b,.5);
function layerBox(l){
  const q=visibleLayerCorners(l).map(p=>screenOf(worldOf(l,p)));
  const e=q.map((p,i)=>({a:i%2?'sx':'sy',p:midpoint(p,q[(i+1)%4])}));
  return {q, e, P:screenOf(worldOf(l,pivotImg(l)))};
}
const rectPoints=({x0,y0,x1,y1})=>[{x:x0,y:y0},{x:x1,y:y0},{x:x1,y:y1},{x:x0,y:y1}];
const layerCorners=l=>rectPoints({x0:0,y0:0,x1:l.w,y1:l.h});
const visibleLayerCorners=l=>l.crop?.quad||(l.crop?rectPoints(l.crop):layerCorners(l));
/* Reject folded/degenerate quads: they put the projective horizon inside the image. */
function setLayerQuad(l,q,source=layerCorners(l)){
  const cross=q.map((a,i)=>{const b=q[(i+1)%4],c=q[(i+2)%4];return (b.x-a.x)*(c.y-b.y)-(b.y-a.y)*(c.x-b.x);});
  if(!cross.every(v=>v>1e-4)&&!cross.every(v=>v< -1e-4)) return false;
  const f=fitTransform(source,q,{model:'persp'});
  if(!f||!f.H.every(Number.isFinite)||!layerCorners(l).every(p=>1+f.H[6]*p.x+f.H[7]*p.y>1e-6)) return false;
  l.H=f.H; return true;
}
function drawPivot(P){
  const g=(a)=>marks.appendChild(svg(a[0],a[1]));
  g(['circle',{cx:P.x,cy:P.y,r:6,fill:'none',stroke:'#000','stroke-width':3,opacity:.6}]);
  g(['circle',{cx:P.x,cy:P.y,r:6,fill:'none',stroke:'#fff','stroke-width':1.2}]);
  g(['path',{d:`M${P.x-10} ${P.y}H${P.x+10}M${P.x} ${P.y-10}V${P.y+10}`,stroke:'#000','stroke-width':3,opacity:.6}]);
  g(['path',{d:`M${P.x-10} ${P.y}H${P.x+10}M${P.x} ${P.y-10}V${P.y+10}`,stroke:'#fff','stroke-width':1}]);
}
function frame(q,dash){ const pts=q.map(p=>p.x+','+p.y).join(' ');
  marks.appendChild(svg('polygon',{points:pts,fill:'none',stroke:'#000',opacity:.5,'stroke-width':3}));
  marks.appendChild(svg('polygon',{points:pts,fill:'none',stroke:'#fff','stroke-width':1,'stroke-dasharray':dash||'6 4'})); }
/* Screen guides stay straight and fixed while the image is warped. */
const perspectiveGuides=[
  {axis:'x',at:.25,end:0},{axis:'x',at:.75,end:1},
  {axis:'y',at:.25,end:0},{axis:'y',at:.75,end:1}
];
function guideGeometry(g){
  const w=vp.clientWidth, h=vp.clientHeight;
  const vertical=g.axis==='x', length=vertical?w:h;
  const pos=8+g.at*Math.max(0,length-16);
  return vertical
    ?{x1:pos,y1:0,x2:pos,y2:h,x:pos,y:g.end?h-8:8}
    :{x1:0,y1:pos,x2:w,y2:pos,x:g.end?w-8:8,y:pos};
}
function hitPerspectiveGuide(e){
  if(xfMode!=='persp'||!sel_()) return null;
  const m=evXY(e);
  return perspectiveGuides.find(g=>{const p=guideGeometry(g);return Math.hypot(m.x-p.x,m.y-p.y)<=9;})||null;
}
function drawPerspectiveGrid(l){
  const [a,b,c,d]=visibleLayerCorners(l);
  const segment=(a,b)=>{
    const p=screenOf(worldOf(l,a)), q=screenOf(worldOf(l,b));
    marks.appendChild(svg('line',{x1:p.x,y1:p.y,x2:q.x,y2:q.y,stroke:'#000','stroke-width':2,opacity:.35}));
    marks.appendChild(svg('line',{x1:p.x,y1:p.y,x2:q.x,y2:q.y,stroke:'#fff','stroke-width':1,opacity:.55,'data-perspective-grid':''}));
  };
  for(let i=1;i<8;i++){
    const t=i/8;
    segment(lerpPoint(a,b,t),lerpPoint(d,c,t)); segment(lerpPoint(a,d,t),lerpPoint(b,c,t));
  }
}
function drawPerspectiveGuides(){
  for(const g of perspectiveGuides){
    const {x,y,...line}=guideGeometry(g);
    marks.appendChild(svg('line',{...line,stroke:'#000','stroke-width':3,opacity:.55}));
    marks.appendChild(svg('line',{...line,stroke:'#63e6ff','stroke-width':1.4,'stroke-dasharray':'7 4','data-perspective-guide':''}));
    marks.appendChild(svg('rect',{x:x-5,y:y-5,width:10,height:10,rx:2,fill:'#63e6ff',stroke:'#000'}));
  }
}
function drawLayerBox(){
  const l=sel_(); if(!l) return;
  if(xfMode==='persp'){drawPerspectiveGrid(l);drawPerspectiveGuides();}
  const b=layerBox(l); frame(b.q);
  if(xfMode==='scale'){
    b.q.forEach(p=>marks.appendChild(svg('rect',{x:p.x-5,y:p.y-5,width:10,height:10,fill:'#fff',stroke:'#000','stroke-width':1})));
    b.e.forEach(({p})=>marks.appendChild(svg('rect',{x:p.x-4,y:p.y-4,width:8,height:8,fill:'#fff',stroke:'#000','stroke-width':1}))); }
  else if(xfMode==='persp') b.q.forEach(p=>marks.appendChild(svg('polygon',{points:`${p.x},${p.y-7} ${p.x+7},${p.y} ${p.x},${p.y+7} ${p.x-7},${p.y}`,fill:'#ffd166',stroke:'#000','stroke-width':1})));
  else b.q.forEach(p=>{ /* curved-arrow rotation handles at the corners */
    const t=svg('text',{x:p.x,y:p.y,fill:'#fff',stroke:'#000','stroke-width':3,'paint-order':'stroke','font-size':18,
      'font-weight':700,'text-anchor':'middle','dominant-baseline':'central'}); t.textContent='↻'; marks.appendChild(t); });
  if(xfMode!=='persp') drawPivot(b.P);
}
function hitLayerBox(e){ /* -> 'piv' | 'scale' | 'sx' | 'sy' | 'rot' | 'in' | null */
  const l=sel_(); if(!l) return null;
  const m=evXY(e), b=layerBox(l);
  if(xfMode!=='persp'&&Math.hypot(m.x-b.P.x,m.y-b.P.y)<=9) return 'piv';
  const corner=b.q.findIndex(p=>Math.hypot(m.x-p.x,m.y-p.y)<=10);
  if(corner>=0) return xfMode==='persp'?'corner'+corner:xfMode==='scale'?'scale':'rot';
  if(xfMode==='scale'){ const h=b.e.find(({p})=>Math.hypot(m.x-p.x,m.y-p.y)<=9); if(h) return h.a; }
  const sides=b.q.map((a,i)=>{const c=b.q[(i+1)%4];return (c.x-a.x)*(m.y-a.y)-(c.y-a.y)*(m.x-a.x);});
  return sides.every(v=>v>=0)||sides.every(v=>v<=0)?'in':null;
}
/* Crop is edited as a screen rectangle, then stored in image coordinates. */
const pointBounds=q=>({x0:Math.min(...q.map(p=>p.x)),y0:Math.min(...q.map(p=>p.y)),
  x1:Math.max(...q.map(p=>p.x)),y1:Math.max(...q.map(p=>p.y))});
const cropRect=l=>pointBounds(visibleLayerCorners(l));
const cropScreenRect=(l,full=false)=>pointBounds((full?layerCorners(l):visibleLayerCorners(l)).map(p=>screenOf(worldOf(l,p))));
const CROPH=[['x0','y0'],['x1','y0'],['x1','y1'],['x0','y1'],[null,'y0'],['x1',null],[null,'y1'],['x0',null]];
function cropHandles(c){ const mx=(c.x0+c.x1)/2, my=(c.y0+c.y1)/2;
  return CROPH.map(([ex,ey])=>({ex,ey,p:{x:ex?c[ex]:mx,y:ey?c[ey]:my}})); }
function drawCropBox(){
  const l=sel_(); if(!l) return;
  const full=[{x:0,y:0},{x:l.w,y:0},{x:l.w,y:l.h},{x:0,y:l.h}].map(p=>screenOf(worldOf(l,p)));
  marks.appendChild(svg('polygon',{points:full.map(p=>p.x+','+p.y).join(' '),fill:'none',stroke:'#fff',
    'stroke-width':1,'stroke-dasharray':'2 4',opacity:.6}));
  const c=cropScreenRect(l); frame(rectPoints(c),'none');
  cropHandles(c).forEach(h=>marks.appendChild(svg('rect',{x:h.p.x-4.5,y:h.p.y-4.5,width:9,height:9,
    fill:'#000',stroke:'#fff','stroke-width':1.2})));
}
function hitCropBox(e){ const l=sel_(); if(!l) return null;
  const m=evXY(e), c=cropScreenRect(l);
  const h=cropHandles(c).find(h=>Math.hypot(m.x-h.p.x,m.y-h.p.y)<=9); if(h) return h;
  return (m.x>=c.x0&&m.x<=c.x1&&m.y>=c.y0&&m.y<=c.y1)?{ex:'in'}:null; }
