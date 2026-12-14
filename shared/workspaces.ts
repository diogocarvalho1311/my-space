/** Navigation and ownership rules for work clients, college and personal tasks. */
import type { Project, State, Task } from './domain.js';
import { normalizeSearch, projectKey } from './task-workspace.js';

/** Workspace identity is distinct from a named project. */
export type SpaceId='aurora'|'horizonte'|'academic'|'personal'|'other-work';
/** College item types are explicit, never guessed from task titles. */
export type ItemKind='task'|'assignment'|'exam';
/** The leaf page in the sidebar; academic types are separate leaves. */
export type SpacePage='tasks'|'projects'|'reports'|'assignments'|'exams'|'settings';
/** Main application areas; Agenda is the root entry point. */
export type WorkspaceModuleId='agenda'|'tasks'|'finance';
/** Finance sections use stable routes and share the same sidebar as task spaces. */
export type FinanceTab='transactions'|'dashboard'|'fixed'|'shopping'|'accounts';
/** Labels and URL segments are shared by parsing, navigation and breadcrumbs. */
export const financeSections:readonly {id:FinanceTab;label:string;path:string}[]=[
  {id:'transactions',label:'Entradas e saídas',path:''},
  {id:'dashboard',label:'Resumo',path:'resumo'},
  {id:'fixed',label:'Despesas fixas',path:'despesas-fixas'},
  {id:'shopping',label:'Lista de compras',path:'compras'},
  {id:'accounts',label:'Contas',path:'contas'},
];
/** Optional module keeps existing task-only links and calls backward compatible. */
export interface WorkspaceLocation {space:SpaceId;page:SpacePage;module?:WorkspaceModuleId;financeTab?:FinanceTab;
  /** Stable project key keeps the project's own task list open after a reload. */
  project?:string;
}
/** Readable labels shared by sidebar, breadcrumbs and forms. */
export const spaceLabels:Record<SpaceId,string>={aurora:'Aurora',horizonte:'Horizonte',academic:'Faculdade',personal:'Pessoal','other-work':'Outros clientes'};
/** Fictional client labels used by the public showcase without changing owner workspace names. */
export const demoSpaceLabels:Record<SpaceId,string>={...spaceLabels,aurora:'Estúdio Aurora',horizonte:'Clube Horizonte'};
/** Existing unknown clients remain accessible without mixing them into Aurora or Horizonte. */
export function taskSpace(task:Pick<Task,'scope'|'client'>):SpaceId {
  if(task.scope==='academic')return 'academic';
  if(task.scope==='personal')return 'personal';
  const client=normalizeSearch(task.client.trim());
  return client==='aurora'?'aurora':client==='horizonte'?'horizonte':'other-work';
}
/** Returns the task fields inherited when creating inside a workspace. */
export function spaceTaskDefaults(space:SpaceId):Pick<Task,'scope'|'client'> {
  return {scope:space==='academic'?'academic':space==='personal'?'personal':'client',client:space==='aurora'?'Aurora':space==='horizonte'?'Horizonte':''};
}
/** Preserves unrelated data while restricting lists, totals and report candidates to one space. */
export function scopedState(state:State,space:SpaceId,page?:SpacePage):State {
  const kind:ItemKind=page==='assignments'?'assignment':page==='exams'?'exam':'task';
  return {...state,tasks:state.tasks.filter(task=>taskSpace(task)===space&&(space!=='academic'||!page||page==='settings'||(task.academicKind??'task')===kind)),projects:(state.projects??[]).filter(project=>taskSpace(project)===space)};
}
/** Only the pages requested for each space are navigable or linkable. */
export function spacePages(space:SpaceId):SpacePage[] {
  return space==='academic'?['tasks','assignments','exams']:space==='personal'?['tasks','projects']:['tasks','projects','reports'];
}
/** URL parsing rejects unsupported combinations such as personal reports. */
export function parseLocation(search:string,pathname=''):WorkspaceLocation {
  const params=new URLSearchParams(search),candidate=params.get('space') as SpaceId;
  const space:SpaceId=Object.hasOwn(spaceLabels,candidate)?candidate:'aurora';
  const page=params.get('view') as SpacePage;
  const segments=pathname.replace(/^\/(?:visualizacao|demo)(?:\/|$)/,'/').split('/').filter(Boolean),segment=segments[0];
  const routeModule=segment==='agenda'?'agenda':segment==='tarefas'?'tasks':segment==='financas'?'finance':undefined;
  const requested=routeModule??params.get('module');
  const module:WorkspaceModuleId=requested==='agenda'||requested==='tasks'||requested==='finance'?requested:params.has('view')||params.has('space')?'tasks':'agenda';
  const project=module==='tasks'&&page==='projects'?params.get('project'):null;
  return {module,space,...(project?{project}:{}),page:page==='settings'||spacePages(space).includes(page)?page:'tasks',...(module==='finance'?{financeTab:financeSections.find(section=>section.path===(segments[1]??''))?.id??'transactions'}:{})};
}
/** Project cards represent named projects only; blank area names do not become projects. */
export interface ProjectView {key:string;name:string;notes:string;project?:Project;tasks:Task[]}
/** Combines explicit projects, including empty ones, with genuine legacy project names. */
export function workspaceProjects(state:State):ProjectView[] {
  const result:ProjectView[]=(state.projects??[]).map(project=>({key:`id:${project.id}`,name:project.name,notes:project.notes,project,tasks:state.tasks.filter(task=>task.projectId===project.id||(!task.projectId&&task.scope===project.scope&&normalizeSearch(task.client.trim())===normalizeSearch(project.client.trim())&&task.project===project.name))}));
  for(const task of state.tasks){
    if(!task.project.trim()||task.scope==='academic'||result.some(project=>project.tasks.some(item=>item.id===task.id)))continue;
    const key=projectKey(task),entry=result.find(project=>project.key===key);
    if(entry)entry.tasks.push(task);else result.push({key,name:task.project,notes:'',tasks:[task]});
  }
  return result.sort((a,b)=>a.name.localeCompare(b.name,'pt-BR'));
}
/** Reuses legacy work report keys so existing drafts stay available in the corresponding client. */
export function spaceReportGroup(state:State,space:SpaceId):string {
  const client=state.tasks.find(task=>taskSpace(task)===space)?.client||spaceTaskDefaults(space).client;
  return `client:${client}`;
}

/** Uses readable module paths while preserving task spaces, subpages and demo isolation. */
export function workspaceUrl(location:WorkspaceLocation,demo=false):string {
  const module=location.module??'tasks',path=module==='tasks'?'tarefas':module==='finance'?'financas':'agenda';
  const query=new URLSearchParams();
  if(module==='tasks'){query.set('space',location.space);query.set('view',location.page);if(location.page==='projects'&&location.project)query.set('project',location.project);}
  const section=module==='finance'?financeSections.find(section=>section.id===location.financeTab)?.path:'';
  return `${demo?'/visualizacao':''}/${path}${section?'/'+section:''}${query.size?'?'+query.toString():''}`;
}

/** Replaces only known workspace labels in the public showcase; saved owner data stays untouched. */
export function demoClientLabel(value:string):string {
  return value==='Aurora'?demoSpaceLabels.aurora:value==='Horizonte'?demoSpaceLabels.horizonte:value;
}
