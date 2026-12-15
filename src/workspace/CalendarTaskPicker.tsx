/** Copies an existing pending task's title into an event draft without importing task dates or private notes. */
import {useMemo,useState} from 'react';
import {Check,Flag,ListTodo,Search} from 'lucide-react';
import {priorities,taskSizes,type Task} from '../../shared/domain';
import {normalizeSearch,taskSize} from '../../shared/task-workspace';

/** Prioritizes important tasks, then nearer deadlines, shorter effort and Portuguese title ties. */
const compareTasks=(a:Task,b:Task)=>priorities.indexOf(a.priority)-priorities.indexOf(b.priority)
  ||(a.due||'9999').localeCompare(b.due||'9999')
  ||taskSizes.indexOf(taskSize(a))-taskSizes.indexOf(taskSize(b))
  ||a.title.localeCompare(b.title,'pt-BR',{numeric:true,sensitivity:'base'})||a.id.localeCompare(b.id);
/** Keeps date-only deadlines in the same DD.MM.YY format as the task table. */
const deadlineLabel=(date:string)=>{const [year,month,day]=date.split('-');return `${day}.${month}.${year.slice(-2)}`;};

/** Selecting a task changes only the event title; the parent retains its current start/end and location. */
export default function CalendarTaskPicker({tasks,onPick}:{tasks:Task[];onPick:(task:Task)=>void}) {
  const [query,setQuery]=useState(''),[selected,setSelected]=useState('');
  const matches=useMemo(()=>tasks.filter(task=>task.status!=='Concluída'&&normalizeSearch(task.title+' '+task.client+' '+task.project).includes(normalizeSearch(query))).sort(compareTasks),[tasks,query]);
  return <details className="calendar-task-picker"><summary><ListTodo size={16}/>Usar título de uma tarefa</summary><div className="calendar-task-picker-body"><label className="calendar-task-search"><Search size={15}/><input type="search" aria-label="Buscar tarefa para agendar" placeholder="Buscar na lista de tarefas…" value={query} onChange={event=>setQuery(event.target.value)}/></label><small className="calendar-task-order">Prioridade → prazo → duração</small><div className="calendar-task-results" aria-label="Tarefas disponíveis">{matches.slice(0,40).map(task=><button type="button" key={task.id} aria-label={'Usar tarefa '+task.title} aria-pressed={selected===task.id} onClick={()=>{setSelected(task.id);onPick(task);}}><span><strong>{task.title}</strong><small>{[task.client,task.project].filter(Boolean).join(' · ')||(task.scope==='academic'?'Faculdade':'Pessoal')}</small><small className="calendar-task-meta"><span><Flag size={11} fill="currentColor" aria-hidden="true"/>Prioridade {task.priority.toLowerCase()}</span><span>{taskSize(task)}</span><span>{task.due?'até '+deadlineLabel(task.due):'Sem prazo'}</span></small></span>{selected===task.id&&<Check size={16}/>}</button>)}{!matches.length&&<p>Nenhuma tarefa encontrada.</p>}{matches.length>40&&<p>Refine a busca para encontrar outras tarefas.</p>}</div><small>Escolha uma tarefa para preencher o título do evento.</small></div></details>;
}
