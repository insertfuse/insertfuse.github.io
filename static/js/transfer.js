// Each grain starts at a pixel in the segmented reference and ends within
// the target mask. The two endpoints are the paper's original example.
(() => {
  const stage = document.querySelector('#transfer');
  const frame = stage.querySelector('.transfer-frame');
  const canvas = frame.querySelector('canvas');
  const ctx = canvas.getContext('2d');
  const jacket = stage.querySelector('.jacket');
  const scene = stage.querySelector('.model');
  const blank = stage.querySelector('.blank');
  const slider = stage.querySelector('input');
  const mask = new Image();
  mask.src = 'static/gallery/puffer-mask.png';
  const manual = matchMedia('(prefers-reduced-motion: reduce), (max-height:540px)');
  const cap = v => Math.max(0,Math.min(v,1));
  const ease = v => v*v*(3-2*v);
  let width, height, running = false;
  const paths = [];
  const colors = ['#ffe1a9','#f7fbff','#d6eaff','#a1d3ff','#8fb6df','#6792ba'];
  function sample(image, isMask) {
    const grid = document.createElement('canvas');
    const w = grid.width = 150;
    const h = grid.height = Math.round(w*image.naturalHeight/image.naturalWidth);
    const context = grid.getContext('2d');
    context.drawImage(image,0,0,w,h);
    const pixels = context.getImageData(0,0,w,h).data;
    const points = [];
    for(let i=0;i<pixels.length;i+=4) {
      if (pixels[i+(isMask?0:3)]<128) continue;
      points.push({x:(i/4%w)/w-.5, y:Math.floor(i/4/w)/h-.5, color:pixels[i]});
    }
    return points;
  }
  function resize() {
    width = frame.clientWidth;
    height = frame.clientHeight;
    const dpr=Math.min(devicePixelRatio,1.5);
    canvas.width=width*dpr;
    canvas.height=height*dpr;
    ctx.setTransform(dpr,0,0,dpr,0,0);
    const rect=frame.getBoundingClientRect();
    const middle=scene.getBoundingClientRect();
    if (location.protocol === "file:") {
      paint(1);
      return;
    }
    const {offsetWidth:w, offsetHeight:h, offsetLeft:left, offsetTop:top} = jacket;
    const start = sample(jacket,false);
    const end = sample(mask,true);
    const count = width<700?5600:13000;
    paths.length=0;
    const angle=-Math.PI/20;
    for(let i=0;i<count;i++){
      const a=start[Math.floor(i/count*start.length)];
      const b=end[Math.floor(i/count*end.length)];
      const x=a.x*w;
      const y=a.y*h;
      paths.push({
        sx: left+Math.cos(angle)*x-Math.sin(angle)*y,
        sy: top+h/2+Math.cos(angle)*y+Math.sin(angle)*x,
        tx: middle.left-rect.left+(b.x+.5)*middle.width,
        ty: middle.top-rect.top+(b.y+.5)*middle.height,
        offset: .21*Math.random()+.12*(.5-a.x)+.08*(.5+a.y),
        bend: (Math.random()-.5)*height*.20,
        r: .7+Math.random()*1.95,
        color: Math.random()<.1?0:Math.max(1,Math.min(5,6-Math.floor(a.color/44)))
      });
    }
    paths.sort((a,b)=>a.color-b.color);
    if(manual.matches) paint(1); else scroll();
  }
  function paint(t) {
    slider.value=Math.round(t*100);
    slider.style.setProperty('--t',slider.value+'%');
    const finish=ease(cap((t-.66)/.24));
    jacket.style.opacity=1-.75*ease(cap((t-.06)/.32))+.75*finish;
    blank.style.opacity=finish===1?0:1;
    blank.style.clipPath='inset(0 0 0 '+finish*100+'%)';
    ctx.clearRect(0,0,width,height);
    if (t<=0 || t>=.92) return;
    let color=-1;
    for(const dot of paths) {
      const u=cap((t-dot.offset)/.52);
      if (u<=0 || u>=1) continue;
      const v=ease(u);
      const arch=Math.sin(u*Math.PI);
      const x=dot.sx+(dot.tx-dot.sx)*v;
      const y0=dot.sy+(dot.ty-dot.sy)*v;
      const y=y0+arch*(dot.bend+(height*.59-y0)*.82+height*.078*Math.cos(u*6+dot.offset*3));
      if(color!==dot.color) ctx.fillStyle=colors[color=dot.color];
      ctx.globalAlpha=arch*(1-finish);
      ctx.fillRect(x,y,dot.r,dot.r);
    }
  }
  function scroll() {
    running=false;
    if(manual.matches)return;
    const rect=stage.getBoundingClientRect();
    if(rect.bottom<0||rect.top>innerHeight)return;
    paint(cap(-rect.top/(rect.height-height)));
  }
  function update(){
    if(!running){running=true;requestAnimationFrame(scroll)}
  }
  slider.oninput=()=>{
    const t=Number(slider.value)/100;
    if(!manual.matches)window.scrollTo(0,window.scrollY+stage.getBoundingClientRect().top+t*(stage.offsetHeight-height));
    paint(t);
  };
  Promise.all([jacket,mask,...scene.querySelectorAll('img')].map(i=>i.decode())).then(()=>{
    new ResizeObserver(resize).observe(frame);
    addEventListener('scroll',update,{passive:true});
    manual.addEventListener('change',resize);
  }).catch(()=>{stage.hidden=true});
})();
