/** Opens a Google event draft from a task row, keeping all task data and the active list unchanged. */
import {useEffect,useRef,useState} from 'react';
import {LoaderCircle,X} from 'lucide-react';
import type {Task} from '../../shared/domain';
import {calendarDate,type CalendarInfo,type CalendarStatus} from '../../shared/calendar';
import {apiFetch} from '../components/SessionGate';
import CalendarEventEditor from './CalendarEventEditor';

/** Owner-only creation uses the existing Google connection and the same guarded editor as Agenda. */
export default function CalendarTaskScheduler({task,tasks,onClose,onOpenAgenda,onSaved,onDirtyChange,onBusyChange}:{task:Task;tasks:Task[];onClose:()=>void;onOpenAgenda:()=>void;onSaved:()=>void;onDirtyChange:(value:boolean)=>void;onBusyChange:(value:boolean)=>void}) {
  const dialog=useRef<HTMLDialogElement>(null),[calendars,setCalendars]=useState<CalendarInfo[]|null>(null),[error,setError]=useState(''),[needsConnection,setNeedsConnection]=useState(false),[retry,setRetry]=useState(0);
  useEffect(()=>{
    let active=true;setError('');setNeedsConnection(false);
    /** Loads only connection metadata; no calendar or task write occurs while opening this dialog. */
    async function load(){
      const response=await apiFetch('/api/calendar/status'),status=await response.json() as CalendarStatus&{error?:string};
      if(!response.ok)throw Error(status.error||'Não foi possível conferir a conexão com a Agenda.');
      if(!status.connected){if(active)setNeedsConnection(true);return;}
      const list=await apiFetch('/api/calendar/calendars'),result=await list.json() as {calendars?:CalendarInfo[];error?:string};
      if(!list.ok)throw Error(result.error||'Não foi possível abrir seus calendários.');
      const writable=(result.calendars??[]).filter(item=>item.writable).sort((a,b)=>Number(b.primary)-Number(a.primary));
      if(!writable.length)throw Error('Sua conta não tem um calendário disponível para criar eventos.');
      if(active)setCalendars(writable);
    }
    void load().catch(cause=>{if(active)setError(cause instanceof Error?cause.message:'Não foi possível abrir a Agenda.');});
    return()=>{active=false;};
  },[retry]);
  useEffect(()=>{if(!calendars){dialog.current?.showModal();return()=>dialog.current?.close();}},[calendars]);
  if(calendars)return <CalendarEventEditor event={null} calendarId={calendars[0].id} calendarChoices={calendars} date={calendarDate(new Date().toISOString())} tasks={tasks} initialTitle={task.title} onClose={onClose} onSaved={onSaved} onDirtyChange={onDirtyChange} onBusyChange={onBusyChange}/>;
  return <dialog ref={dialog} aria-labelledby="task-schedule-title" onCancel={event=>{event.preventDefault();onClose();}}><div className="modal-heading"><h2 id="task-schedule-title">Agendar tarefa</h2><button className="icon-button" aria-label="Fechar agendamento" onClick={onClose}><X size={18}/></button></div><div className="dialog-body"><p>{task.title}</p>{needsConnection?<p className="calendar-editor-note">Conecte seu Google Agenda para escolher um horário e criar o evento.</p>:error?<p className="form-error" role="alert">{error}</p>:<p className="calendar-schedule-loading" role="status"><LoaderCircle size={18} className="spinning"/>Abrindo seus calendários…</p>}<div className="modal-actions"><button className="button" onClick={onClose}>Cancelar</button>{needsConnection?<button className="button primary" onClick={onOpenAgenda}>Abrir Agenda</button>:error?<button className="button primary" onClick={()=>setRetry(value=>value+1)}>Tentar novamente</button>:null}</div></div></dialog>;
}
