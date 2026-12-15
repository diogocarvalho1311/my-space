/** Calendar paper presents timed events in real hour slots and keeps task deadlines in the all-day row. */
import {useEffect,useRef,type CSSProperties,type KeyboardEvent} from 'react';
import {ListTodo,Plus} from 'lucide-react';
import {type Task} from '../../shared/domain';
import {CALENDAR_ZONE,calendarDate,type CalendarEvent} from '../../shared/calendar';
import {CALENDAR_HOUR_HEIGHT,calendarOccurs,calendarSegments,type CalendarMode} from '../../shared/calendar-layout';

/** Display dates and times in the workspace zone, independently of the device's clock settings. */
const format=(date:string,options:Intl.DateTimeFormatOptions)=>new Intl.DateTimeFormat('pt-BR',{timeZone:CALENDAR_ZONE,...options}).format(new Date(date.length===10?date+'T12:00:00-03:00':date));
/** Callbacks receive the visible date/time; creating events never writes until the editor is saved. */
interface BoardProps {days:string[];date:string;today:string;now:string;mode:CalendarMode;events:CalendarEvent[];tasks:Task[];writable:boolean;loading:boolean;onDate:(date:string)=>void;onCreate:(date:string,start?:string,allDay?:boolean)=>void;onEdit:(event:CalendarEvent)=>void;onTask:()=>void}

