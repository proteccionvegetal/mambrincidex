(() => {
'use strict';
const form=document.getElementById('mam-import-invite');
if(form) form.addEventListener('submit',event=>{
 event.preventDefault();
 const field=document.getElementById('mam-invite-link'),status=document.getElementById('mam-import-status');
 let url;
 try{url=new URL(field.value.trim());}catch(_){status.textContent='Pegá el enlace completo.';return;}
 const allowed=new Set(['lemarscience.github.io','proteccionvegetal.github.io']);
 const parts=url.pathname.split('/').filter(Boolean);
 if(parts.at(-1)==='index.html')parts.pop();
 const path=parts.length===1&&['mambrincidex','mambrinsida'].includes(parts[0]) || parts.length===2&&['proteccion-vegetal','proteccionvegetal'].includes(parts[0])&&parts[1]==='mambrinsida';
 if(url.protocol!=='https:'||!allowed.has(url.hostname)||url.port||url.username||url.password||!path){
  status.textContent='Ese enlace no corresponde a MambrinCidex.';return;
 }
 const token=new URLSearchParams(url.hash.slice(1)).get('equipo');
 if(!/^[a-f0-9]{48}$/.test(token||'')){status.textContent='El enlace no trae una invitación válida.';return;}
 const here=new URL(location.pathname,location.origin);
 here.hash=new URLSearchParams({equipo:token}).toString();
 field.value='';location.replace(here.href);
});
const b=document.getElementById('mam-haptic-test');
if(b)b.addEventListener('click',()=>{
 const s=document.getElementById('mam-haptic-status');
 if(typeof navigator.vibrate!=='function'){s.textContent='Este navegador no ofrece vibración web.';return;}
 try{s.textContent=navigator.vibrate([140,80,140])?'El navegador aceptó la prueba. Si no sentiste dos pulsos, revisá la vibración del teléfono.':'El navegador rechazó la vibración. Abrí esta página directamente en Chrome.';}
 catch(_){s.textContent='No se pudo iniciar la vibración.';}
});
})();