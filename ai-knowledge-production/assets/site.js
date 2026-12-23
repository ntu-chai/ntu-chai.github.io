/* Shared navigation. No analytics, storage, or network requests. */
(() => {
  const active = document.querySelector('.course-nav [aria-current="page"]');
  if (active && matchMedia('(max-width: 640px)').matches) {
    const nav = active.parentElement;
    nav.scrollLeft = Math.max(0, active.offsetLeft - nav.clientWidth/2 + active.offsetWidth/2);
  }
  const toc = [...document.querySelectorAll('.nav a[href^="#"]')];
  const pairs = toc.map(a => [a, document.getElementById(a.hash.slice(1))]).filter(x=>x[1]);
  if (!pairs.length) return;
  let queued=false;
  const mark=()=> {
    queued=false;
    const line=(document.querySelector('.site-header')?.offsetHeight||0)+60;
    let current=pairs[0];
    for(const pair of pairs) if(pair[1].getBoundingClientRect().top<=line) current=pair;
    for(const [a] of pairs) a===current[0]?a.setAttribute('aria-current','location'):a.removeAttribute('aria-current');
  };
  addEventListener('scroll',()=>{if(!queued){queued=true;requestAnimationFrame(mark)}},{passive:true});
  addEventListener('resize',mark);mark();
})();
