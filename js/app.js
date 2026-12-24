/* CW Trainer: app
   Builds nav from TABS, routes on hash change. Load last. */
$('#nav').innerHTML=TABS.sort((a,b)=>a.order-b.order).map(t=>`<a href="#${t.id}">${esc(t.label)}</a>`).join('');
function route(){teardown();const h=(location.hash||'#lessons').slice(1);const [v,a]=h.split('-');
  document.querySelectorAll('#nav a').forEach(x=>x.classList.toggle('on',x.getAttribute('href')==='#'+(v==='lesson'?'lessons':v)));
  $('#view').innerHTML=v==='lesson'?V.lesson(+a):(V[v]||V.lessons)();
  if(v==='settings')setTimeout(()=>{for(const[id,w]of[['#pd','dit'],['#ph','dah']]){const b=$(id);b.onpointerdown=e=>{e.preventDefault();b.setPointerCapture(e.pointerId);paddle(w,true)};b.onpointerup=b.onpointercancel=()=>paddle(w,false)}});
  scrollTo(0,0)}
addEventListener('hashchange',route);addEventListener('pointerdown',()=>A(),{once:true});
kinfo();route();keyerStart();

/* offline / home-screen app: register the service worker on https only (GitHub Pages), never inside a frame.
   When a new version has downloaded, offer a reload instead of switching under the user mid-drill. */
if('serviceWorker' in navigator&&location.protocol==='https:'&&window.top===window){let asked=false;
  navigator.serviceWorker.register('sw.js').then(reg=>{const offer=w=>{toast('A new version is ready. <a href="#" id="swUp">Reload</a>');
      $('#swUp').onclick=e=>{e.preventDefault();asked=true;w.postMessage('skip')}};
    if(reg.waiting&&navigator.serviceWorker.controller)offer(reg.waiting);
    reg.addEventListener('updatefound',()=>{const w=reg.installing;w&&w.addEventListener('statechange',()=>{if(w.state==='installed'&&navigator.serviceWorker.controller)offer(w)})})}).catch(()=>{});
  navigator.serviceWorker.addEventListener('controllerchange',()=>{if(asked)location.reload()})}
