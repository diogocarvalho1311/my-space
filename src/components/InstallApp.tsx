/** Offers browser installation and explains the native home-screen flow where prompts are unavailable. */
import { useEffect, useRef, useState, type SyntheticEvent } from 'react';
import { createPortal } from 'react-dom';
import { Smartphone, X } from 'lucide-react';
import {isNativeApp} from '../lib/native-app';

/** Chromium supplies a single-use prompt only after the app meets its installation criteria. */
interface InstallPrompt extends Event {
  prompt:()=>Promise<void>;
  userChoice:Promise<{outcome:'accepted'|'dismissed'}>;
}

/** Hides in installed windows; onOpen lets the shared sidebar close its mobile drawer first. */
export function InstallApp({onOpen,className='sidebar-link'}:{onOpen?:()=>void;className?:string}) {
  const [prompt,setPrompt]=useState<InstallPrompt|null>(null),[help,setHelp]=useState(false),[busy,setBusy]=useState(false);
  const [installed,setInstalled]=useState(()=>matchMedia('(display-mode: standalone)').matches||!!(navigator as Navigator&{standalone?:boolean}).standalone);
  const dialog=useRef<HTMLDialogElement>(null);
  useEffect(()=>{
    const mode=matchMedia('(display-mode: standalone)');
    const ready=(event:Event)=>{event.preventDefault();setPrompt(event as InstallPrompt);};
    const complete=()=>{setInstalled(true);setPrompt(null);setHelp(false);};
    const changed=()=>setInstalled(mode.matches||!!(navigator as Navigator&{standalone?:boolean}).standalone);
    window.addEventListener('beforeinstallprompt',ready);window.addEventListener('appinstalled',complete);mode.addEventListener('change',changed);
    return()=>{window.removeEventListener('beforeinstallprompt',ready);window.removeEventListener('appinstalled',complete);mode.removeEventListener('change',changed);};
  },[]);
  useEffect(()=>{const node=dialog.current;if(help&&node&&!node.open)node.showModal();},[help]);
  /** Android offers the signed APK; other browsers retain their home-screen installation flow. */
  async function install(){
    onOpen?.();if(/Android/i.test(navigator.userAgent)){setHelp(true);return;}if(!prompt){setHelp(true);return;}setBusy(true);
    try{await prompt.prompt();await prompt.userChoice;setPrompt(null);}catch{setPrompt(null);setHelp(true);}finally{setBusy(false);}
  }
  /** Portal events still bubble through React; Escape must not be intercepted by the sidebar drawer. */
  function cancelHelp(event:SyntheticEvent<HTMLDialogElement>){event.stopPropagation();}
  if(installed||isNativeApp())return null;
  return <><button className={className} type="button" disabled={busy} onClick={()=>void install()}><Smartphone size={17}/>Instalar aplicativo</button>{help&&createPortal(<dialog ref={dialog} className="install-app-dialog" aria-labelledby="install-app-title" onCancel={cancelHelp} onClose={()=>setHelp(false)}><div className="modal-heading"><h2 id="install-app-title">my space! no celular</h2><button type="button" className="icon-button" aria-label="Fechar instruções" onClick={()=>dialog.current?.close()}><X size={18}/></button></div><div className="dialog-body"><p>Tenha seu espaço na tela inicial, com as mesmas tarefas e finanças. Use sua senha habitual para entrar.</p><section><h3>iPhone · Safari</h3><ol><li>Toque em Compartilhar.</li><li>Escolha “Adicionar à Tela de Início” e confirme em “Adicionar”.</li></ol></section><section><h3>Android · aplicativo</h3><p>Baixe o instalador para ter um aplicativo com ícone e janela próprios.</p><a className="button primary" href="https://github.com/diogocarvalho1311/my-space/releases/latest/download/my-space.apk">Baixar para Android (.apk)</a><ol><li>Abra o arquivo baixado.</li><li>Se o Android pedir, autorize a instalação para a fonte usada no download.</li><li>Abra o my space! e entre com sua senha habitual.</li></ol></section><p className="install-connection">Você precisa de internet para consultar e salvar seus dados.</p></div></dialog>,document.body)}</>;
}
