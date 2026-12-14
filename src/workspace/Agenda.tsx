/** Calendar workspace combines Google events with task dates while keeping their actions independent. */
import { useEffect,useMemo,useRef,useState } from 'react';
import { ArrowRight,CalendarDays,ChevronLeft,ChevronRight,Link2,ListTodo,LoaderCircle,Plus,RefreshCw,Unplug,Wallet } from 'lucide-react';
import { addDays,type Task } from '../../shared/domain';
import { CALENDAR_ZONE,calendarDate,calendarConnectionNotice,type CalendarEvent,type CalendarInfo,type CalendarStatus } from '../../shared/calendar';
import type { WorkspaceModuleId } from '../../shared/workspaces';
import { apiFetch,useRuntime } from '../components/SessionGate';
import { useConfirm } from '../components/ConfirmProvider';
import CalendarEventEditor from './CalendarEventEditor';
import CalendarBoard from './CalendarBoard';
import {calendarPeriod,type CalendarMode} from '../../shared/calendar-layout';

/** Shared dates remain stable on devices that use another time zone. */
const label=(value:string,options:Intl.DateTimeFormatOptions)=>new Intl.DateTimeFormat('pt-BR',{timeZone:CALENDAR_ZONE,...options}).format(new Date(value.length===10?value+'T12:00:00-03:00':value));
/** Authorized requests use the shared session boundary and never persist private events in browser storage. */
async function get<T>(path:string):Promise<T>{const response=await apiFetch('/api/calendar'+path);const result=await response.json();if(!response.ok)throw new Error(result.error||'Não foi possível abrir a agenda.');return result as T;}

