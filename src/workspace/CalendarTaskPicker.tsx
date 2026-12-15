/** Copies an existing pending task's title into an event draft without importing task dates or private notes. */
import {useMemo,useState} from 'react';
import {Check,ListTodo,Search} from 'lucide-react';
import type {Task} from '../../shared/domain';

/** Selecting a task changes only the event title; the parent retains its current start/end and location. */
export default function CalendarTaskPicker({tasks,onPick}:{tasks:Task[];onPick:(task:Task)=>void}) {
  const [query,setQuery]=useState(''),[selected,setSelected]=useState('');
  const normalize=(value:string)=>value.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
  const matches=useMemo(()=>tasks.filter(task=>task.status!=='Concluída'&&normalize(task.title+' '+task.client+' '+task.project).includes(normalize(query))),[tasks,query]);
  return <details className="calendar-task-picker"><summary><ListTodo size={16}/>Usar título de uma tarefa</summary><div className="calendar-task-picker-body"><label className="calendar-task-search"><Search size={15}/><input type="search" aria-label="Buscar tarefa para agendar" placeholder="Buscar na lista de tarefas…" value={query} onChange={event=>setQuery(event.target.value)}/></label><div className="calendar-task-results" aria-label="Tarefas disponíveis">{matches.slice(0,40).map(task=><button type="button" key={task.id} aria-label={'Usar tarefa '+task.title} aria-pressed={selected===task.id} onClick={()=>{setSelected(task.id);onPick(task);}}><span><strong>{task.title}</strong><small>{[task.client,task.project].filter(Boolean).join(' · ')||(task.scope==='academic'?'Faculdade':'Pessoal')}</small></span>{selected===task.id&&<Check size={16}/>}</button>)}{!matches.length&&<p>Nenhuma tarefa encontrada.</p>}{matches.length>40&&<p>Refine a busca para encontrar outras tarefas.</p>}</div><small>Escolha uma tarefa para preencher o título do evento.</small></div></details>;
}
