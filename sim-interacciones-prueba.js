(() => {
'use strict';
const reduce=matchMedia('(prefers-reduced-motion: reduce)');
const coarse=matchMedia('(pointer: coarse)');
const sections='main>section,section.card,.pane,.ledger-panel,#mam-readings,#round-calendar-detail,#sim-daily,#run-toolbar,#savebar,dialog,details';
const interactive='button,a[href],summary,[role=button],[role=tab],[role=radio],[role=option],input[type=button],input[type=submit],input[type=checkbox],input[type=radio]';
const pending=new Set(); const running=new WeakMap();
let frame=0, context, last=-Infinity, touchAt=-Infinity;
function entering(el) {
 if(!el || !el.matches(sections) || el.matches('#mam-intro,#mi-entry'))return;
 pending.add(el);
 if(!frame)frame=requestAnimationFrame(flush);
}
function flush() {
 frame=0;
 const candidates=[...pending].filter(el=>el.isConnected && !el.closest('[hidden]') && (!el.matches('dialog,details')||el.open) && el.getClientRects().length);
 pending.clear();
 if(reduce.matches)return;
 for(const el of candidates){
  if(candidates.some(other=>other!==el&&other.contains(el)))continue;
  if(!el.animate)continue;
  running.get(el)?.cancel();
  running.set(el,el.animate([{opacity:.34,translate:'0 7px'},{opacity:1,translate:'0 0'}],{duration:220,easing:'cubic-bezier(.2,.72,.25,1)'}));
 }
}
const watch=new MutationObserver(records=>{
 for(const record of records){
  if(record.type==='attributes'){
   const el=record.target;
   if(record.attributeName==='hidden'&&!el.hidden || record.attributeName==='open'&&el.open)entering(el);
   continue;
  }
  for(const el of record.addedNodes)if(el.nodeType===1)entering(el);
 }
});
watch.observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['open','hidden']});
document.getElementById('mam-intro')?.addEventListener('close',()=>{
 document.querySelectorAll(sections).forEach(entering);
});
function allowed(el) {
 return el && !el.closest('[disabled],:disabled,[aria-disabled=true],[inert],#mam-intro,#mi-entry') &&
 !document.querySelector('#mam-intro[open],#mi-entry[open]');
}
function feedback(event){
 const now=performance.now();
 if(now-last<48)return; last=now;
 if((event.pointerType==='touch'||coarse.matches||now-touchAt<650)&&typeof navigator.vibrate==='function'){
  try{navigator.vibrate(12);}catch(_){}
 }
 const Audio=window.AudioContext||window.webkitAudioContext;
 if(!Audio)return;
 try{
  context ||= new Audio();
  const click=()=>{
   if(context.state!=='running')return;
   const from=context.currentTime+.004;
   const osc=context.createOscillator(), volume=context.createGain();
   osc.type='sine';osc.frequency.setValueAtTime(960,from);osc.frequency.exponentialRampToValueAtTime(550,from+.040);
   volume.gain.setValueAtTime(.0001,from);volume.gain.exponentialRampToValueAtTime(.075,from+.005);
   volume.gain.exponentialRampToValueAtTime(.0001,from+.055);
   osc.connect(volume);volume.connect(context.destination);osc.start(from);osc.stop(from+.06);
   osc.onended=()=>{osc.disconnect();volume.disconnect();};
  };
  if(context.state==='running')click();else void context.resume().then(click).catch(()=>{});
 }catch(_){}
}
document.addEventListener('pointerdown',e=>{if(e.isTrusted&&e.pointerType==='touch')touchAt=performance.now();},{capture:true,passive:true});
document.addEventListener('click',e=>{
 if(!e.isTrusted||e.defaultPrevented||e.button!==0)return;
 const control=e.target.closest?.(interactive);
 if(allowed(control))feedback(e);
},{passive:true});
document.addEventListener('change',e=>{
 if(!e.isTrusted)return;
 const control=e.target.closest?.('select,input[type=date],input[type=time],input[type=color],input[type=range]');
 if(allowed(control))feedback(e);
},{passive:true});
window.addEventListener('pagehide',()=>{
 if(context&&context.state!=='closed')void context.close().catch(()=>{});
 context=undefined;
});
})();