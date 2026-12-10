(() => {
  "use strict";
  const home = document.querySelector("#home");
  const canvas = document.querySelector("#drift-field");
  const layer = home.querySelector(".celestial");
  const context = canvas.getContext("2d");
  const toggle = document.querySelector("#motion-toggle");
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  const compact = matchMedia("(max-width: 600px)");
  const finePointer = matchMedia("(pointer:fine)");
  let enabled = !reduce.matches;
  let visible = true, frame = 0, previous = 0, elapsed = 0;
  let width = 1, height = 1;
  let targetX = 0, targetY = 0, shiftX = 0, shiftY = 0;
  const stars = Array.from({length:68}, (_,i) => ({
    x: ((i * 157 + 22) % 691) / 691, y: ((i * 211 + 48) % 367) / 367,
    radius: .65 + (i % 7) * .12, phase: i * 1.62
  }));
  function dot(x, y, radius, color) {
    context.fillStyle = color;
    context.beginPath();
    context.arc(x, y, radius, 0, Math.PI * 2);
    context.fill();
  }
  function paint(t) {
    if (!context) return;
    context.clearRect(0,0,width,height);
    const count = compact.matches ? 26 : stars.length;
    for (let i=0; i<count; i++) {
      const s=stars[i];
      const x=(s.x*width+4*Math.sin(t*.06+s.phase));
      const y=(s.y*height-3*Math.cos(t*.05+s.phase));
      const brightness = .34 + .16*Math.sin(t*.54+s.phase);
      dot(x,y,s.radius, 'rgba(205,229,244,'+brightness+')');
    }
    // Trace a moving point and a short tail on the same ellipse as the printed orbit.
    const a = -.261799, cs = Math.cos(a), sn = Math.sin(a);
    const stretch = compact.matches ? 1.25 : 1;
    for (let i=0; i<(compact.matches ? 2 : 4); i++) {
      for (let j=9; j>=0; j--) {
        const angle=t*.016+i*1.55-j*.004;
        const ex=539*Math.cos(angle), ey=226*Math.sin(angle);
        const px=width*(.5+((598+ex*cs-ey*sn)/1200-.5)*stretch);
        const py=(429+ex*sn+ey*cs)/820*height;
        dot(px,py,j===0?1.65:1,'rgba(169,229,236,'+(.86-j*.08)+')');
      }
    }
  }
  function render(now) {
    if (previous && now-previous < 32) {frame=requestAnimationFrame(render);return;}
    elapsed += previous ? Math.min(now-previous,80)/1000 : 0;
    previous=now;
    shiftX+=(targetX-shiftX)*.12;
    shiftY+=(targetY-shiftY)*.12;
    layer.style.setProperty("--px",shiftX.toFixed(2)+"px");
    layer.style.setProperty("--py",shiftY.toFixed(2)+"px");
    paint(elapsed);
    frame=requestAnimationFrame(render);
  }
  function sync() {
    const running = enabled && visible && !document.hidden;
    home.dataset.animating=String(running);
    if (frame) cancelAnimationFrame(frame);
    frame=0;
    previous=0;
    if (running) frame=requestAnimationFrame(render);
    else {
      shiftX=0; shiftY=0; targetX=0; targetY=0;
      layer.style.setProperty("--px","0px"); layer.style.setProperty("--py","0px");
      paint(elapsed);
    }
  }
  function setMotion(value) {
    enabled=value;
    document.documentElement.classList.toggle("motion-disabled",!enabled);
    toggle.setAttribute("aria-pressed",String(enabled));
    toggle.querySelector("span").textContent=enabled?"Motion on":"Motion off";
    sync();
  }
  function resize() {
    width=home.clientWidth; height=home.clientHeight;
    const scale = Math.min(devicePixelRatio || 1, compact.matches ? 1.25 : 1.5);
    canvas.width=Math.round(width*scale); canvas.height=Math.round(height*scale);
    context?.setTransform(scale,0,0,scale,0,0);
    paint(elapsed);
  }
  toggle.addEventListener("click",()=>setMotion(!enabled));
  reduce.addEventListener("change",()=>setMotion(!reduce.matches));
  home.addEventListener("pointermove",e=>{
    if (!enabled || !finePointer.matches) return;
    const r=home.getBoundingClientRect();
    targetX=((e.clientX-r.left)/width-.5)*8;
    targetY=((e.clientY-r.top)/height-.5)*6;
  },{passive:true});
  home.addEventListener("pointerleave",()=>{targetX=0;targetY=0;});
  const nodes = [...home.querySelectorAll("[data-sector]")];
  const tracks = [...home.querySelectorAll("[data-orbit]")];
  const widePaths = tracks.map(path=>path.getAttribute("d"));
  // Narrow screens have a separate chart with anchors above and below the title.
  const narrowPaths = [
    "M135 310 Q188 219 235 213 T470 151","M293 218 Q396 172 523 156 T768 163",
    "M733 160 Q827 168 868 254 T925 375","M1020 400 Q983 508 878 566 T703 647",
    "M941 561 Q798 639 619 652 T379 642","M164 540 Q199 589 300 631 T581 672"
  ];
  function updateChart(){tracks.forEach((p,i)=>p.setAttribute("d",compact.matches?narrowPaths[i]:widePaths[i]));}
  function light(id) {tracks.forEach(p=>p.classList.toggle("lit",p.dataset.orbit===id));}
  for (const node of nodes) {
    node.addEventListener("pointerenter",()=>light(node.dataset.sector));
    node.addEventListener("pointerleave",()=>light(document.activeElement?.dataset.sector));
    node.addEventListener("focus",()=>light(node.dataset.sector));
    node.addEventListener("blur",()=>light(null));
  }
  compact.addEventListener("change",updateChart); updateChart();
  new ResizeObserver(resize).observe(home); resize();
  new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;sync();}).observe(home);
  document.addEventListener("visibilitychange",sync);
  setMotion(enabled);
})();