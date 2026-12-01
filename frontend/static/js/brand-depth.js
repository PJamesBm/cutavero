/* Pointer-responsive stage, independent of floating keyframes. */
(() => {
  for (const stage of document.querySelectorAll('[data-brand-stage]')) {
    let pending=0, x=0, y=0;
    function draw(){pending=0;stage.style.setProperty('--cbd-x',x.toFixed(2)+'deg');stage.style.setProperty('--cbd-y',y.toFixed(2)+'deg');}
    function schedule(){if(!pending)pending=requestAnimationFrame(draw);}
    stage.addEventListener('pointermove',e=>{if(e.pointerType==='touch')return;const r=stage.getBoundingClientRect();if(!r.width||!r.height)return;y=Math.max(-15,Math.min(15,((e.clientX-r.left)/r.width-.5)*30));x=Math.max(-12,Math.min(12,-((e.clientY-r.top)/r.height-.5)*24));schedule();},{passive:true});
    stage.addEventListener('pointerleave',()=>{x=0;y=0;schedule();});
  }
})();