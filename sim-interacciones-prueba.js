(() => {
'use strict';
const reduce=matchMedia('(prefers-reduced-motion: reduce)');
const coarse=matchMedia('(any-pointer: coarse)');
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
let lastPulse=-Infinity,lastTouchRelease=-Infinity;
const touchControls=interactive+',select,input[type=date],input[type=time],input[type=color],input[type=range]';
const touchStarts=new Map();
function pulse(now=performance.now()){
 if(now-lastPulse<190||document.visibilityState==='hidden'||typeof navigator.vibrate!=='function')return false;
 try{if(navigator.vibrate(140)){lastPulse=now;return true;}}catch(_){}return false;
}
function feedback(event){
 const now=performance.now();
 if(now-last<48)return; last=now;
 if(now-lastTouchRelease>220&&(event.pointerType==='touch'||coarse.matches||now-touchAt<650||(navigator.maxTouchPoints>0&&matchMedia('(any-hover: none)').matches)))pulse(now);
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
function clearTouch(id){
 const start=touchStarts.get(id);
 if(start)window.clearTimeout(start.timer);
 touchStarts.delete(id);return start;
}
document.addEventListener('pointerdown',e=>{
 if(!e.isTrusted||e.pointerType!=='touch'||!e.isPrimary)return;
 touchAt=performance.now();
 const el=e.target.closest?.(touchControls);
 if(!allowed(el))return;
 clearTouch(e.pointerId);
 const start={el,x:e.clientX,y:e.clientY,sent:false,timer:0};
 touchStarts.set(e.pointerId,start);
 start.timer=window.setTimeout(()=>{
  if(touchStarts.get(e.pointerId)===start&&allowed(start.el))start.sent=pulse();
 },22);
},{capture:true,passive:true});
document.addEventListener('pointermove',e=>{
 const start=touchStarts.get(e.pointerId);
 if(start&&Math.hypot(e.clientX-start.x,e.clientY-start.y)>10)clearTouch(e.pointerId);
},{capture:true,passive:true});
document.addEventListener('pointercancel',e=>clearTouch(e.pointerId),{capture:true,passive:true});
document.addEventListener('pointerup',e=>{
 const start=clearTouch(e.pointerId);
 if(!start||!e.isTrusted||e.pointerType!=='touch'||!e.isPrimary||!allowed(start.el))return;
 if(e.target.closest?.(touchControls)!==start.el||Math.hypot(e.clientX-start.x,e.clientY-start.y)>14)return;
 if(start.sent||pulse())lastTouchRelease=performance.now();
},{capture:true,passive:true});
document.addEventListener('click',e=>{
 if(!e.isTrusted||e.button!==0)return;
 const control=e.target.closest?.(interactive);
 if(allowed(control))feedback(e);
},{capture:true,passive:true});
document.addEventListener('change',e=>{
 if(!e.isTrusted)return;
 const control=e.target.closest?.('select,input[type=date],input[type=time],input[type=color],input[type=range]');
 if(allowed(control))feedback(e);
},{passive:true});
window.addEventListener('pagehide',()=>{
 if(context&&context.state!=='closed')void context.close().catch(()=>{});
 context=undefined;
});

function introSound(full){
 const Audio=window.AudioContext||window.webkitAudioContext;
 if(!Audio)return;
 try{
  context ||= new Audio();
  const score=()=>{
   if(context.state!=='running'||document.visibilityState==='hidden')return;
   const now=context.currentTime+.012;
   function note(delay,duration,from,to,amplitude,type='sine'){
    const start=now+delay,end=start+duration;
    const osc=context.createOscillator(),gain=context.createGain();
    osc.type=type; osc.frequency.setValueAtTime(from,start);
    osc.frequency.exponentialRampToValueAtTime(to,end);
    gain.gain.setValueAtTime(.0001,start);
    gain.gain.exponentialRampToValueAtTime(amplitude,start+Math.min(.08,duration/4));
    gain.gain.exponentialRampToValueAtTime(.0001,end);
    osc.connect(gain);gain.connect(context.destination);
    osc.start(start);osc.stop(end+.01);
    osc.onended=()=>{osc.disconnect();gain.disconnect();};
   }
   note(0,.23,410,685,.12);
   if(!full)return;
   note(.43,1.35,155,430,.12,'triangle');
   note(.61,1.12,710,1700,.040);
   [220,329.63,440].forEach((hz,i)=>note(3.96+i*.12,.72,hz,hz,.018));
   note(5.92,.65,375,135,.022,'triangle');
  };
  if(context.state==='running')score();else void context.resume().then(score).catch(()=>{});
 }catch(_){}
}
const presentation=document.getElementById('mam-intro');
const viewport=window.mamLocalViewport?.();
const showIntro=!viewport||viewport.shouldPlayIntro(window);
const voiceTrack=showIntro&&presentation&&typeof window.Audio==='function'?new window.Audio('./intro-voz.mp3?v=1'):null;
if(voiceTrack)voiceTrack.preload='auto';
window.addEventListener('pagehide',()=>voiceTrack?.pause());
if(showIntro&&presentation&&typeof presentation.showModal==='function'){
 // The entry click must originate in the same document that requests fullscreen.
 const entryDoc=viewport?.entryDocument?.(window)||document;
 const entry=entryDoc.createElement('dialog');entry.id='mi-entry';entry.setAttribute('aria-labelledby','mi-entry-title');
 const title=entryDoc.createElement('h1');title.id='mi-entry-title';title.textContent='MambrinCidex';
 const label=entryDoc.createElement('p');label.textContent=document.title.includes('datos ficticios')?'Simulador':'Registro de datos';
 const button=entryDoc.createElement('button');button.type='button';button.textContent='Entrar';button.autofocus=true;
 entry.append(title,label,button);entryDoc.body.append(entry);
 const finish=()=>{if(presentation.open)presentation.close();};
 entry.addEventListener('cancel',event=>event.preventDefault());
 presentation.addEventListener('cancel',()=>voiceTrack?.pause());
 presentation.addEventListener('animationend',event=>{if(event.target===presentation&&event.animationName==='mi-exit')finish();});
 button.addEventListener('click',()=>{
  if(voiceTrack)void voiceTrack.play().catch(()=>{});
  introSound(!reduce.matches);
  if(coarse.matches||navigator.maxTouchPoints>0)pulse();
  entry.close();entry.remove();
  if(viewport)viewport.entered(window);
  else if(!document.fullscreenElement&&document.documentElement.requestFullscreen){
   try{void document.documentElement.requestFullscreen().catch(()=>{});}catch(_){}
  }
  if(reduce.matches){document.querySelectorAll(sections).forEach(entering);return;}
  try{presentation.showModal();}catch(_){return;}
  const duration=Number.parseInt(getComputedStyle(presentation).getPropertyValue('--mi-duration'),10)||7000;
  const timer=window.setTimeout(finish,duration+500);
  const pref=()=>{if(reduce.matches)finish();};
  reduce.addEventListener?.('change',pref);
  presentation.addEventListener('close',()=>{window.clearTimeout(timer);reduce.removeEventListener?.('change',pref);},{once:true});
 },{once:true});
 entry.showModal();
}

})();
