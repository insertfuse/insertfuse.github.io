// Sample the boundary of each real insertion mask, in the same crop as its result.
const hero = document.querySelector('.hero');
const world = hero.querySelector('.world');
const shot = hero.querySelector('.shot');
const result = hero.querySelector('#result');
const mask = hero.querySelector('#mask');
const canvas = hero.querySelector('canvas');
const brush = canvas.getContext('2d');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const controls = [...hero.querySelectorAll('[data-scene]')];
const reveal = hero.querySelector('.reveal');
const motion = hero.querySelector('#motion');
const point = {x:-500, y:-500};
let width, height, crop, stencil, edge = [], dust = [];
let paused = reduced.matches, visible = true, request, clock = 0, last = 0;
let active = 0, loadId = 0, from = 0, target = 0, start = -5000;
const clamp = n => Math.max(0,Math.min(n,1));
const smooth = n => n*n*(3-2*n);
const random = Math.random;

function layout() {
  const box = shot.getBoundingClientRect();
  const parent = world.getBoundingClientRect();
  width = parent.width;
  height = parent.height;
  const density = Math.min(devicePixelRatio, 1.65);
  canvas.width = width*density;
  canvas.height = height*density;
  brush.setTransform(density,0,0,density,0,0);
  crop = {x:box.left-parent.left, y:box.top-parent.top, size:box.width};
  dust = [];
  if (!stencil || location.protocol === "file:") return;
  const tmp = document.createElement('canvas');
  const side = tmp.width = tmp.height = 440;
  const ctx = tmp.getContext('2d');
  const h = side * stencil.height / stencil.width;
  const alignment = parseFloat(getComputedStyle(result).objectPosition.split(' ')[1])/100;
  ctx.drawImage(stencil,0,(side-h)*alignment,side,h);
  const pixels = ctx.getImageData(0,0,side,side).data;
  edge = [];
  for (let i=side+1;i<side*(side-1)-1;i++) {
    if (pixels[i*4]<128 || i%side===0 || i%side===side-1) continue;
    const dx = pixels[(i-1)*4]-pixels[(i+1)*4];
    const dy = pixels[(i-side)*4]-pixels[(i+side)*4];
    const len = Math.hypot(dx,dy);
    if (len < 108) continue;
    const x = crop.x + i%side/side*crop.size;
    const y = crop.y + Math.floor(i/side)/side*crop.size;
    if (y>height || y<crop.y+4) continue;
    edge.push({x,y,nx:dx/len,ny:dy/len});
  }
  if(edge.length) {
    const amount = Math.min(4500,Math.floor(width*3.5));
    for(let i=0;i<amount;i++){
      const anchor=edge[Math.floor(random()*edge.length)];
      dust.push({...anchor, seed:random(), rate:.06+random()*.13, size:.26+random()**3*1.35,
        spread:random()**2, angle:random()*Math.PI*2});
    }
  }
  draw(0);
}

function progress() {
  const t = smooth(clamp((clock-start)/1550));
  return from+(target-from)*t;
}

function setInput(show, intro=false) {
  from = intro ? .96 : progress();
  target = Number(show);
  if(paused) from=target;
  start=clock;
  reveal.setAttribute('aria-pressed',show);
  reveal.setAttribute('aria-label',show?'Show insertion result':'Show masked scene');
  reveal.querySelector('.reveal-label').textContent=show?'Show result':'Show mask';
  draw(0);
}

// Re-use a small radial texture for the brightest grains.
const glow = document.createElement('canvas');
glow.width = glow.height = 48;
const g = glow.getContext('2d');
const light = g.createRadialGradient(24,24,0,24,24,24);
light.addColorStop(0,'#fff6cd');
light.addColorStop(.1,'#ffda85dd');
light.addColorStop(.35,'#ff922a60');
light.addColorStop(1,'#ff6d0000');
g.fillStyle=light;
g.fillRect(0,0,48,48);

