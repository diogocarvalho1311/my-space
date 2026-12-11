/** Data-only project and batch operations used identically by SQLite and D1. */
import type { Block, Project, State, Task } from './domain.js';
import { normalizeSearch } from './task-workspace.js';

/** Expected validation failures become explicit HTTP statuses in both API adapters. */
export class WorkspaceMutationError extends Error {constructor(public status:number,message:string){super(message);}}
/** Archived records retain every legacy block and time entry for reversible deletion. */
export interface TaskArchive {task:Task;blocks:Block[];timeEntries:Block[];removedAt:string}
/** Ensures an explicit project belongs to the task's current workspace. */
export function validateTaskProject(state:State,input:Pick<Task,'scope'|'client'|'project'|'projectId'>):void {
  if(!input.projectId)return;
  const project=(state.projects??[]).find(project=>project.id===input.projectId);
  if(!project||project.scope!==input.scope||normalizeSearch(project.client.trim())!==normalizeSearch(input.client.trim())||project.name!==input.project)throw new WorkspaceMutationError(400,'Selecione um projeto deste espaço.');
}
/** Creates or edits a project while retaining task membership through renames. */
export function saveProject(state:State,input:Omit<Project,'id'>&{originalName?:string},id:string):void {
  if(input.scope==='personal'&&input.client)throw new WorkspaceMutationError(400,'Projetos pessoais não têm cliente.');
  const {originalName,...fields}=input;
  const projects=state.projects??[],old=projects.find(project=>project.id===id);
  if(old&&(old.scope!==input.scope||old.client!==input.client))throw new WorkspaceMutationError(400,'O projeto deve continuar no mesmo espaço.');
  if(projects.some(project=>project.id!==id&&project.scope===input.scope&&normalizeSearch(project.client.trim())===normalizeSearch(input.client.trim())&&normalizeSearch(project.name)===normalizeSearch(input.name)))throw new WorkspaceMutationError(409,'Já existe um projeto com esse nome neste espaço.');
  if(old){
    for(const task of state.tasks)if(task.projectId===id||(!task.projectId&&task.scope===old.scope&&normalizeSearch(task.client.trim())===normalizeSearch(old.client.trim())&&task.project===old.name)){task.projectId=id;task.project=input.name;}
    Object.assign(old,fields);
  }else {
    projects.push({id,...fields});
    for(const task of state.tasks)if(!task.projectId&&task.scope===input.scope&&normalizeSearch(task.client.trim())===normalizeSearch(input.client.trim())&&task.project===(originalName??input.name)){task.projectId=id;task.project=input.name;}
  }
  state.projects=projects;
}
/** Removes only the grouping; the project's tasks remain in their workspace. */
export function deleteProject(state:State,id:string):void {
  const project=state.projects?.find(project=>project.id===id);
  if(!project)throw new WorkspaceMutationError(404,'Projeto não encontrado.');
  state.tasks.forEach(task=>{if(task.projectId===id||(!task.projectId&&task.scope===project.scope&&normalizeSearch(task.client.trim())===normalizeSearch(project.client.trim())&&task.project===project.name)){task.projectId=null;task.project='';}});
  state.projects=state.projects!.filter(project=>project.id!==id);
}
/** Validates the entire selection before applying any task change or archive operation. */
export function bulkTaskChanges(state:State,trash:Record<string,TaskArchive>,input:{ids:string[];action:'complete'|'delete'|'restore'}) {
  const ids=new Set(input.ids),tasks=new Map(state.tasks.map(task=>[task.id,task]));
  for(const id of ids){
    if(input.action==='restore'?!Object.hasOwn(trash,id)||tasks.has(id):!tasks.has(id))throw new WorkspaceMutationError(404,'Uma das tarefas selecionadas não está mais disponível. Atualize a lista.');
  }
  const next=structuredClone(state),nextTrash=structuredClone(trash),timestamp=new Date().toISOString();
  if(input.action==='complete')next.tasks=next.tasks.map(task=>ids.has(task.id)&&task.status!=='Concluída'?{...task,status:'Concluída',completedAt:task.completedAt||timestamp,dirty:task.dirty||!!(task.notionId&&(task.notionFields??['status']).includes('status'))}:task);
  if(input.action==='delete'){
    for(const task of next.tasks.filter(task=>ids.has(task.id)))nextTrash[task.id]={task,blocks:next.blocks.filter(block=>block.taskId===task.id),timeEntries:next.timeEntries.filter(entry=>entry.taskId===task.id),removedAt:timestamp};
    next.tasks=next.tasks.filter(task=>!ids.has(task.id));next.blocks=next.blocks.filter(block=>!ids.has(block.taskId));next.timeEntries=next.timeEntries.filter(entry=>!ids.has(entry.taskId));
  }
  if(input.action==='restore')for(const id of ids){const archived=nextTrash[id];if(archived.task.projectId){const project=next.projects?.find(project=>project.id===archived.task.projectId);archived.task.projectId=project?.id??null;archived.task.project=project?.name??'';}next.tasks.push(archived.task);next.blocks.push(...archived.blocks);next.timeEntries.push(...archived.timeEntries);delete nextTrash[id];}
  return {state:next,trash:nextTrash};
}
