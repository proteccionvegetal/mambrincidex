(() => {
'use strict';
if(window.top!==window)return;
const standalone=()=>window.matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
let offer=null, installed=false, watchedFrame=null, entryObserver;
function visible(entry){
 button.hidden=standalone()||installed||Boolean(entry&&!entry.hidden);
}
function watchTrialEntry(){
 const frame=document.querySelector('iframe');
 if(!frame||frame===watchedFrame)return;
 watchedFrame=frame;
 function bind(){
  if(frame!==watchedFrame)return;
  entryObserver?.disconnect();
  const entry=frame.contentDocument?.getElementById('entry');
  visible(entry);
  if(entry){
   entryObserver=new MutationObserver(()=>visible(entry));
   entryObserver.observe(entry,{attributes:true,attributeFilter:['hidden']});
  }
 }
 frame.addEventListener('load',bind);bind();
}
const button=document.createElement('button');
button.id='mam-install';button.type='button';button.textContent='Instalar app';button.hidden=standalone();
document.body.append(button);
new MutationObserver(watchTrialEntry).observe(document.body,{childList:true});
watchTrialEntry();
let help;
function showGuide(){
 if(!help){
  help=document.createElement('dialog');help.id='mam-install-help';help.setAttribute('aria-labelledby','mam-install-title');
  const title=document.createElement('h2');title.id='mam-install-title';title.textContent='Instalar MambrinCidex';
  const platforms=[
   ['Android (Chrome): ','menú ⋮ → Instalar app o Agregar a pantalla principal.'],
   ['iPhone (Safari): ','Compartir → Agregar a pantalla de inicio.'],
   ['PC (Chrome o Edge): ','buscá Instalar en la barra de direcciones o en el menú del navegador.'],
   ['', 'La instalación no cambia el acceso al ensayo ni activa la toma sin señal. Preparala desde la opción del ensayo.']
  ];
  help.append(title);
  for(const [label,tip] of platforms){const p=document.createElement('p'),b=document.createElement('strong');b.textContent=label;p.append(b,tip);help.append(p);}
  const close=document.createElement('button');close.type='button';close.textContent='Cerrar';close.addEventListener('click',()=>help.close());help.append(close);
  document.body.append(help);
 }
 if(!help.open)help.showModal();
}
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();offer=e;});
window.addEventListener('appinstalled',()=>{offer=null;installed=true;button.hidden=true;if(help?.open)help.close();});
button.addEventListener('click',async()=>{
 const prompt=offer;offer=null;
 if(!prompt){showGuide();return;}
 try {
  const choice=await prompt.prompt();
  if((choice||await prompt.userChoice)?.outcome==='accepted'){installed=true;button.hidden=true;}
 } catch { showGuide(); }
});
if('serviceWorker' in navigator){
 // The existing worker already maintains field/offline preparation for this same scope.
 void navigator.serviceWorker.register('./mambrin-campo-sw.js?v=5',{scope:'./'}).catch(()=>{});
}
})();
