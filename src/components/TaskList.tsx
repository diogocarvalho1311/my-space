import { useEffect, useRef, useState } from 'react';
import { CalendarDays, Check, CheckCheck, ChevronDown, ListTodo, Pencil, Trash2, X } from 'lucide-react';
import { today, type State, type Task } from '../../shared/domain';
import { useRuntime } from './SessionGate';
import { demoClientLabel } from '../../shared/workspaces';
import { plannedDay, projectName, taskSize } from '../../shared/task-workspace';

/** Batch actions are persisted once by the controller; selection belongs to this filtered list. */
interface Props {tasks:Task[];state:State;busy:boolean;readOnly:boolean;onEdit:(task:Task)=>void;onStatus:(task:Task,status:Task['status'])=>void;onCreate:()=>void;onBatch:(ids:string[],action:'complete'|'delete')=>Promise<boolean>}
/** Formats date-only values without timezone drift. */
export const dateLabel=(date:string):string=>new Date(`${date}T12:00:00Z`).toLocaleDateString('pt-BR',{day:'2-digit',month:'short',timeZone:'UTC'});
/** Native checkboxes select rows, including the entire filtered list beyond the visible first page. */
export default function TaskList({tasks,state,busy,readOnly,onEdit,onStatus,onCreate,onBatch}:Props) {
  const {demo}=useRuntime();
  const [limit,setLimit]=useState(30),[selected,setSelected]=useState<Set<string>>(()=>new Set());
  const selectAll=useRef<HTMLInputElement>(null),identity=tasks.map(task=>task.id).join('|');
  useEffect(()=>{setLimit(30);setSelected(new Set());},[identity]);
  useEffect(()=>{if(selectAll.current)selectAll.current.indeterminate=selected.size>0&&selected.size<tasks.length;},[selected,tasks.length]);
  /** Clears the selection only when the complete batch has been confirmed by the server. */
  async function batch(action:'complete'|'delete'){if(await onBatch([...selected],action))setSelected(new Set());}
  return tasks.length?<>{!readOnly&&<div className={`selection-toolbar ${selected.size?'has-selection':''}`}><label><input ref={selectAll} type="checkbox" aria-label={`Selecionar todas as ${tasks.length} tarefas`} disabled={busy} checked={selected.size===tasks.length} onChange={event=>setSelected(event.target.checked?new Set(tasks.map(task=>task.id)):new Set())}/><span>{selected.size?`${selected.size} selecionadas`:'Selecionar tarefas'}</span></label>{selected.size>0&&<div className="selection-actions"><button className="button primary" disabled={busy||!tasks.some(task=>selected.has(task.id)&&task.status!=='Concluída')} onClick={()=>batch('complete')}><CheckCheck size={15}/>Concluir selecionadas</button><button className="button" disabled={busy} onClick={()=>batch('delete')}><Trash2 size={15}/>Excluir selecionadas</button><button className="icon-button" disabled={busy} aria-label="Limpar seleção" onClick={()=>setSelected(new Set())}><X size={16}/></button></div>}</div>}
    <div className="task-list">{tasks.slice(0,limit).map(task=>{
    const done=task.status==='Concluída',late=!done&&!!task.due&&task.due<today(),planned=plannedDay(task,state),client=demo?demoClientLabel(task.client):task.client,subtitle=demo?demoClientLabel(projectName(task)):projectName(task);
    return <article className={`task-item ${done?'completed':''} ${selected.has(task.id)?'is-selected':''}`} key={task.id}>
      {readOnly?<span className={`task-check ${done?'checked':''}`} aria-label={done?'Concluída':'Pendente'}>{done&&<Check size={16}/>}</span>:<input className="task-selection" type="checkbox" aria-label={`Selecionar ${task.title}`} checked={selected.has(task.id)} disabled={busy} onChange={event=>{const checked=event.target.checked;setSelected(current=>{const next=new Set(current);if(checked)next.add(task.id);else next.delete(task.id);return next;});}}/>}
      <button className="task-copy" onClick={()=>onEdit(task)}><strong>{task.title}</strong><span>{subtitle}{client&&task.project?` · ${client}`:''}{task.priority==='Alta'?' · Prioridade alta':''}</span></button>
      <span className={`tag size-${taskSize(task)}`}>{taskSize(task)}</span>
      <div className="task-date">{task.due?<span className={late?'late':''}><CalendarDays size={14}/>{late?'Atrasada · ':''}{dateLabel(task.due)}</span>:<span className="muted">Sem prazo</span>}{planned&&<small>Fazer {planned===today()?'hoje':dateLabel(planned)}</small>}</div>
      <label className={`status-select status-${done?'done':task.status==='Em andamento'?'doing':'todo'}`}><span className="sr-only">Status de {task.title}</span><select value={task.status} disabled={busy||readOnly} onChange={event=>onStatus(task,event.target.value as Task['status'])}><option>A fazer</option><option>Em andamento</option><option>Concluída</option></select><ChevronDown size={13}/></label>
      <button className="icon-button edit-task" aria-label={`Abrir ${task.title}`} onClick={()=>onEdit(task)}><Pencil size={15}/></button>
    </article>;
  })}</div>{tasks.length>limit&&<div className="task-list-footer"><span>{limit} de {tasks.length} tarefas</span><button className="button" onClick={()=>setLimit(current=>current+30)}>Ver mais tarefas</button></div>}</>:<div className="empty"><span className="empty-icon"><ListTodo size={28}/></span><h3>Nada por aqui.</h3><p>Experimente outro filtro ou adicione seu próximo passo.</p>{!readOnly&&<button className="button" onClick={onCreate}>Adicionar item</button>}</div>;
}
