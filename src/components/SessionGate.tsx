import { demoCalendarEvents } from '../../shared/calendar';
import { InstallApp } from './InstallApp';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { demoState } from '../../shared/demo';
import { createDemoData } from '../../shared/finance/demo';
import { BrandMark } from '../workspace/BrandMark';
import { ArrowRight, Eye, EyeOff, LockKeyhole, LoaderCircle } from 'lucide-react';
const RuntimeContext=createContext<{hosted:boolean;readOnly:boolean;demo:boolean;authenticated:boolean;logout?:()=>Promise<void>}>({hosted:false,readOnly:false,demo:false,authenticated:false});
/** Shared session protects agenda, tasks and finances with the existing owner password. */
export const useRuntime=()=>useContext(RuntimeContext);
const viewerPath=()=>import.meta.env.VITE_PUBLIC_DEMO==='true'||/^\/(?:visualizacao|demo)(?:\/|$)/.test(location.pathname);
const authPath=()=>viewerPath()?'/api/view/auth':'/api/auth';
/** Public preview uses only bundled fictional fixtures; owner requests use the authenticated API. */
export async function apiFetch(input:RequestInfo|URL,init?:RequestInit) {
  if(viewerPath()) {
    const path=new URL(typeof input==='string'?input:input instanceof URL?input.href:input.url,location.origin).pathname.replace('/api/view/','/api/');
    if((init?.method??'GET')!=='GET')return Response.json({error:'A demonstração permite apenas visualização.'},{status:403});
    if(path==='/api/state')return Response.json(demoState());
    if(path==='/api/calendar/status')return Response.json({configured:true,connected:true});
    if(path==='/api/calendar/calendars')return Response.json({calendars:[{id:'demo-calendar',name:'Agenda de exemplo',primary:true,writable:false,timeZone:'America/Sao_Paulo',color:'#4da2ff'}]});
    if(path==='/api/calendar/events')return Response.json({events:demoCalendarEvents()});

    if(path==='/api/finance/data')return Response.json(createDemoData());
    if(path==='/api/notion')return Response.json({configured:false,mode:'read-only',source:null});
    return Response.json({error:'Operação indisponível na demonstração.'},{status:403});
  }
  const response=await fetch(input,init);
  if(response.status===401)window.dispatchEvent(new Event('myspace-session-expired'));
  return response;
}
type Session={mode:'local'|'cloud';authenticated:boolean;initialized:boolean;role?:'owner'|'viewer'|null;dataset?:'demo'|null};
/** Protects personal tasks with the existing password, session and demo isolation. */
export default function SessionGate({children}:{children:ReactNode}) {
  if(viewerPath())return <RuntimeContext.Provider value={{hosted:false,readOnly:true,demo:true,authenticated:true}}>{children}</RuntimeContext.Provider>;
  return <OwnerSessionGate>{children}</OwnerSessionGate>;
}
/** Owner login keeps the current password, setup flow and HttpOnly session unchanged. */
function OwnerSessionGate({children}:{children:ReactNode}) {
  const [session,setSession]=useState<Session|null>(null),[error,setError]=useState(''),[busy,setBusy]=useState(false),[shown,setShown]=useState(false),[once,setOnce]=useState(false);
  const [setupToken]=useState(()=>{const token=new URLSearchParams(location.hash.slice(1)).get('setup')||'';if(token)history.replaceState(null,'',location.pathname+location.search);return token;});
  const refresh=async()=>{const r=await fetch(authPath()+'/session');if(!r.ok)throw Error('Não foi possível abrir seu espaço. Tente novamente.');const s:Session=await r.json();setSession(s);if(s.authenticated)setOnce(true);};
  useEffect(()=>{refresh().catch(e=>setError(e.message));const expired=()=>{document.querySelectorAll<HTMLDialogElement>('dialog[open]').forEach(d=>d.close());setSession(s=>s?{...s,authenticated:false}:s);setError('Sua sessão expirou. Entre novamente para continuar.');};window.addEventListener('myspace-session-expired',expired);return()=>window.removeEventListener('myspace-session-expired',expired);},[]);
  async function logout() {const r=await fetch(authPath()+'/logout',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'});if(r.ok){setOnce(false);await refresh();}}
  const visitor=viewerPath(),setup=session&&!session.initialized&&!visitor,allowed=!!session?.authenticated;
  useEffect(()=>{if(allowed)document.querySelectorAll<HTMLDialogElement>('dialog:not([open])').forEach(d=>d.showModal());},[allowed]);
  async function submit(e:React.FormEvent<HTMLFormElement>) {
    e.preventDefault();const form=new FormData(e.currentTarget),password=String(form.get('password'));
    if(setup&&password!==form.get('confirmation')){setError('As senhas precisam ser iguais.');return;}
    setBusy(true);setError('');
    try {
      const r=await fetch(authPath()+(setup?'/setup':'/login'),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({password,...(setup?{token:setupToken}:{})})});
      if(!r.ok){const result=await r.json();throw Error(result.error||'Não foi possível entrar.');}
      await refresh();
    }catch(e){setError(e instanceof Error?e.message:'Confira sua conexão e tente novamente.');}finally{setBusy(false);}
  }
  return <RuntimeContext.Provider value={{authenticated:allowed,hosted:session?.mode==='cloud',readOnly:session?.role==='viewer',demo:session?.dataset==='demo',logout:session?.mode==='cloud'?logout:undefined}}>
    {once&&<div hidden={!allowed}>{children}</div>}
    {!allowed&&<main className="login-screen"><div className="login-wordmark"><BrandMark/>my space!</div><section className="login-card"><span className="login-symbol">{visitor?<Eye size={24}/>:<LockKeyhole size={24}/>}</span><p className="eyebrow">{visitor?'ACESSO DE VISITANTE':'UM ESPAÇO SÓ SEU'}</p><h1>{visitor?'Conheça seu espaço.':setup?'Crie sua senha.':'Um passo de cada vez.'}</h1><p className="login-description">{!session?'Abrindo seu espaço…':visitor?'Explore tarefas e finanças com dados fictícios.':setup?'Proteja seu planejamento com uma senha que só você conhece.':'Sua agenda, suas tarefas e suas finanças no mesmo lugar.'}</p>
      {error&&<p className="login-error" role="alert">{error}</p>}
      {!session?error?<button className="button" onClick={()=>location.reload()}>Tentar novamente</button>:<LoaderCircle className="spinning" size={22}/>:setup&&!setupToken?<div className="login-activation">Abra o link de primeiro acesso para criar sua senha. Se você já criou uma, atualize esta página.</div>:<form onSubmit={submit}>
        {visitor&&<p className="viewer-username">Usuário: <strong>visitante</strong></p>}
        <label>{visitor?'Senha de visualização':'Sua senha'}<div className="login-password"><input name="password" aria-label={visitor?'Senha de visualização':'Sua senha'} type={shown?'text':'password'} autoComplete={setup?'new-password':'current-password'} minLength={setup?12:undefined} maxLength={256} required autoFocus/><button type="button" className="icon-button" aria-label={shown?'Ocultar senha':'Mostrar senha'} onClick={()=>setShown(v=>!v)}>{shown?<EyeOff size={18}/>:<Eye size={18}/>}</button></div></label>
        {setup&&<><p className="login-hint">Use pelo menos 12 caracteres.</p><label>Repita sua senha<input name="confirmation" aria-label="Repita sua senha" type={shown?'text':'password'} autoComplete="new-password" minLength={12} maxLength={256} required/></label></>}
        <button className="button primary" disabled={busy} type="submit">{busy?<><LoaderCircle size={17} className="spinning"/>Aguarde…</>:<>{visitor?'Entrar na visualização':setup?'Criar senha e entrar':'Entrar no meu espaço'}<ArrowRight size={17}/></>}</button>
      </form>}
      <p className="login-footnote">{visitor?session?.dataset==='demo'?'Demonstração com dados fictícios · somente leitura':'Somente leitura': 'Seu dia e seu dinheiro, só para você.'}</p><a className="text-button login-view-link" href={visitor?'/':'/visualizacao/agenda'}>{visitor?'Acesso pessoal':'Entrar como visitante'}</a></section><InstallApp className="text-button"/><footer>Desenvolvido por Diogo Carvalho</footer></main>}
  </RuntimeContext.Provider>;
}