/** Only an authorized owner can create/edit events; the public showcase stays entirely fictional and read-only. */
export default function Agenda({onOpen,tasks,onDirtyChange,onBusyChange}:{onOpen:(module:WorkspaceModuleId)=>void;tasks:Task[];onDirtyChange:(value:boolean)=>void;onBusyChange:(value:boolean)=>void}) {
  const {demo,readOnly}=useRuntime(),ask=useConfirm();
  const [now,setNow]=useState(()=>new Date().toISOString()),today=demo?'2026-06-18':calendarDate(now);
  useEffect(()=>{const timer=setInterval(()=>setNow(new Date().toISOString()),60000);return()=>clearInterval(timer);},[]);
  const [date,setDate]=useState(today),[mode,setMode]=useState<CalendarMode>('week'),[status,setStatus]=useState<CalendarStatus|null>(null),[calendars,setCalendars]=useState<CalendarInfo[]>([]),[calendarId,setCalendarId]=useState('');
  const [events,setEvents]=useState<CalendarEvent[]>([]),[loading,setLoading]=useState(true),[error,setError]=useState(''),[busy,setBusy]=useState(false),[refresh,setRefresh]=useState(0),[editor,setEditor]=useState<{event:CalendarEvent|null;date:string;start?:string;allDay?:boolean}|null>(null),[notice,setNotice]=useState('');
  const version=useRef(0),range=useMemo(()=>calendarPeriod(date,mode),[date,mode]),selected=calendars.find(calendar=>calendar.id===calendarId),writable=!readOnly&&!!selected?.writable;
  const pending=tasks.filter(task=>task.status!=='Concluída'&&!!(task.scheduledFor??task.due));
  useEffect(()=>{const url=new URL(location.href),result=url.searchParams.get('google');if(result){setNotice(calendarConnectionNotice(result,url.searchParams.get('reason')));url.searchParams.delete('google');url.searchParams.delete('reason');history.replaceState(null,'',url.pathname+url.search);}},[]);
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
  /** Slot selection only opens a draft; the Google write stays behind the editor's Save action. */
  function create(day:string,start?:string,allDay=false){if(writable&&!loading&&!busy)setEditor({event:null,date:day,start,allDay});}
  return <main className="page agenda-page"><div className="page-heading"><div className="heading-copy"><p className="eyebrow">AGENDA</p><div className="title-line"><h1>Sua agenda.</h1></div><p>Um espaço para os seus compromissos e planos.</p></div>{status?.connected&&writable&&<button className="button primary" disabled={loading||busy} onClick={()=>create(date)}><Plus size={18}/>Novo evento</button>}</div>
    {demo&&<p className="demo-banner">Demonstração · compromissos e dados fictícios.</p>}{notice&&<p className="notice" role="status">{notice}</p>}{error&&<div className="notice error" role="alert"><p>{error}</p><button className="text-button" onClick={()=>setRefresh(value=>value+1)}>Tentar novamente</button></div>}
    {status&&!status.connected&&<section className="panel agenda-connect"><span className="agenda-shortcut-symbol tasks"><CalendarDays size={24}/></span><div><h2>Conecte seu Google Agenda</h2><p>Veja seus compromissos e crie ou edite eventos direto por aqui.</p>{!status.configured&&<small>A conexão com o Google está aguardando ativação.</small>}</div><button className="button" disabled={!status.configured||busy||readOnly} onClick={()=>void connection('connect')}><Link2 size={17}/>{busy?'Conectando…':'Conectar Google Agenda'}</button></section>}
    {status?.connected&&<div className="agenda-calendar-controls"><label>Calendário<select aria-label="Calendário do Google" value={calendarId} disabled={busy||!!editor} onChange={event=>{setEvents([]);setCalendarId(event.target.value);}}>{calendars.map(calendar=><option key={calendar.id} value={calendar.id}>{calendar.name}{!calendar.writable?' · somente leitura':''}</option>)}</select></label><button className="icon-button" aria-label="Atualizar agenda" disabled={loading||busy} onClick={()=>setRefresh(value=>value+1)}><RefreshCw size={17}/></button>{!readOnly&&<><button className="text-button" disabled={busy} onClick={()=>void connection('connect')}>Reconectar</button><button className="icon-button" aria-label="Desconectar Google Agenda" disabled={busy} onClick={()=>void connection('disconnect')}><Unplug size={17}/></button></>}</div>}
    <div className="agenda-period"><div className="period-switch" aria-label="Visualização da agenda">{([{id:'day',label:'Dia'},{id:'week',label:'Semana'},{id:'month',label:'Mês'}] as const).map(item=><button key={item.id} className={mode===item.id?'active':''} aria-pressed={mode===item.id} onClick={()=>setMode(item.id)}>{item.label}</button>)}</div><div className="agenda-date-controls"><button className="icon-button" aria-label="Período anterior" onClick={()=>shift(-1)}><ChevronLeft size={17}/></button><input type="date" aria-label="Data da agenda" value={date} min="2000-01-01" max="2099-12-31" onChange={event=>{if(event.target.value)setDate(event.target.value);}}/><button className="icon-button" aria-label="Próximo período" onClick={()=>shift(1)}><ChevronRight size={17}/></button><button className="button" onClick={()=>setDate(today)}>Hoje</button></div><p>{mode==='month'?label(date,{month:'long',year:'numeric'}):mode==='day'?label(date,{day:'numeric',month:'long'}):`${label(range.from,{day:'numeric',month:'short'})} — ${label(addDays(range.to,-1),{day:'numeric',month:'short'})}`}</p></div>
    {loading&&<p className="agenda-loading" role="status"><LoaderCircle className="spinning" size={18}/>Abrindo sua agenda…</p>}
    <CalendarBoard days={days} date={date} today={today} now={now} mode={mode} events={events} tasks={pending} writable={writable&&!busy} loading={loading} onDate={day=>{setDate(day);setMode('day');}} onCreate={create} onEdit={event=>setEditor({event,date:calendarDate(event.start)})} onTask={()=>onOpen('tasks')}/>
    <div className="agenda-shortcuts"><button className="agenda-shortcut" onClick={()=>onOpen('tasks')}><span className="agenda-shortcut-symbol tasks"><ListTodo size={22}/></span><span><strong>Ir para tarefas</strong><small>Trabalho, faculdade e pessoal.</small></span><ArrowRight size={20}/></button><button className="agenda-shortcut" onClick={()=>onOpen('finance')}><span className="agenda-shortcut-symbol finance"><Wallet size={22}/></span><span><strong>Abrir finanças</strong><small>Seu dinheiro, sem complicação.</small></span><ArrowRight size={20}/></button></div>
    {editor&&selected&&<CalendarEventEditor event={editor.event} calendarId={selected.id} date={editor.date} initialStart={editor.start} initialAllDay={editor.allDay} onClose={()=>setEditor(null)} onSaved={()=>{setNotice('Evento salvo no Google Agenda.');setRefresh(value=>value+1);}} onDirtyChange={onDirtyChange} onBusyChange={onBusyChange}/>}
  </main>;
}
