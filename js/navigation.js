(() => {
  "use strict";
  const menu = document.querySelector("#site-navigation");
  const menuButton = document.querySelector(".menu-toggle");
  const links = [...menu.querySelectorAll("a")];
  const chapters = links.map(a=>document.getElementById(a.hash.slice(1))).filter(Boolean);
  const header = document.querySelector(".masthead");
  const narrow = matchMedia("(max-width:900px)");
  function closeMenu(restore=false) {
    if (!menu.classList.contains("open")) return;
    menu.classList.remove("open");
    menuButton.setAttribute("aria-expanded","false");
    menuButton.setAttribute("aria-label","Open navigation");
    if (restore) menuButton.focus();
  }
  menuButton.addEventListener("click",()=>{
    if (menu.classList.contains("open")) return closeMenu();
    menu.classList.add("open"); menuButton.setAttribute("aria-expanded","true");
    menuButton.setAttribute("aria-label","Close navigation");
    menu.querySelector("a[aria-current]")?.focus({preventScroll:true});
  });
  document.addEventListener("keydown",e=>{if(e.key==="Escape")closeMenu(true);});
  document.addEventListener("pointerdown",e=>{if(!header.contains(e.target))closeMenu();});
  header.addEventListener("focusout",e=>{if(e.relatedTarget && !header.contains(e.relatedTarget))closeMenu();});
  narrow.addEventListener("change",()=>closeMenu());
  let pending=false;
  function update() {
    const y=header.offsetHeight+Math.min(innerHeight*.24,180);
    const current = window.innerHeight+window.scrollY>=document.documentElement.scrollHeight-3
      ? chapters.at(-1) : chapters.filter(section=>section.getBoundingClientRect().top<=y).at(-1) || chapters[0];
    links.forEach(link=>{
      if(link.hash==="#"+current?.id)link.setAttribute("aria-current","location");
      else link.removeAttribute("aria-current");
    });
    pending=false;
  }
  function schedule(){if(!pending){pending=true;requestAnimationFrame(update);}}
  document.addEventListener("click",e=>{
    const link=e.target.closest("a[href^='#']");
    if(!link || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    const id=link.hash.slice(1);
    const target=document.getElementById(id);
    if(!target)return;
    closeMenu();
    if (!target.hasAttribute("tabindex") && !target.matches("button,a,summary,input,select")) target.tabIndex=-1;
    target.focus({preventScroll:true});
    schedule();
  });
  addEventListener("scroll",schedule,{passive:true});
  addEventListener("resize",schedule,{passive:true});
  addEventListener("hashchange",()=>{closeMenu();schedule();});
  const observer = new IntersectionObserver(entries=>{
    for(const entry of entries) if(entry.isIntersecting){
      entry.target.classList.add("appeared");
      observer.unobserve(entry.target);
    }
  },{threshold:.10});
  document.querySelectorAll(".chapter h2").forEach(el=>observer.observe(el));
  update();
})();