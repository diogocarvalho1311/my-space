/** Native event editor retains failed drafts and uses the last Google etag to prevent stale overwrites. */
import { useEffect,useRef,useState } from 'react';
import { X } from 'lucide-react';
import type { Task } from '../../shared/domain';
import CalendarTaskPicker from './CalendarTaskPicker';
import CalendarScheduleFields from './CalendarScheduleFields';
import { addDays } from '../../shared/domain';
import { calendarDate,type CalendarEvent,type CalendarInfo } from '../../shared/calendar';
import { apiFetch } from '../components/SessionGate';
import { useConfirm } from '../components/ConfirmProvider';

/** Prefills slots or a task title; new events may choose a writable calendar, while existing events keep theirs. */
export default function CalendarEventEditor({event,calendarId,date,initialStart,initialAllDay=false,initialTitle='',tasks=[],calendarChoices,onClose,onSaved,onDirtyChange,onBusyChange}:{event:CalendarEvent|null;calendarId:string;date:string;initialStart?:string;initialAllDay?:boolean;initialTitle?:string;tasks?:Task[];calendarChoices?:CalendarInfo[];onClose:()=>void;onSaved:()=>void;onDirtyChange:(value:boolean)=>void;onBusyChange:(value:boolean)=>void}) {
  const dialog=useRef<HTMLDialogElement>(null),ask=useConfirm();
  const [targetCalendar,setTargetCalendar]=useState(calendarId);
  const [id]=useState(()=>crypto.randomUUID().replace(/-/g,''));
  const [title,setTitle]=useState(event?.title??initialTitle),[description,setDescription]=useState(event?.description??''),[location,setLocation]=useState(event?.location??'');
  const slot=initialStart??date+'T09:00',slotEnd=new Date(Date.parse(slot+'Z')+3600000).toISOString().slice(0,16);
  const [allDay,setAllDay]=useState(event?.allDay??initialAllDay),[start,setStart]=useState(event?calendarDate(event.start,!event.allDay):initialAllDay?date:slot),[end,setEnd]=useState(event?event.allDay?addDays(event.end,-1):calendarDate(event.end,true):initialAllDay?date:slotEnd);
  const [dirty,setDirty]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState('');
  useEffect(()=>{dialog.current?.showModal();return()=>{onDirtyChange(false);onBusyChange(false);};},[onDirtyChange,onBusyChange]);
  /** Dirty and in-flight states participate in the platform's shared navigation/unload guards. */
  function change(){setDirty(true);onDirtyChange(true);}
  /** Cancelling a modified draft requires the same explicit discard action used by other editors. */
  async function close(){if(busy)return;if(dirty&&!await ask('Descartar as alterações não salvas deste evento?',{title:'Alterações não salvas',accept:'Descartar'}))return;onClose();}
  /** Switching to all-day keeps the selected dates and treats the displayed end date as inclusive. */
  function toggle(value:boolean){change();setAllDay(value);setStart(value?start.slice(0,10):start.slice(0,10)+'T09:00');setEnd(value?end.slice(0,10):end.slice(0,10)+'T10:00');}
  /** Moving the start preserves a valid duration, including events that cross midnight. */
  function moveStart(value:string){
    change();const duration=Date.parse((allDay?end+'T00:00':end)+'Z')-Date.parse((allDay?start+'T00:00':start)+'Z');
    setStart(value);const next=Date.parse((allDay?value+'T00:00':value)+'Z');
    if(Number.isFinite(next)&&Number.isFinite(duration)&&duration>=0){const shifted=new Date(next+duration).toISOString();setEnd(allDay?shifted.slice(0,10):shifted.slice(0,16));}
  }
  /** A stable create ID makes an interrupted request visible as the same event rather than a duplicate. */
  async function save(eventSubmit:React.FormEvent<HTMLFormElement>){
    eventSubmit.preventDefault();if(busy)return;if(!start||!end||(allDay?end<start:end<=start)){setError('Escolha um término depois do início do evento.');return;}setBusy(true);onBusyChange(true);setError('');
    try{
      const response=await apiFetch('/api/calendar/events'+(event?'/'+encodeURIComponent(event.id):''),{method:event?'PATCH':'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({calendarId:targetCalendar,id:!event?id:undefined,title,description,location,allDay,start,end:allDay?addDays(end,1):end,etag:event?.etag})});
      const result=await response.json();if(!response.ok)throw new Error(result.error||'Não foi possível salvar o evento.');
      onDirtyChange(false);onSaved();onClose();
    }catch(cause){setError(cause instanceof Error?cause.message:'Não foi possível salvar. Tente novamente.');}finally{setBusy(false);onBusyChange(false);}
  }
  return <dialog ref={dialog} className="calendar-event-dialog" aria-labelledby="calendar-editor-title" onCancel={eventCancel=>{eventCancel.preventDefault();void close();}}><div className="modal-heading"><h2 id="calendar-editor-title">{event?'Editar evento':'Novo evento'}</h2><button className="icon-button" type="button" aria-label="Fechar evento" disabled={busy} onClick={()=>void close()}><X size={18}/></button></div><form className="dialog-body" onSubmit={save}><fieldset disabled={busy}>{!event&&calendarChoices&&<label className="field full">Calendário<select aria-label="Calendário do evento" value={targetCalendar} onChange={event=>{change();setTargetCalendar(event.target.value);}}>{calendarChoices.map(item=><option key={item.id} value={item.id}>{item.name}</option>)}</select></label>}{!event&&<CalendarTaskPicker tasks={tasks} onPick={task=>{change();setTitle(task.title);}}/>}<label className="field full">Título<input autoFocus required maxLength={200} value={title} onChange={event=>{change();setTitle(event.target.value);}}/></label><label className="calendar-all-day"><input type="checkbox" checked={allDay} onChange={event=>toggle(event.target.checked)}/>Dia inteiro</label><CalendarScheduleFields allDay={allDay} start={start} end={end} onStart={moveStart} onEnd={value=>{change();setEnd(value);}}/><div className="form-grid"><label className="field full">Local<input maxLength={500} value={location} onChange={event=>{change();setLocation(event.target.value);}}/></label><label className="field full">Descrição<textarea aria-label="Descrição" rows={4} maxLength={8000} value={description} onChange={event=>{change();setDescription(event.target.value);}}/></label></div></fieldset><p className="calendar-editor-note">Horário de São Paulo. {event?.recurring?'Você está alterando apenas esta ocorrência.':'O evento será salvo no calendário selecionado do Google.'}</p>{error&&<p className="form-error" role="alert">{error}</p>}<div className="modal-actions"><button type="button" className="button" disabled={busy} onClick={()=>void close()}>Cancelar</button><button type="submit" className="button primary" disabled={busy}>{busy?'Salvando…':'Salvar evento'}</button></div></form></dialog>;
}
