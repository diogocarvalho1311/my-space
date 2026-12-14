/** Calendar workspace combines Google events with task dates while keeping their actions independent. */
import { useEffect,useMemo,useRef,useState } from 'react';
import { ArrowRight,CalendarDays,ChevronLeft,ChevronRight,ExternalLink,Link2,ListTodo,LoaderCircle,Plus,RefreshCw,Unplug,Wallet } from 'lucide-react';
import { addDays,type Task } from '../../shared/domain';
import { CALENDAR_ZONE,calendarDate,type CalendarEvent,type CalendarInfo,type CalendarStatus } from '../../shared/calendar';
import type { WorkspaceModuleId } from '../../shared/workspaces';
import { apiFetch,useRuntime } from '../components/SessionGate';
import { useConfirm } from '../components/ConfirmProvider';
import CalendarEventEditor from './CalendarEventEditor';

/** Shared dates remain stable on devices that use another time zone. */
const label=(value:string,options:Intl.DateTimeFormatOptions)=>new Intl.DateTimeFormat('pt-BR',{timeZone:CALENDAR_ZONE,...options}).format(new Date(value.length===10?value+'T12:00:00-03:00':value));
/** Range end is exclusive, matching Google Calendar and all-day event semantics. */
function period(date:string,mode:'day'|'week'|'month'):{from:string;to:string} {
  if(mode==='day')return {from:date,to:addDays(date,1)};
  if(mode==='week'){const weekday=new Date(date+'T12:00:00Z').getUTCDay(),from=addDays(date,-((weekday+6)%7));return {from,to:addDays(from,7)};}
  const from=date.slice(0,7)+'-01',next=new Date(from+'T12:00:00Z');next.setUTCMonth(next.getUTCMonth()+1);return {from,to:next.toISOString().slice(0,10)};
}
/** Supports multi-day events without displaying an extra date for an exclusive midnight endpoint. */
function occurs(event:CalendarEvent,date:string):boolean {
  const from=calendarDate(event.start),end=event.allDay?event.end:calendarDate(new Date(new Date(event.end).getTime()-1).toISOString());return from<=date&&(event.allDay?date<end:date<=end);
}
/** Authorized requests use the shared session boundary and never persist private events in browser storage. */
async function get<T>(path:string):Promise<T>{const response=await apiFetch('/api/calendar'+path);const result=await response.json();if(!response.ok)throw new Error(result.error||'Não foi possível abrir a agenda.');return result as T;}