function draw(dt) {
  if (!crop) return;
  clock+=dt;
  const t=clock/1000, p=progress();
  const wave=1-p, split=crop.y+wave*crop.size;
  const scan=p>0&&p<1;
  mask.style.opacity=p===0?'0':'1';
  mask.style.clipPath=scan?'inset('+wave*100+'% 0 0)':'none';
  brush.clearRect(0,0,width,height);
  if (!dust.length) return;
  brush.globalCompositeOperation='lighter';
  brush.fillStyle='#ffcc78';
  const drift=Math.min(width,height);
  for(let i=0;i<dust.length;i++){
    const a=dust[i], phase=(a.seed+t*a.rate)%1;
    const pulse=.5+.5*Math.sin(a.angle*5+t*3);
    const wind=phase*phase*(.04+.39*a.spread)*drift;
    const x=a.x+wind*(a.nx*.6+Math.cos(a.angle)*.8-.35)+Math.sin(t+7*phase+a.angle)*phase*37;
    const y=a.y+wind*(a.ny*.35+Math.sin(a.angle)*.62-.43);
    if(x<0||x>width||y<0||y>height)continue;
    const near=clamp(1-((x-point.x)**2+(y-point.y)**2)/23000);
    const flare=scan?clamp(1-Math.abs(y-split)/100):0;
    const alpha=(width<=800?clamp((height*.63-y)/(.16*height)):1)*(1-phase)*(.32+.63*pulse+near+flare)*clamp((height-y)/(height*.23));
    const r=a.size*(.63+phase+near+flare);
    const px=x+(x-point.x)*near*.52,py=y+(y-point.y)*near*.52;
    brush.globalAlpha=clamp(alpha);
    if(a.size>1.28||flare>.5)brush.drawImage(glow,px-6*r,py-6*r,12*r,12*r);
    brush.fillRect(px,py,r,r);
  }
  // A low, wind-bent trail curls into the subject from the page edge.
  for(let i=0;i<(width<=800?340:870);i++){
    const a=dust[i%dust.length], u=(a.seed+t*.046)%1;
    const small=width<=800;
    const x=width*(small?-.12+.60*u:.23+.48*u);
    const y=height*((small?.76:.95)-(small?.09:.32)*u+(small?.032:.054)*Math.sin(u*6.4+t*.62)+(.022+.12*(1-u))*a.spread*Math.sin(a.angle+t*.5));
    const r=.5+a.size*(.75+.6*Math.sin(a.angle+t*2));
    brush.globalAlpha=.52*Math.sin(Math.PI*u)*(.6+.4*Math.sin(t*3+a.angle));
    brush.drawImage(glow,x-r*6,y-r*6,r*12,r*12);
  }
  brush.globalAlpha=1;
  brush.globalCompositeOperation='source-over';
}

function loop(now) {
  request=0;
  if(paused||!visible||document.hidden)return;
  if(now-last>30){
    draw(Math.min(80,now-last));
    last=now;
  }
  request=requestAnimationFrame(loop);
}
function resume(){
  if(!request&&!paused&&visible&&!document.hidden) request=requestAnimationFrame(loop);
}
function setPaused(stop){
  paused=stop;
  motion.setAttribute('aria-label',stop?'Play animation':'Pause animation');
  motion.querySelector('path').setAttribute('d',stop?'M6 4l10 6-10 6z':'M7 5v10M13 5v10');
  if(stop){from=target;draw(0)}
  else resume();
}
async function choose(index){
  const id=++loadId;
  const button=controls[index], key=button.dataset.scene;
  const [photo,source,ref,shape]=['result.webp','source.webp','ref.webp','mask.png'].map(name=>{
    const img=new Image();
    img.src='static/gallery/'+key+'-'+name;
    return img;
  });
  try {
    await Promise.all([photo.decode(),source.decode(),ref.decode(),shape.decode().catch(()=>{})]);
  } catch {
    return; // Keep the last complete scene if a photo is unavailable.
  }
  if(id!==loadId)return;
  active=index;
  world.dataset.key=key;
  world.style.setProperty('--photo','url('+photo.src+')');
  result.src=photo.src;
  result.alt=button.getAttribute('aria-label');
  mask.src=source.src;
  reveal.querySelector('img').src=ref.src;
  controls.forEach(b=>b.setAttribute('aria-pressed',b===button));
  hero.querySelector('#scene-name').textContent=document.querySelector('[data-key="'+key+'"].work').dataset.category;
  hero.querySelector('#scene-index').textContent='0'+(index+1);
  stencil=shape.naturalWidth?shape:null;
  layout();
  setInput(false,true);
  resume();
}
controls.forEach((btn,i)=>btn.onclick=()=>choose(i));
motion.onclick=()=>setPaused(!paused);
reveal.onclick=()=>setInput(!target);
hero.addEventListener('keydown',e=>{
  if(!['ArrowLeft','ArrowRight'].includes(e.key))return;
  e.preventDefault();
  const n=(active+(e.key==='ArrowRight'?1:-1)+controls.length)%controls.length;
  choose(n);
  controls[n].focus({preventScroll:true});
});
hero.onpointermove=e=>{
  const box=hero.getBoundingClientRect();
  point.x=e.clientX-box.left;
  point.y=e.clientY-box.top;
};
hero.onpointerleave=()=>point.x=-500;
new ResizeObserver(layout).observe(world);
new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;resume()}).observe(world);
document.addEventListener('visibilitychange',resume);
reduced.addEventListener('change',()=>setPaused(reduced.matches));
setPaused(paused);
choose(0);