/** Half-hour targets match the visible time grid and remain accessible to keyboard users. */
const slotTime=(minute:number)=>`${String(Math.floor(minute/60)).padStart(2,'0')}:${String(minute%60).padStart(2,'0')}`;
/** Event labels retain exact start/end times; short blocks use a single line to avoid clipping their title. */
function EventCard({event,day,writable,onEdit,compact=false,style}:{event:CalendarEvent;day:string;writable:boolean;onEdit:(event:CalendarEvent)=>void;compact?:boolean;style?:CSSProperties}) {
  const time=event.allDay?'Dia inteiro':`${format(event.start,{hour:'2-digit',minute:'2-digit'})} – ${format(event.end,{hour:'2-digit',minute:'2-digit'})}`;
  const description=`${event.title}, ${format(day,{day:'numeric',month:'long'})}, ${time}`;
  const content=<>{compact&&!event.allDay&&<span>{format(event.start,{hour:'2-digit',minute:'2-digit'})}</span>}<strong>{event.title}</strong>{!compact&&!event.allDay&&<span>{format(event.start,{hour:'2-digit',minute:'2-digit'})}</span>}{!compact&&event.location&&<small>{event.location}</small>}</>;
  const className=`calendar-event-card ${compact?'is-compact':''} ${event.allDay?'is-all-day':''}`;
  if(writable&&event.editable)return <button className={className} style={style} title={description} aria-label={'Editar evento: '+description} onClick={()=>onEdit(event)}>{content}</button>;
  if(event.url)return <a className={className} style={style} href={event.url} target="_blank" rel="noreferrer" title={description} aria-label={'Abrir no Google: '+description}>{content}</a>;
  return <div className={className} style={style} title={description} aria-label={description}>{content}</div>;
}
/** Deadlines stay untimed and visually distinct from Google events; opening one goes to the task workspace. */
function TaskChip({task,onOpen}:{task:Task;onOpen:()=>void}) {
  return <button className="calendar-task-chip" title={task.title} aria-label={'Abrir tarefa: '+task.title} onClick={onOpen}><ListTodo size={12}/><span>{task.title}</span></button>;
}
/** Week/day views share one scroll area, sticky day headers, a full 24-hour scale and overlapping lanes. */
function TimeGrid(props:BoardProps) {
  const {days,date,today,now,mode,events,tasks,writable,loading,onDate,onCreate,onEdit,onTask}=props;
  const scroll=useRef<HTMLDivElement>(null);
  useEffect(()=>{
    const node=scroll.current;if(!node)return;
    node.scrollTop=8*CALENDAR_HOUR_HEIGHT;
    const index=days.indexOf(today)>=0?days.indexOf(today):days.indexOf(date);
    if(node.scrollWidth>node.clientWidth&&index>=0)node.scrollLeft=Math.max(0,52+index*110-52);
  },[days[0],mode]);
  const nowTime=calendarDate(now,true),minutes=Number(nowTime.slice(11,13))*60+Number(nowTime.slice(14,16));
  const columns={gridTemplateColumns:`52px repeat(${days.length},minmax(0,1fr))`} as CSSProperties;
  /** Arrow keys navigate half-hour slots while Tab reaches each day and event without traversing every empty slot. */
  function navigateSlot(event:KeyboardEvent<HTMLButtonElement>,day:string,minute:number){
    if(!['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(event.key))return;
    event.preventDefault();
    const nextMinute=Math.max(0,Math.min(1410,minute+(event.key==='ArrowUp'?-30:event.key==='ArrowDown'?30:0)));
    const nextDay=days[Math.max(0,Math.min(days.length-1,days.indexOf(day)+(event.key==='ArrowLeft'?-1:event.key==='ArrowRight'?1:0)))];
    scroll.current?.querySelector<HTMLButtonElement>(`[data-slot="${nextDay}T${slotTime(nextMinute)}"]`)?.focus();
  }
  return <section className={`panel calendar-sheet calendar-sheet--${mode}`} aria-label={mode==='week'?'Agenda da semana':'Agenda do dia'} aria-busy={loading}>
    <div className="calendar-scroll" ref={scroll} tabIndex={0} role="region" aria-label="Grade de horários; role para ver os outros horários e dias">
      <div className="calendar-time-content">
        <div className="calendar-sticky-top">
          <div className="calendar-day-headers" style={columns}><span className="calendar-zone">GMT−3</span>{days.map(day=><button key={day} className={`calendar-day-header ${day===today?'is-today':''}`} aria-label={'Ver dia '+format(day,{day:'numeric',month:'long'})} onClick={()=>onDate(day)}><span>{format(day,{weekday:'short'}).replace('.','')}</span><strong>{Number(day.slice(-2))}</strong></button>)}</div>
          <div className="calendar-all-day-row" style={columns}><span className="calendar-all-day-label">Dia inteiro<br/>& prazos</span>{days.map(day=>{
            const allDay=events.filter(event=>event.allDay&&calendarOccurs(event,day)),due=tasks.filter(task=>(task.scheduledFor??task.due)===day);
            return <div className="calendar-all-day-cell" key={day}>{allDay.map(event=><EventCard key={event.id} event={event} day={day} writable={writable} onEdit={onEdit} compact/>)}{due.map(task=><TaskChip key={task.id} task={task} onOpen={onTask}/>)}{!allDay.length&&!due.length&&<span className="calendar-no-deadlines" aria-hidden="true">—</span>}</div>;
          })}</div>
        </div>
        <div className="calendar-hours-grid" style={columns}><div className="calendar-hour-axis" aria-hidden="true">{Array.from({length:24},(_,hour)=><span key={hour} style={{top:hour*CALENDAR_HOUR_HEIGHT}}>{String(hour).padStart(2,'0')}:00</span>)}</div>{days.map(day=><div key={day} className={`calendar-time-column ${day===today?'is-today':''}`} aria-label={format(day,{weekday:'long',day:'numeric',month:'long'})}>
          {Array.from({length:48},(_,index)=>{const minute=index*30,time=slotTime(minute),className=`calendar-hour-slot ${index%2?'is-half-hour':''}`;return writable?<button key={index} className={className} tabIndex={minute===540?0:-1} data-slot={`${day}T${time}`} onKeyDown={event=>navigateSlot(event,day,minute)} disabled={loading} aria-label={`Criar evento em ${format(day,{day:'numeric',month:'long'})} às ${time}`} onClick={()=>onCreate(day,`${day}T${time}`)} />:<div key={index} className={className}/>;})}
          {calendarSegments(events,day).map(segment=><EventCard key={segment.event.id} event={segment.event} day={day} writable={writable} onEdit={onEdit} compact={segment.end-segment.start<50} style={{position:'absolute',top:segment.start*CALENDAR_HOUR_HEIGHT/60,height:Math.min(1440-segment.start,Math.max(24,segment.end-segment.start))*CALENDAR_HOUR_HEIGHT/60,left:`calc(${segment.lane/segment.columns*100}% + 3px)`,width:`calc(${100/segment.columns}% - 6px)`}}/>)}
          {day===nowTime.slice(0,10)&&<div className="calendar-now-line" style={{top:minutes*CALENDAR_HOUR_HEIGHT/60}} aria-label={'Agora, '+format(now,{hour:'2-digit',minute:'2-digit'})}><span/></div>}
        </div>)}</div>
      </div>
    </div>
    <div className="calendar-sheet-note"><span><i className="calendar-event-dot"/>Eventos</span><span><ListTodo size={12}/>Prazos de tarefas</span><small>{writable?'Clique em um horário para criar um evento.':'Horário de São Paulo.'}</small><small className="calendar-mobile-hint">Deslize para ver os outros dias.</small></div>
  </section>;
}
/** Month cells show event titles and task deadlines, including the dates on adjacent visible weeks. */
function MonthGrid({days,date,today,events,tasks,writable,loading,onDate,onCreate,onEdit,onTask}:BoardProps) {
  return <section className="panel calendar-month-sheet" aria-label="Calendário do mês" aria-busy={loading}>
    <div className="calendar-month-scroll" tabIndex={0} role="region" aria-label="Grade do mês; role para ver os outros dias">
      <div className="calendar-month-content"><div className="calendar-month-weekdays">{['Seg','Ter','Qua','Qui','Sex','Sáb','Dom'].map(day=><span key={day}>{day}</span>)}</div><div className="calendar-month-cells">{days.map(day=>{
        const entries=events.filter(event=>calendarOccurs(event,day)).sort((a,b)=>Number(b.allDay)-Number(a.allDay)||a.start.localeCompare(b.start)),due=tasks.filter(task=>(task.scheduledFor??task.due)===day);
        const total=entries.length+due.length,visibleEvents=entries.slice(0,3),visibleTasks=due.slice(0,Math.max(0,3-visibleEvents.length));
        return <div key={day} className={`calendar-month-cell ${day.slice(0,7)!==date.slice(0,7)?'is-outside':''} ${day===today?'is-today':''}`}><div className="calendar-month-cell-heading"><button aria-label={'Ver dia '+format(day,{day:'numeric',month:'long'})} onClick={()=>onDate(day)}>{Number(day.slice(-2))}</button>{writable&&<button className="calendar-month-add" aria-label={'Criar evento em '+format(day,{day:'numeric',month:'long'})} onClick={()=>onCreate(day,undefined,true)} disabled={loading}><Plus size={13}/></button>}</div>{visibleEvents.map(event=><EventCard key={event.id} event={event} day={day} writable={writable} onEdit={onEdit} compact/>)}{visibleTasks.map(task=><TaskChip key={task.id} task={task} onOpen={onTask}/>)}{total>3&&<button className="calendar-more" onClick={()=>onDate(day)}>+{total-3} mais</button>}</div>;
      })}</div></div>
    </div>
    <div className="calendar-sheet-note"><span><i className="calendar-event-dot"/>Eventos</span><span><ListTodo size={12}/>Prazos de tarefas</span><small>Clique no dia para ver os horários.</small></div>
  </section>;
}
/** Switches presentation without changing the selected Google calendar or moving task/event data. */
export default function CalendarBoard(props:BoardProps) {return props.mode==='month'?<MonthGrid {...props}/>:<TimeGrid {...props}/>;}
