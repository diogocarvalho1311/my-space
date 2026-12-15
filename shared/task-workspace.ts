/** Task-only workspace selectors; historical time records stay outside the new UI. */
import { addDays, completionDay, inWeek, type State, type Task, type TaskSize } from './domain.js';

/** Filters shared by the task list and project drill-down. */
export interface TaskFilters {
  query: string;
  period: 'all' | 'today' | 'week' | 'done';
  size: string;
  scope: string;
  project: string;
  status: string;
}

/** Unclassified older tasks have a neutral default until the owner edits them. */
export const taskSize = (task: Task): TaskSize => task.size ?? 'Média';
/** Stable project identity keeps identically named personal and client projects separate. */
export const projectKey = (task: Task): string => task.projectId ? `id:${task.projectId}` : JSON.stringify([task.scope, task.client, task.project]);
/** Human-readable grouping works for existing client tasks without a project name. */
export const projectName = (task: Task): string => task.project || task.client || (task.scope === 'academic' ? 'Faculdade' : 'Pessoal');
/** Returns the explicit work day; legacy blocks supply a compatible display-only fallback. */
export function plannedDay(task: Task, state: State): string | null {
  if (task.scheduledFor !== undefined) return task.scheduledFor;
  return state.blocks.filter(block => block.taskId === task.id).map(block => block.date).sort()[0] ?? null;
}
/** Accent-insensitive matching mirrors native Portuguese search expectations. */
export const normalizeSearch = (value: string): string => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('pt-BR');
/** Pending lists prioritize upcoming work; completed lists show descending deadlines, with undated tasks last. */
export function workspaceTasks(state: State, filters: TaskFilters, day: string, week: string): Task[] {
  const sizes = { Curta: 0, Média: 1, Longa: 2 };
  const priorities = { Alta: 0, Média: 1, Baixa: 2 };
  return state.tasks.filter(task => {
    const date = plannedDay(task, state) || task.due;
    return (!filters.query || normalizeSearch(`${task.title} ${task.client} ${task.project}`).includes(normalizeSearch(filters.query)))
      && (!filters.scope || task.scope === filters.scope)
      && (!filters.project || projectKey(task) === filters.project)
      && (!filters.size || taskSize(task) === filters.size)
      && (!filters.status || task.status === filters.status)
      && (filters.period === 'done' ? task.status === 'Concluída' : task.status !== 'Concluída')
      && (filters.period !== 'today' || (!!date && date <= day))
      && (filters.period !== 'week' || (!!date && date <= addDays(week, 6)));
  }).sort((a,b) => (a.status === 'Concluída' ? 1 : 0) - (b.status === 'Concluída' ? 1 : 0)
    || (filters.period==='done'
      ? a.due&&b.due?b.due.localeCompare(a.due):a.due?-1:b.due?1:0
      : (plannedDay(a,state) || a.due || '9999').localeCompare(plannedDay(b,state) || b.due || '9999'))
    || priorities[a.priority] - priorities[b.priority] || sizes[taskSize(a)] - sizes[taskSize(b)]
    || a.title.localeCompare(b.title,'pt-BR',{numeric:true}));
}
/** Counts actual task outcomes rather than adding effort categories or historical hours. */
export function taskOverview(state: State, day: string, week: string) {
  const pending = state.tasks.filter(task => task.status !== 'Concluída');
  return {
    pending: pending.length,
    late: pending.filter(task => task.due && task.due < day).length,
    done: state.tasks.filter(task => task.status === 'Concluída' && inWeek(completionDay(task.completedAt),week)).length,
    sizes: (['Curta','Média','Longa'] as TaskSize[]).map(size => ({size,count:pending.filter(task => taskSize(task) === size).length})),
  };
}
