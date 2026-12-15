/** Personal platform hosting agenda, task planning and the existing finance ledger. */
import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { ArrowLeft, CalendarDays, CheckCheck, ChevronLeft, ChevronRight, ListTodo, LoaderCircle, Plus, Search, X } from 'lucide-react';
import { addDays, today, weekStart, type Project, type Report, type State, type Task } from '../shared/domain';
import { plannedDay, taskOverview, workspaceTasks, type TaskFilters } from '../shared/task-workspace';
import { apiFetch, useRuntime } from './components/SessionGate';
import { useConfirm } from './components/ConfirmProvider';
import TaskForm from './components/TaskForm';
import type { InlineTaskValues } from './components/InlineTaskEditor';
import TaskList, { dateLabel } from './components/TaskList';
import Projects from './components/Projects';
import Reports from './components/Reports';
import WorkspaceSettings from './components/WorkspaceSettings';
import ProjectForm from './components/ProjectForm';
import { parseLocation, workspaceUrl, scopedState, spaceLabels as ownerSpaceLabels, demoSpaceLabels, spacePages, spaceReportGroup, spaceTaskDefaults, taskSpace, workspaceProjects, type ProjectView, type WorkspaceLocation } from '../shared/workspaces';
import { WorkspaceShell } from './workspace/WorkspaceShell';
import Agenda from './workspace/Agenda';
import CalendarTaskScheduler from './workspace/CalendarTaskScheduler';
import { BrandMark } from './workspace/BrandMark';

/** Finance assets load only when opening the financial module. */
const FinanceWorkspace=lazy(()=>import('./finance/FinanceWorkspace'));
/** Empty data lets Agenda and Finanças open independently of task loading. */
const initialState:State={tasks:[],blocks:[],timeEntries:[],availability:{},reports:[],projects:[],revision:0};

