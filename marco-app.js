(() => {
'use strict';
const root=document.documentElement;
const pages={real:'index.html',sim:'simulacion-v2.html'};
const children={real:'app-ensayo.html',sim:'app-simulador.html'};
const title={real:'MambrinCidex | Registro de datos',sim:'MambrinCidex | Simulador'};
let mode=document.body.dataset.mode, frame, entered=false, pending=false, fullNotice;
const params={real:'',sim:''};
params[mode]=location.search;
const legacy=window.parent!==window&&new URLSearchParams(location.search).get('dalbu')==='1';
if(legacy&&mode==='real'){
 location.replace('./'+children.real+location.search+location.hash);return;
}
function active(caller){return !!frame&&caller===frame.contentWindow;}
function notify(){
 if(!frame)return;
 try{frame.contentWindow.dispatchEvent(new frame.contentWindow.Event('mam-viewport-change'));}catch(_){}
}
// A viewport-sized page is not fullscreen. Use the native browser state only.
function isFull(){return document.fullscreenElement===root;}
function clearNotice(){fullNotice?.remove();fullNotice=undefined;}
function showNotice(){
 if(fullNotice||isFull())return;
 const box=document.createElement('aside');box.id='mam-full-notice';
 const message=document.createElement('span');message.setAttribute('role','status');
 message.textContent='El navegador no permitió la pantalla completa. En PC también podés usar F11.';
 const retry=document.createElement('button');retry.type='button';retry.textContent='Reintentar';retry.onclick=()=>{clearNotice();enterFull();};
 const close=document.createElement('button');close.type='button';close.textContent='Cerrar';close.onclick=clearNotice;
 box.append(message,retry,close);document.body.append(box);fullNotice=box;
}
function enterFull(){
 if(isFull()||pending)return;
 if(document.fullscreenEnabled===false||typeof root.requestFullscreen!=='function'){showNotice();return;}
 pending=true;
 try{
  Promise.resolve(root.requestFullscreen()).then(()=>{
   pending=false;
   if(isFull())clearNotice();else showNotice();
   notify();
  },()=>{pending=false;showNotice();notify();});
 }catch(_){pending=false;showNotice();notify();}
}
function mount(destination,first=false){
 const previous=frame;
 const child=new URL(children[destination],location.href);
 child.search=params[destination];
 child.searchParams.delete('dalbu');
 child.searchParams.set('_vista','pc3');
 if(destination==='real'&&first)child.hash=location.hash;
 const a=document.createElement('iframe');
 a.title=destination==='real'?'Ensayo real de MambrinCidex':'Simulador de MambrinCidex';
 a.referrerPolicy='no-referrer';
 a.setAttribute('allow','fullscreen');
 a.addEventListener('load',()=>{
  if(frame!==a)return;
  const doc=a.contentDocument;
  if(!doc)return;
  const links=doc.querySelectorAll(destination==='real'
    ? '#unlock-sim-link,#desk-rep-simulation'
    : 'header a.sim-back[href="./"]');
  for(const link of links){
   link.addEventListener('click',event=>{
    if(event.defaultPrevented||event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
    event.preventDefault();
    window.mamViewport.switchMode(a.contentWindow);
   });
  }
  if(destination==='sim'&&links.length){
   doc.getElementById('mam-mode-switch')?.style.setProperty('display','none','important');
  }
 });
 a.src=child.href;
 frame=a;mode=destination;
 document.title=title[mode];
 if(previous)previous.replaceWith(a);else document.body.append(a);
 if(!first||location.hash)history.replaceState(null,'',first?location.pathname+location.search:'./'+pages[mode]+params[mode]);
}
window.mamViewport=Object.freeze({
 owns:active,
 shouldPlayIntro:caller=>active(caller)&&!entered,
 entryDocument:caller=>active(caller)?document:null,
 entered(caller){if(active(caller)){entered=true;enterFull();}},
 isFull:caller=>active(caller)&&isFull(),
 toggle(caller){
  if(!active(caller))return;
  if(document.fullscreenElement){void document.exitFullscreen().catch(()=>{});return;}
  enterFull();
 },
 escape(caller){if(active(caller))clearNotice();},
 switchMode(caller){
  if(!active(caller))return;
  if(!caller.document.getElementById('entry')?.hidden)return;
  mount(mode==='real'?'sim':'real');
 }
});
document.addEventListener('fullscreenchange',()=>{if(isFull())clearNotice();notify();});
mount(mode,true);
})();