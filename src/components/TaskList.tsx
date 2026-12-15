import { useEffect, useRef, useState } from 'react';
import { CalendarDays, Check, CheckCheck, ChevronDown, Flag, ListTodo, Pencil, Trash2, X } from 'lucide-react';
import { today, type State, type Task } from '../../shared/domain';
import { useRuntime } from './SessionGate';
import { demoClientLabel } from '../../shared/workspaces';
import { plannedDay, projectName, taskSize } from '../../shared/task-workspace';
import InlineTaskEditor, { type InlineTaskField, type InlineTaskValues } from './InlineTaskEditor';
import { useConfirm } from './ConfirmProvider';

/** Batch actions are persisted once by the controller; selection belongs to this filtered list. */
interface Props {tasks:Task[];state:State;busy:boolean;readOnly:boolean;onEdit:(task:Task)=>void;onSchedule:(task:Task)=>void;onStatus:(task:Task,status:Task['status'])=>void;onCreate:()=>void;onBatch:(ids:string[],action:'complete'|'delete')=>Promise<boolean>;onInlineSave:(id:string,values:Partial<InlineTaskValues>)=>Promise<boolean>;onDirtyChange:(dirty:boolean)=>void}
/** Formats date-only values without timezone drift. */
export const dateLabel=(date:string):string=>new Date(`${date}T12:00:00Z`).toLocaleDateString('pt-BR',{day:'2-digit',month:'short',timeZone:'UTC'});
/** Displays a date-only deadline as DD.MM.YY without timezone conversion. */
const deadlineLabel=(date:string):string=>{const [year,month,day]=date.split('-');return `${day}.${month}.${year.slice(-2)}`;};
/** Task rows show effort and priority separately; checkboxes select the complete filtered list. */
export default function TaskList({tasks,state,busy,readOnly,onEdit,onSchedule,onStatus,onCreate,onBatch,onInlineSave,onDirtyChange}:Props) {
  const {demo}=useRuntime(),ask=useConfirm();
  const [editing,setEditing]=useState<{task:Task;focus:InlineTaskField}|null>(null),[inlineDirty,setInlineDirty]=useState(false);
  const controlsBusy=busy||!!editing;
  useEffect(()=>{onDirtyChange(inlineDirty);},[inlineDirty,onDirtyChange]);
  useEffect(()=>()=>onDirtyChange(false),[onDirtyChange]);
  /** Prevents another row or its details form from silently replacing a typed draft. */
  async function discardInline(){return !inlineDirty||await ask('Descartar as alterações desta tarefa?',{title:'Alterações não salvas',accept:'Descartar'});}
  /** Moves editing into the clicked row and focuses its requested cell. */
  async function startInline(task:Task,focus:InlineTaskField){if(busy||readOnly||!await discardInline())return;setInlineDirty(false);setEditing({task,focus});}
  /** Clears the row only after a successful save or an explicit cancellation. */
  function closeInline(){const id=editing?.task.id;setInlineDirty(false);setEditing(null);if(id)requestAnimationFrame(()=>document.querySelector<HTMLButtonElement>(`[data-task-id="${CSS.escape(id)}"] .task-copy`)?.focus());}
  /** The full task form remains available for project, notes, status and planning details. */
  async function details(task:Task){if(busy||!await discardInline())return;closeInline();onEdit(task);}
  const [limit,setLimit]=useState(30),[selected,setSelected]=useState<Set<string>>(()=>new Set());
  const selectAll=useRef<HTMLInputElement>(null),identity=tasks.map(task=>task.id).join('|');
  useEffect(()=>{setLimit(30);setSelected(new Set());},[identity]);
  useEffect(()=>{if(selectAll.current)selectAll.current.indeterminate=selected.size>0&&selected.size<tasks.length;},[selected,tasks.length]);
  /** Clears the selection only when the complete batch has been confirmed by the server. */
  async function batch(action:'complete'|'delete'){if(await onBatch([...selected],action))setSelected(new Set());}
  // Keep a draft mounted when a concurrent edit moves its task out of the current filter or page.
  const visibleTasks=tasks.slice(0,limit);
  if(editing&&!visibleTasks.some(task=>task.id===editing.task.id))visibleTasks.unshift(editing.task);
  return (tasks.length||editing)?<>{!readOnly&&<div className={`selection-toolbar ${selected.size?'has-selection':''}`}><label><input ref={selectAll} type="checkbox" aria-label={`Selecionar todas as ${tasks.length} tarefas`} disabled={controlsBusy} checked={selected.size===tasks.length} onChange={event=>setSelected(event.target.checked?new Set(tasks.map(task=>task.id)):new Set())}/><span>{selected.size?`${selected.size} selecionadas`:'Selecionar tarefas'}</span></label>{selected.size>0&&<div className="selection-actions"><button className="button primary" disabled={controlsBusy||!tasks.some(task=>selected.has(task.id)&&task.status!=='Concluída')} onClick={()=>batch('complete')}><CheckCheck size={15}/>Concluir selecionadas</button><button className="button" disabled={controlsBusy} onClick={()=>batch('delete')}><Trash2 size={15}/>Excluir selecionadas</button><button className="icon-button" disabled={controlsBusy} aria-label="Limpar seleção" onClick={()=>setSelected(new Set())}><X size={16}/></button></div>}</div>}
    <div className="task-list">{visibleTasks.map(task=>{
    const done=task.status==='Concluída',late=!done&&!!task.due&&task.due<today(),planned=plannedDay(task,state),client=demo?demoClientLabel(task.client):task.client,subtitle=demo?demoClientLabel(projectName(task)):projectName(task);
    if(editing?.task.id===task.id)return <article key={task.id} data-task-id={task.id} className="task-item is-editing"><InlineTaskEditor task={editing.task} focus={editing.focus} busy={busy} onDirtyChange={setInlineDirty} onSave={values=>onInlineSave(task.id,values)} onClose={closeInline} onDetails={()=>{closeInline();onEdit(task);}}/></article>;
    return <article className={`task-item ${done?'completed':''} ${selected.has(task.id)?'is-selected':''}`} key={task.id} data-task-id={task.id}>
      {readOnly?<span className={`task-check ${done?'checked':''}`} aria-label={done?'Concluída':'Pendente'}>{done&&<Check size={16}/>}</span>:<input className="task-selection" type="checkbox" aria-label={`Selecionar ${task.title}`} checked={selected.has(task.id)} disabled={controlsBusy} onChange={event=>{const checked=event.target.checked;setSelected(current=>{const next=new Set(current);if(checked)next.add(task.id);else next.delete(task.id);return next;});}}/>}
      <div className="task-title-cell"><button className="task-copy" disabled={busy} title={readOnly?'Ver detalhes':'Editar nome na tabela'} onClick={()=>readOnly?void details(task):void startInline(task,'title')}><strong>{task.title}</strong><span>{subtitle}{client&&task.project?` · ${client}`:''}</span></button>{!readOnly&&!done&&<button className="task-schedule" disabled={controlsBusy} aria-label={'Agendar '+task.title} onClick={()=>onSchedule(task)}><CalendarDays size={12}/>Agendar</button>}</div>
      <button className={`tag task-cell-button size-${taskSize(task)}`} disabled={controlsBusy||readOnly} aria-label={`Editar duração de ${task.title}`} onClick={()=>void startInline(task,'size')}>{taskSize(task)}</button>
      <button className="task-priority task-cell-button" data-priority={task.priority} disabled={controlsBusy||readOnly} aria-label={`Editar prioridade de ${task.title}: ${task.priority.toLowerCase()}`} onClick={()=>void startInline(task,'priority')}><Flag size={14} fill="currentColor" aria-hidden="true"/><span><small>Prioridade</small><strong>{task.priority}</strong></span></button>
      <button className="task-date task-cell-button" disabled={controlsBusy||readOnly} aria-label={`Editar prazo de ${task.title}`} onClick={()=>void startInline(task,'due')}>{task.due?<span className={late?'late':''} title={late?'Prazo vencido':undefined}><CalendarDays size={14}/>até {deadlineLabel(task.due)}</span>:<span className="muted">Sem prazo</span>}{planned&&<small>Fazer {planned===today()?'hoje':dateLabel(planned)}</small>}</button>
      <label className={`status-select status-${done?'done':task.status==='Em andamento'?'doing':'todo'}`}><span className="sr-only">Status de {task.title}</span><select value={task.status} disabled={controlsBusy||readOnly} onChange={event=>onStatus(task,event.target.value as Task['status'])}><option>A fazer</option><option>Em andamento</option><option>Concluída</option></select><ChevronDown size={13}/></label>
      <button className="icon-button edit-task" disabled={busy} aria-label={`Abrir ${task.title}`} onClick={()=>void details(task)}><Pencil size={15}/></button>
    </article>;
  })}</div>{tasks.length>limit&&<div className="task-list-footer"><span>{limit} de {tasks.length} tarefas</span><button className="button" onClick={()=>setLimit(current=>current+30)}>Ver mais tarefas</button></div>}</>:<div className="empty"><span className="empty-icon"><ListTodo size={28}/></span><h3>Nada por aqui.</h3><p>Experimente outro filtro ou adicione seu próximo passo.</p>{!readOnly&&<button className="button" onClick={onCreate}>Adicionar item</button>}</div>;
}
