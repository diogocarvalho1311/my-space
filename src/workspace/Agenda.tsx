/** Honest landing area reserved for the user's future Google Calendar integration. */
import { ArrowRight, CalendarDays, Link2, ListTodo, Wallet } from 'lucide-react';
import type { WorkspaceModuleId } from '../../shared/workspaces';

/** Agenda is the entry page without fabricating events or offering an unimplemented connection. */
export default function Agenda({onOpen}:{onOpen:(module:WorkspaceModuleId)=>void}) {
  const date=new Intl.DateTimeFormat('pt-BR',{timeZone:'America/Sao_Paulo',weekday:'long',day:'numeric',month:'long'}).format(new Date());
  return <main className="page agenda-page"><div className="page-heading"><div className="heading-copy"><p className="eyebrow">AGENDA</p><div className="title-line"><h1>Um espaço para o seu dia.</h1><span className="sticker"><CalendarDays size={26}/></span></div><p>Seu tempo, suas tarefas e suas finanças. Tudo por aqui.</p></div><p className="agenda-today">{date}</p></div>
    <section className="panel agenda-welcome"><div className="agenda-illustration" aria-hidden="true"><div className="agenda-illustration-header"><span/><span/></div><div className="agenda-illustration-days">{Array.from({length:12},(_,index)=><span key={index} className={index===6?'marked':''}>{index===6?<CalendarDays size={22}/>:null}</span>)}</div><span className="agenda-illustration-pin"><Link2 size={24}/></span></div><span className="agenda-status"><span/>Google Agenda · em breve</span><h2>Sua agenda começa aqui.</h2><p>Este espaço está reservado para seus compromissos. A conexão com o Google Agenda será adicionada depois.</p><span className="agenda-placeholder-note">Nenhuma agenda conectada</span></section>
    <div className="agenda-shortcuts"><button className="agenda-shortcut" onClick={()=>onOpen('tasks')}><span className="agenda-shortcut-symbol tasks"><ListTodo size={22}/></span><span><strong>Ir para tarefas</strong><small>Trabalho, faculdade e pessoal.</small></span><ArrowRight size={20}/></button><button className="agenda-shortcut" onClick={()=>onOpen('finance')}><span className="agenda-shortcut-symbol finance"><Wallet size={22}/></span><span><strong>Abrir finanças</strong><small>Seu dinheiro, sem complicação.</small></span><ArrowRight size={20}/></button></div>
  </main>;
}
