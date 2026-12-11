/** Module registration contract for the unified personal workspace. */
export interface WorkspaceModule {
  /** Stable identifier used by a host, within the shared authenticated host. */
  id: string;
  /** Product label rendered in module navigation. */
  label: string;
  /** Relative API root owned by the module. */
  apiBase: string;
}
/** Task module keeps its API prefix while sharing the platform session. */
export const taskApplication: WorkspaceModule = {id:'tasks',label:'minhas tarefas',apiBase:'/api'};
