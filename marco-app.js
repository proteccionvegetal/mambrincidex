(() => {
'use strict';
const root=document.documentElement;
const pages={real:'index.html',sim:'simulacion-v2.html'};
const children={real:'app-ensayo.html',sim:'app-simulador.html'};
const title={real:'MambrinCidex | Registro de datos',sim:'MambrinCidex | Simulador'};
let mode=document.body.dataset.mode, frame, entered=false, expanded=false;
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
function isFull(){return !!document.fullscreenElement||expanded;}
function enterFull(){
 if(isFull())return;
 if(!root.requestFullscreen){expanded=true;notify();return;}
 try{
  Promise.resolve(root.requestFullscreen()).catch(()=>{expanded=true;notify();});
 }catch(_){expanded=true;notify();}
}
function mount(destination,first=false){
 const previous=frame;
 const child=new URL(children[destination],location.href);
 child.search=params[destination];
 child.searchParams.delete('dalbu');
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
 entered(caller){if(active(caller)){entered=true;enterFull();}},
 isFull:caller=>active(caller)&&isFull(),
 toggle(caller){
  if(!active(caller))return;
  if(document.fullscreenElement){void document.exitFullscreen().catch(()=>{});return;}
  if(expanded){expanded=false;notify();return;}
  enterFull();
 },
 escape(caller){if(active(caller)&&expanded){expanded=false;notify();}},
 switchMode(caller){
  if(!active(caller))return;
  if(!caller.document.getElementById('entry')?.hidden)return;
  mount(mode==='real'?'sim':'real');
 }
});
document.addEventListener('fullscreenchange',notify);
mount(mode,true);
})();