const initialFilters:TaskFilters={query:'',period:'all',size:'',scope:'',project:'',status:''};
/** New records use qualitative effort, with legacy numerical fields kept only for compatibility. */
const newTask=():Task=>({id:'',title:'',client:'',scope:'personal',project:'',priority:'Média',status:'A fazer',size:'Média',scheduledFor:null,due:null,estimate:0,notes:'',completedAt:null,notionId:null,notionUrl:null,dirty:false,example:false,actual:0,personalType:'task'});
/** Main controller keeps task transport separate from the reusable shell and presentation. */
export default function App() {
  const {readOnly,demo,logout,authenticated}=useRuntime(),spaceLabels=demo?demoSpaceLabels:ownerSpaceLabels;
  const ask=useConfirm();
  const [state,setState]=useState<State>(initialState),[loaded,setLoaded]=useState(false),[location,setLocation]=useState<WorkspaceLocation>(()=>parseLocation(window.location.search,window.location.pathname));
  const {page,space,financeTab='transactions'}=location,module=location.module??'tasks';
  const [taskDirty,setTaskDirty]=useState(false),[taskEditVersion,setTaskEditVersion]=useState(0);
  const [calendarTask,setCalendarTask]=useState<Task|null>(null);
  const [calendarDirty,setCalendarDirty]=useState(false),[calendarBusy,setCalendarBusy]=useState(false);
  const [financeDirty,setFinanceDirty]=useState(false),[financeBusy,setFinanceBusy]=useState(false);
  const [projectEditor,setProjectEditor]=useState<(Project&{originalName?:string})|null>(null);
  const [filters,setFilters]=useState<TaskFilters>(initialFilters),[editor,setEditor]=useState<Task|null>(null);
  const [busy,setBusy]=useState(false),[syncing,setSyncing]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
  const [week,setWeek]=useState(weekStart()),[day,setDay]=useState(today),[reportDirty,setReportDirty]=useState(false);
  const [notion,setNotion]=useState(false),[undoIds,setUndoIds]=useState<string[]>([]);
  const writing=useRef(false),loadVersion=useRef(0),dirtyRef=useRef(false);
  dirtyRef.current=reportDirty||financeDirty||calendarDirty||taskDirty;
  /** Fetches one consistent state and ignores responses superseded by a newer load. */
  async function load() {
    const version=++loadVersion.current;
    const response=await apiFetch('/api/state');
    if(!response.ok)throw new Error('Não foi possível carregar suas tarefas. Tente novamente.');
    const next=await response.json() as State;
    if(version===loadVersion.current){setState(next);setLoaded(true);}
  }
  useEffect(()=>{void load().catch(cause=>setError(cause.message));void apiFetch('/api/notion').then(response=>response.ok?response.json():null).then(value=>setNotion(!!value?.configured)).catch(()=>{});},[]);
  useEffect(()=>{const timer=setInterval(()=>setDay(today()),60000);return()=>clearInterval(timer);},[]);
  useEffect(()=>{if(!notice)return;const timer=setTimeout(()=>{setNotice('');setUndoIds([]);},10000);return()=>clearTimeout(timer);},[notice]);
  useEffect(()=>{const handler=(event:BeforeUnloadEvent)=>{if(dirtyRef.current){event.preventDefault();}};window.addEventListener('beforeunload',handler);return()=>window.removeEventListener('beforeunload',handler);},[]);
  /** Sends revision-checked mutations; failed writes keep the editor and its current input open. */
  async function mutate(path:string,body:object={},method='POST'):Promise<boolean> {
    if(!loaded||writing.current||readOnly)return false;
    writing.current=true;setBusy(true);setError('');
    try {
      const response=await apiFetch(`/api${path}`,{method,headers:{'Content-Type':'application/json'},body:JSON.stringify({...body,revision:state.revision})});
      const result=await response.json();
      if(!response.ok){if(response.status===409)await load();throw new Error(result.error||'Não foi possível salvar.');}
      loadVersion.current++;setState(result);return true;
    }catch(cause){setError(cause instanceof Error?cause.message:'Confira sua conexão e tente novamente.');return false;}
    finally{writing.current=false;setBusy(false);}
  }
  /** Reuses current server fields so a status toggle never resets size or dates. */
  async function save(task:Task):Promise<boolean> {
    const input={title:task.title,client:task.client,scope:task.scope,project:task.project,priority:task.priority,status:task.status,size:task.size??'Média',scheduledFor:task.scheduledFor??null,due:task.due,notes:task.notes,personalType:task.project?'project':'task',projectId:task.projectId??null,academicKind:task.academicKind};
    const ok=await mutate(task.id?`/tasks/${task.id}`:'/tasks',input,task.id?'PUT':'POST');
    if(ok)setNotice(task.id?'Tarefa atualizada.':'Tarefa criada.');return ok;
  }
  /** Merges only the edited cells into the current task so notes and project membership survive retries. */
  async function saveInline(id:string,values:Partial<InlineTaskValues>):Promise<boolean>{const task=state.tasks.find(task=>task.id===id);if(!task){setError('Esta tarefa não está mais disponível. Atualize a lista.');return false;}return save({...task,...values,scheduledFor:plannedDay(task,state)});}
  /** Archives tasks with a restore action instead of deleting the underlying history. */
  async function remove(task:Task):Promise<boolean> {
    if(!await ask(`Excluir “${task.title}”? Você poderá desfazer.`,{title:'Excluir tarefa?',accept:'Excluir',destructive:true}))return false;
    const ok=await mutate(`/tasks/${task.id}`,{},'DELETE');if(ok){setUndoIds([task.id]);setNotice('Tarefa excluída.');}return ok;
  }
  /** Guards navigation away from unsaved weekly report edits. */
  async function navigate(next:WorkspaceLocation) {
    if(writing.current||syncing||financeBusy||calendarBusy){setNotice('Aguarde o salvamento terminar.');return;}
    if(taskDirty&&!await ask('Descartar as alterações não salvas da tarefa?',{title:'Alterações não salvas',accept:'Descartar'}))return;
    if(calendarDirty&&!await ask('Descartar as alterações não salvas do evento?',{title:'Alterações não salvas',accept:'Descartar'}))return;
    if(financeDirty&&!await ask('Descartar as alterações não salvas das finanças?',{title:'Alterações não salvas',accept:'Descartar'}))return;
    const target={...next,module:next.module??'tasks'};
    if(reportDirty&&!await ask('Descartar as alterações não salvas do relatório?',{title:'Alterações não salvas',accept:'Descartar'}))return;
    setCalendarTask(null);setReportDirty(false);setFinanceDirty(false);setCalendarDirty(false);setTaskDirty(false);setTaskEditVersion(current=>current+1);setLocation(target);setFilters(initialFilters);setError('');
    history.replaceState(null,'',workspaceUrl(target,demo));window.scrollTo({top:0});
  }
  /** Explicit Notion import replaces the previous automatic background polling. */
  async function sync() {
    if(syncing||writing.current||readOnly)return;setSyncing(true);writing.current=true;setError('');
    try{const response=await apiFetch('/api/notion/sync',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'});const result=await response.json();if(!response.ok)throw new Error(result.error||'Não foi possível buscar as tarefas.');await load();setNotice(result.message||'Tarefas do Notion atualizadas.');}catch(cause){setError(cause instanceof Error?cause.message:'Verifique sua conexão.');}finally{setSyncing(false);writing.current=false;}
  }
  /** Downloads authenticated backups as blobs, including on the public demo route. */
  async function backup() {
    try{const response=await apiFetch('/api/backup');if(!response.ok)throw new Error('Não foi possível baixar o backup.');const url=URL.createObjectURL(await response.blob());const anchor=document.createElement('a');anchor.href=url;anchor.download=`minhas-tarefas-${today()}.json`;anchor.click();setTimeout(()=>URL.revokeObjectURL(url),1500);}catch(cause){setError(cause instanceof Error?cause.message:'Falha no backup.');}
  }
  /** Protects report edits when changing the reporting week. */
  async function changeWeek(next:string) {if(reportDirty&&!await ask('Trocar a semana e descartar as alterações não salvas?',{title:'Trocar semana?',accept:'Trocar semana'}))return;setReportDirty(false);setWeek(next);}

  const current=scopedState(state,space,page),allProjects=workspaceProjects(state),projects=workspaceProjects(scopedState(state,space));
  const selectedProject=projects.find(project=>project.key===location.project);
  const projectDetail=page==='projects'&&!!selectedProject;
  const listState=selectedProject?{...current,tasks:selectedProject.tasks}:current;
  const overview=taskOverview(current,day,weekStart(day));
  const tasks=workspaceTasks(listState,{...filters,project:''},day,weekStart(day));
  const reportGroup=spaceReportGroup(state,space),groups:[[string,string]]=[[reportGroup,spaceLabels[space]]];
  const sectionLabel=page==='projects'?'Projetos':page==='reports'?'Relatórios':page==='assignments'?'Trabalhos':page==='exams'?'Provas':page==='settings'?'Configurações':'Tarefas';
  const itemLabel=page==='assignments'?'Novo trabalho':page==='exams'?'Nova prova':'Nova tarefa';
  const title=selectedProject?.name??(page==='settings'?'Do seu jeito.':`${sectionLabel} ${space==='aurora'?`${demo?'do':'da'} ${spaceLabels.aurora}`:space==='horizonte'?`da ${spaceLabels.horizonte}`:space==='academic'?'da faculdade':space==='personal'?'pessoais':'de trabalho'}.`);
  const counts:Record<string,number>={};
  for(const id of ['aurora','horizonte','academic','personal','other-work'] as const)for(const leaf of spacePages(id))if(leaf!=='projects'&&leaf!=='reports')counts[`${id}:${leaf}`]=scopedState(state,id,leaf).tasks.filter(task=>task.status!=='Concluída').length;
  /** Applies one revision-checked request to the entire selected task set. */
  async function bulk(ids:string[],action:'complete'|'delete'):Promise<boolean> {
    if(!ids.length)return false;
    if(action==='delete'&&!await ask(`Excluir as ${ids.length} tarefas selecionadas? Você poderá desfazer.`,{title:'Excluir tarefas selecionadas?',accept:'Excluir tarefas',destructive:true}))return false;
    const ok=await mutate('/tasks/bulk',{ids,action});
    if(ok){setUndoIds(action==='delete'?ids:[]);setNotice(action==='delete'?`${ids.length} tarefas excluídas.`:`${ids.length} tarefas concluídas.`);}return ok;
  }
  /** Creates a project record in the active space independently of any task. */
  function createProject(){const owner=spaceTaskDefaults(space);setError('');setProjectEditor({id:'',name:'',notes:'',scope:owner.scope==='personal'?'personal':'client',client:owner.client});}
  /** Keeps named project ownership fixed on edits. */
  async function saveProject(project:Project){const ok=await mutate(project.id?`/projects/${project.id}`:'/projects',project,project.id?'PUT':'POST');if(ok)setNotice(project.id?'Projeto atualizado.':'Projeto criado.');return ok;}
  /** Deletes the grouping while retaining all tasks in their original workspace. */
  async function removeProject(project:Project){if(!await ask(`Excluir o projeto “${project.name}”? As tarefas continuarão neste espaço, sem projeto.`,{title:'Excluir projeto?',accept:'Excluir projeto',destructive:true}))return false;const ok=await mutate(`/projects/${project.id}`,{},'DELETE');if(ok)setNotice('Projeto excluído. As tarefas foram preservadas.');return ok;}
  /** Opens an existing task with any migrated planning day visible in the editor. */
  function edit(task:Task) {setError('');setEditor({...task,size:task.size??'Média',scheduledFor:plannedDay(task,state!)});}
  /** Starts a blank task in the selected project's context, if present. */
  function create(project:ProjectView|undefined=selectedProject) {setError('');setEditor({...newTask(),...spaceTaskDefaults(space),...(project?{scope:(project.project??project.tasks[0]).scope,client:(project.project??project.tasks[0]).client}:{}),academicKind:space==='academic'?(page==='assignments'?'assignment':page==='exams'?'exam':'task'):undefined,project:project?.name??'',projectId:project?.project?.id??null,...(filters.size?{size:filters.size as Task['size']}:{})});}

  return <WorkspaceShell location={location} onNavigate={navigate} counts={counts} hasOtherWork={state.tasks.some(task=>taskSpace(task)==='other-work')||(state.projects??[]).some(project=>taskSpace(project)==='other-work')} readOnly={readOnly} onLogout={logout?async()=>{if(writing.current||syncing||financeBusy||calendarBusy){setNotice('Aguarde o salvamento terminar.');return;}if(taskDirty&&!await ask('Descartar as alterações não salvas da tarefa e sair?',{title:'Alterações não salvas',accept:'Sair'}))return;if(calendarDirty&&!await ask('Descartar as alterações não salvas do evento e sair?',{title:'Alterações não salvas',accept:'Sair'}))return;if(financeDirty&&!await ask('Descartar as alterações não salvas das finanças e sair?',{title:'Alterações não salvas',accept:'Sair'}))return;if(!await ask('Sair do seu espaço?',{title:'Sair da conta',accept:'Sair'}))return;if(reportDirty&&!await ask('Seu relatório tem alterações não salvas. Sair mesmo assim?',{title:'Alterações não salvas',accept:'Sair'}))return;await logout();}:undefined}>
    {module==='agenda'&&authenticated&&<><Agenda tasks={state.tasks} onDirtyChange={setCalendarDirty} onBusyChange={setCalendarBusy} onOpen={module=>void navigate({...location,module})}/></>}
    {module==='finance'&&authenticated&&<Suspense fallback={<main className="page module-loading" role="status">Abrindo suas finanças…</main>}><FinanceWorkspace demo={demo} tab={financeTab} onTabChange={financeTab=>void navigate({...location,module:'finance',financeTab})} onDirtyChange={setFinanceDirty} onBusyChange={setFinanceBusy}/></Suspense>}
    {module==='tasks'&&!loaded&&<main className="page module-loading"><BrandMark/><h1>Suas tarefas</h1>{error?<><p role="alert">{error}</p><button className="button" onClick={()=>{setError('');void load().catch(cause=>setError(cause.message));}}>Tentar novamente</button></>:<p role="status"><LoaderCircle size={18} className="spinning"/>Abrindo suas tarefas…</p>}</main>}
    {module==='tasks'&&loaded&&<main className={`page${projectDetail?' project-detail':''}`}>{demo&&<div className="demo-banner">Demonstração · os dados abaixo são fictícios.</div>}
      <div className="page-heading"><div className="heading-copy"><p className="eyebrow">{spaceLabels[space].toUpperCase()}</p><div className="title-line"><h1>{title}</h1></div><p>{projectDetail?(selectedProject.notes||'Reúna aqui as tarefas para concluir este projeto.'):page==='projects'?'Um objetivo, seus próximos passos e tudo no mesmo lugar.':page==='reports'?'Reúna as entregas e planeje o que vem pela frente.':page==='settings'?'Suas integrações e uma cópia segura dos seus dados.':'Organize o que importa. Curta, média ou longa — você escolhe.'}</p></div>{(['tasks','assignments','exams','projects'].includes(page))&&!readOnly&&<button className="button primary new-task" disabled={busy||syncing||taskDirty} onClick={page==='projects'&&!projectDetail?createProject:()=>create()}><Plus size={18}/>{page==='projects'&&!projectDetail?'Novo projeto':itemLabel}</button>}</div>
      {error&&!editor&&!projectEditor&&<div className="notice error" role="alert"><p>{error}</p><button className="icon-button" aria-label="Fechar mensagem de erro" onClick={()=>setError('')}><X size={16}/></button></div>}
      {projectDetail&&<div className="project-detail-toolbar"><button className="text-button" onClick={()=>void navigate({space,page:'projects'})}><ArrowLeft size={15}/>Voltar aos projetos</button><span>{selectedProject.tasks.filter(task=>task.status==='Concluída').length} de {selectedProject.tasks.length} tarefas concluídas</span></div>}
      {(['tasks','assignments','exams'].includes(page)||projectDetail)&&<>{!projectDetail&&<div className="metrics"><article className="metric balance"><span className="metric-label">Para fazer<ListTodo size={19}/></span><div className="metric-value">{overview.pending}</div><p className="metric-note">{overview.sizes.map(item=>`${item.count} ${item.size.toLowerCase()}${item.count===1?'':'s'}`).join(' · ')}</p></article><article className="metric income"><span className="metric-label">Concluídas na semana<CheckCheck size={19}/></span><div className="metric-value">{overview.done}</div><p className="metric-note">Cada tarefa concluída é um avanço.</p></article><article className="metric expense"><span className="metric-label">Precisam de atenção<CalendarDays size={19}/></span><div className="metric-value">{overview.late}</div><p className="metric-note">{overview.late?'Com o prazo final vencido.':'Nenhum prazo final atrasado.'}</p></article></div>}
      <section className="panel tasks-panel" aria-label="Lista de tarefas"><div className="panel-heading"><div><h2>{projectDetail?'Tarefas do projeto':sectionLabel}</h2><p>{tasks.length} {tasks.length===1?'tarefa nesta seleção':'tarefas nesta seleção'}</p></div><div className="period-switch" aria-label="Período das tarefas">{([{id:'all',label:'Pendentes'},{id:'today',label:'Hoje'},{id:'week',label:'Esta semana'},{id:'done',label:'Concluídas'}] as const).map(({id,label})=><button key={id} disabled={busy||taskDirty} aria-pressed={filters.period===id} className={filters.period===id?'active':''} onClick={()=>setFilters(current=>({...current,period:id,status:''}))}>{label}</button>)}</div></div>
      <div className="filters"><label className="search-box"><Search size={18}/><input type="search" disabled={busy||taskDirty} aria-label="Buscar tarefas" placeholder="Buscar uma tarefa…" value={filters.query} onChange={event=>setFilters(current=>({...current,query:event.target.value}))}/></label><select disabled={busy||taskDirty} aria-label="Filtrar por tamanho" value={filters.size} onChange={event=>setFilters(current=>({...current,size:event.target.value}))}><option value="">Todos os tamanhos</option><option>Curta</option><option>Média</option><option>Longa</option></select>{(filters.query||filters.size)&&<button className="text-button" disabled={busy||taskDirty} onClick={()=>setFilters(current=>({...initialFilters,period:current.period}))}>Limpar</button>}</div>
      <TaskList key={`${taskEditVersion}:${space}:${page}:${location.project??''}:${filters.query}:${filters.size}:${filters.period}`} tasks={tasks} state={state} busy={busy||syncing} readOnly={readOnly} onEdit={edit} onSchedule={setCalendarTask} onCreate={()=>create()} onBatch={bulk} onInlineSave={saveInline} onDirtyChange={setTaskDirty} onStatus={(task,status)=>void save({...task,scheduledFor:plannedDay(task,state),status})}/></section></>}
      {page==='projects'&&!projectDetail&&<Projects projects={projects} readOnly={readOnly} onCreate={createProject} onAddTask={project=>create(project)} onEdit={project=>{const owner=project.tasks[0];setError('');setProjectEditor(project.project??{id:'',name:project.name,notes:project.notes,scope:owner.scope==='personal'?'personal':'client',client:owner.client,originalName:project.name});}} onOpen={project=>void navigate({space,page:'projects',project:project.key})}/>}
      {page==='reports'&&<><div className="week-toolbar"><button className="icon-button" aria-label="Semana anterior" onClick={()=>changeWeek(addDays(week,-7))}><ChevronLeft size={18}/></button><label><span className="sr-only">Semana do relatório</span><input type="date" value={week} onChange={event=>{if(event.target.value)void changeWeek(weekStart(event.target.value));}}/></label><span>{dateLabel(week)} a {dateLabel(addDays(week,6))}</span><button className="icon-button" aria-label="Próxima semana" onClick={()=>changeWeek(addDays(week,7))}><ChevronRight size={18}/></button></div><Reports key={`${week}|${reportGroup}`} fixedGroup state={scopedState(state,space)} week={week} selected={reportGroup} groups={groups} busy={busy} onSelect={()=>{}} onSave={(report:Report)=>mutate('/reports',report,'PUT')} onCopy={()=>setNotice('Relatório copiado.')} onError={setError} onDirtyChange={setReportDirty}/></>}
      {page==='settings'&&<WorkspaceSettings configured={notion} syncing={syncing} readOnly={readOnly} onSync={sync} onBackup={backup}/>}
    </main>}{notice&&<div className="toast" role="status">{notice}{undoIds.length>0&&<button onClick={async()=>{if(await mutate('/tasks/bulk',{ids:undoIds,action:'restore'})){setUndoIds([]);setNotice('Tarefa restaurada.');}}}>Desfazer</button>}</div>}
    {calendarTask&&!readOnly&&<CalendarTaskScheduler task={calendarTask} tasks={state.tasks} onClose={()=>setCalendarTask(null)} onOpenAgenda={()=>{setCalendarTask(null);void navigate({...location,module:'agenda'});}} onSaved={()=>setNotice('Evento salvo no Google Agenda.')} onDirtyChange={setCalendarDirty} onBusyChange={setCalendarBusy}/>}
    {projectEditor&&<ProjectForm project={projectEditor} spaceLabel={spaceLabels[space]} busy={busy} error={error} onClose={()=>{setProjectEditor(null);setError('');}} onSave={saveProject} onDelete={removeProject}/>}
    {editor&&<TaskForm key={editor.id||'new'} task={editor} busy={busy} error={error} readOnly={readOnly} projects={allProjects} onClose={()=>{setEditor(null);setError('');}} onSave={save} onDelete={remove}/>}
  </WorkspaceShell>;
}
