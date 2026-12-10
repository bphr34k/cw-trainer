/* CW Trainer: app
   Builds nav from TABS, routes on hash change. Load last. */
$('#nav').innerHTML=TABS.sort((a,b)=>a.order-b.order).map(t=>`<a href="#${t.id}">${esc(t.label)}</a>`).join('');
function route(){teardown();const h=(location.hash||'#warmups').slice(1);const [v,a]=h.split('-');
  document.querySelectorAll('#nav a').forEach(x=>x.classList.toggle('on',x.getAttribute('href')==='#'+(v==='lesson'?'lessons':v)));
  $('#view').innerHTML=v==='lesson'?V.lesson(+a):(V[v]||V.warmups)();
  if(v==='settings')setTimeout(()=>{for(const[id,w]of[['#pd','dit'],['#ph','dah']]){const b=$(id);b.onpointerdown=e=>{e.preventDefault();b.setPointerCapture(e.pointerId);paddle(w,true)};b.onpointerup=b.onpointercancel=()=>paddle(w,false)}});
  scrollTo(0,0)}
addEventListener('hashchange',route);addEventListener('pointerdown',()=>A(),{once:true});
kinfo();route();