/** Only an authorized owner can create/edit events; the public showcase stays entirely fictional and read-only. */
export default function Agenda({onOpen,tasks,onDirtyChange,onBusyChange}:{onOpen:(module:WorkspaceModuleId)=>void;tasks:Task[];onDirtyChange:(value:boolean)=>void;onBusyChange:(value:boolean)=>void}) {
  const {demo,readOnly}=useRuntime(),ask=useConfirm(),today=demo?'2026-06-18':calendarDate(new Date().toISOString());
  const [date,setDate]=useState(today),[mode,setMode]=useState<'day'|'week'|'month'>('week'),[status,setStatus]=useState<CalendarStatus|null>(null),[calendars,setCalendars]=useState<CalendarInfo[]>([]),[calendarId,setCalendarId]=useState('');
  const [events,setEvents]=useState<CalendarEvent[]>([]),[loading,setLoading]=useState(true),[error,setError]=useState(''),[busy,setBusy]=useState(false),[refresh,setRefresh]=useState(0),[editor,setEditor]=useState<{event:CalendarEvent|null}|null>(null),[notice,setNotice]=useState('');
  const version=useRef(0),range=useMemo(()=>period(date,mode),[date,mode]),selected=calendars.find(calendar=>calendar.id===calendarId),writable=!readOnly&&!!selected?.writable;
  const pending=tasks.filter(task=>task.status!=='Concluída'&&!!(task.scheduledFor??task.due));
  useEffect(()=>{const url=new URL(location.href),result=url.searchParams.get('google');if(result){setNotice(result==='connected'?'Google Agenda conectado.':result==='cancelled'?'Conexão cancelada.':'Não foi possível conectar. Tente novamente pelo botão abaixo.');url.searchParams.delete('google');history.replaceState(null,'',url.pathname+url.search);}},[]);
  useEffect(()=>{
    let active=true;setLoading(true);setError('');
    void get<CalendarStatus>('/status').then(async result=>{
      if(!active)return;setStatus(result);if(!result.connected){setCalendars([]);setCalendarId('');setEvents([]);return;}
      const list=await get<{calendars:CalendarInfo[]}>('/calendars');if(!active)return;setCalendars(list.calendars);setCalendarId(current=>list.calendars.some(item=>item.id===current)?current:list.calendars.find(item=>item.primary)?.id??list.calendars[0]?.id??'');
    }).catch(cause=>{if(active)setError(cause.message);}).finally(()=>{if(active)setLoading(false);});return()=>{active=false;};
  },[refresh]);
  useEffect(()=>{
    const current=++version.current;if(!status?.connected||!calendarId)return;setLoading(true);setError('');
    const query=new URLSearchParams({calendarId,from:range.from,to:range.to});
    void get<{events:CalendarEvent[]}>('/events?'+query).then(result=>{if(current===version.current)setEvents(result.events);}).catch(cause=>{if(current===version.current){setEvents([]);setError(cause.message);}}).finally(()=>{if(current===version.current)setLoading(false);});return()=>{version.current++;};
  },[calendarId,range.from,range.to,status?.connected,refresh]);
  /** Connection changes require explicit actions and keep the current calendar intact on failure. */
  async function connection(action:'connect'|'disconnect'){
    if(busy)return;if(action==='disconnect'&&!await ask('Desconectar o Google Agenda deste espaço? Seus eventos continuam salvos no Google.',{title:'Desconectar agenda?',accept:'Desconectar'}))return;
    setBusy(true);onBusyChange(true);setError('');
    try{const response=await apiFetch('/api/calendar/'+action,{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'}),result=await response.json();if(!response.ok)throw new Error(result.error||'Não foi possível conectar.');if(action==='connect'){const url=new URL(result.url);if(url.origin!=='https://accounts.google.com')throw new Error('Endereço de autorização inválido.');window.location.assign(url.href);}else{setStatus({configured:true,connected:false});setEvents([]);setCalendars([]);setCalendarId('');setRefresh(value=>value+1);}}catch(cause){setError(cause instanceof Error?cause.message:'Confira sua conexão e tente novamente.');}finally{setBusy(false);onBusyChange(false);}
  }
  /** Month navigation clamps the day before crossing short months. */
  function shift(direction:number){if(mode!=='month'){setDate(addDays(date,direction*(mode==='week'?7:1)));return;}const value=new Date(date.slice(0,7)+'-01T12:00:00Z');value.setUTCMonth(value.getUTCMonth()+direction);setDate(value.toISOString().slice(0,10));}
  const days=Array.from({length:Math.round((Date.parse(range.to)-Date.parse(range.from))/86400000)},(_,index)=>addDays(range.from,index));
  const monthOffset=(new Date(range.from+'T12:00:00Z').getUTCDay()+6)%7;
  const meaningful=days.filter(day=>events.some(event=>occurs(event,day))||pending.some(task=>(task.scheduledFor??task.due)===day));
  return <main className="page agenda-page"><div className="page-heading"><div className="heading-copy"><p className="eyebrow">AGENDA</p><div className="title-line"><h1>Um espaço para o seu dia.</h1></div><p>Seus compromissos e suas tarefas, no mesmo lugar.</p></div>{status?.connected&&writable&&<button className="button primary" disabled={loading||busy} onClick={()=>setEditor({event:null})}><Plus size={18}/>Novo evento</button>}</div>
    {demo&&<p className="demo-banner">Demonstração · compromissos e dados fictícios.</p>}{notice&&<p className="notice" role="status">{notice}</p>}{error&&<div className="notice error" role="alert"><p>{error}</p><button className="text-button" onClick={()=>setRefresh(value=>value+1)}>Tentar novamente</button></div>}
    {status&&!status.connected&&<section className="panel agenda-connect"><span className="agenda-shortcut-symbol tasks"><CalendarDays size={24}/></span><div><h2>Conecte seu Google Agenda</h2><p>Veja seus compromissos e crie ou edite eventos direto por aqui.</p>{!status.configured&&<small>A conexão com o Google está aguardando ativação.</small>}</div><button className="button" disabled={!status.configured||busy||readOnly} onClick={()=>void connection('connect')}><Link2 size={17}/>{busy?'Conectando…':'Conectar Google Agenda'}</button></section>}
    {status?.connected&&<div className="agenda-calendar-controls"><label>Calendário<select aria-label="Calendário do Google" value={calendarId} disabled={busy||!!editor} onChange={event=>{setEvents([]);setCalendarId(event.target.value);}}>{calendars.map(calendar=><option key={calendar.id} value={calendar.id}>{calendar.name}{!calendar.writable?' · somente leitura':''}</option>)}</select></label><button className="icon-button" aria-label="Atualizar agenda" disabled={loading||busy} onClick={()=>setRefresh(value=>value+1)}><RefreshCw size={17}/></button>{!readOnly&&<><button className="text-button" disabled={busy} onClick={()=>void connection('connect')}>Reconectar</button><button className="icon-button" aria-label="Desconectar Google Agenda" disabled={busy} onClick={()=>void connection('disconnect')}><Unplug size={17}/></button></>}</div>}
    <div className="agenda-period"><div className="period-switch" aria-label="Visualização da agenda">{([{id:'day',label:'Dia'},{id:'week',label:'Semana'},{id:'month',label:'Mês'}] as const).map(item=><button key={item.id} className={mode===item.id?'active':''} aria-pressed={mode===item.id} onClick={()=>setMode(item.id)}>{item.label}</button>)}</div><div className="agenda-date-controls"><button className="icon-button" aria-label="Período anterior" onClick={()=>shift(-1)}><ChevronLeft size={17}/></button><input type="date" aria-label="Data da agenda" value={date} min="2000-01-01" max="2099-12-31" onChange={event=>{if(event.target.value)setDate(event.target.value);}}/><button className="icon-button" aria-label="Próximo período" onClick={()=>shift(1)}><ChevronRight size={17}/></button><button className="button" onClick={()=>setDate(today)}>Hoje</button></div><p>{mode==='month'?label(range.from,{month:'long',year:'numeric'}):mode==='day'?label(date,{day:'numeric',month:'long'}):`${label(range.from,{day:'numeric',month:'short'})} — ${label(addDays(range.to,-1),{day:'numeric',month:'short'})}`}</p></div>
    {loading&&<p className="agenda-loading" role="status"><LoaderCircle className="spinning" size={18}/>Abrindo sua agenda…</p>}
    {mode==='month'&&<section className="panel agenda-month" aria-label="Calendário do mês"><div className="agenda-weekdays">{['Seg','Ter','Qua','Qui','Sex','Sáb','Dom'].map(day=><span key={day}>{day}</span>)}</div><div className="agenda-month-grid">{Array.from({length:monthOffset},(_,index)=><span key={'empty-'+index} aria-hidden="true"/>)}{days.map(day=>{const total=events.filter(event=>occurs(event,day)).length+pending.filter(task=>(task.scheduledFor??task.due)===day).length;return <button key={day} className={`agenda-month-day ${day===today?'is-today':''}`} aria-label={`${label(day,{day:'numeric',month:'long'})}, ${total} itens`} onClick={()=>{setDate(day);setMode('day');}}><strong>{Number(day.slice(-2))}</strong>{total>0&&<span>{total}<span className="agenda-day-count-label"> {total===1?'item':'itens'}</span></span>}</button>;})}</div></section>}
    <section className="panel agenda-events" aria-label="Compromissos e tarefas"><div className="panel-heading"><div><h2>{mode==='day'?'Seu dia':mode==='week'?'Sua semana':'Seus próximos dias'}</h2><p>Horário de São Paulo · tarefas e eventos têm suas próprias listas.</p></div></div>{!loading&&!meaningful.length?<div className="empty"><CalendarDays size={32}/><h3>Espaço livre por aqui.</h3><p>Nenhum compromisso ou tarefa com data neste período.</p></div>:meaningful.map(day=><section className="agenda-day-group" key={day}><h3>{label(day,{weekday:'long',day:'numeric',month:'long'})}</h3>{events.filter(event=>occurs(event,day)).map(event=><article className="agenda-event" key={event.id}><span className="agenda-event-time">{event.allDay?'Dia inteiro':label(event.start,{hour:'2-digit',minute:'2-digit'})}</span><div><strong>{event.title}</strong>{event.location&&<p>{event.location}</p>}{event.recurring&&<small>Evento recorrente</small>}</div>{event.editable&&writable?<button className="button" onClick={()=>setEditor({event})}>Editar evento</button>:event.url?<a className="text-button" href={event.url} target="_blank" rel="noreferrer">Abrir no Google<ExternalLink size={13}/></a>:null}</article>)}{pending.filter(task=>(task.scheduledFor??task.due)===day).map(task=><button key={task.id} className="agenda-task" onClick={()=>onOpen('tasks')}><ListTodo size={18}/><span><strong>{task.title}</strong><small>{task.scheduledFor?'Tarefa planejada':'Prazo da tarefa'}</small></span><ArrowRight size={16}/></button>)}</section>)}</section>
    <div className="agenda-shortcuts"><button className="agenda-shortcut" onClick={()=>onOpen('tasks')}><span className="agenda-shortcut-symbol tasks"><ListTodo size={22}/></span><span><strong>Ir para tarefas</strong><small>Trabalho, faculdade e pessoal.</small></span><ArrowRight size={20}/></button><button className="agenda-shortcut" onClick={()=>onOpen('finance')}><span className="agenda-shortcut-symbol finance"><Wallet size={22}/></span><span><strong>Abrir finanças</strong><small>Seu dinheiro, sem complicação.</small></span><ArrowRight size={20}/></button></div>
    {editor&&selected&&<CalendarEventEditor event={editor.event} calendarId={selected.id} date={date} onClose={()=>setEditor(null)} onSaved={()=>{setNotice('Evento salvo no Google Agenda.');setRefresh(value=>value+1);}} onDirtyChange={onDirtyChange} onBusyChange={onBusyChange}/>}
  </main>;
}
