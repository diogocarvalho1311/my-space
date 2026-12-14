import { useEffect, useRef, useState, type FormEvent } from 'react';
import { ExternalLink, LoaderCircle, Trash2, X } from 'lucide-react';
import { priorities, statuses, taskSizes, type Task } from '../../shared/domain';
import { taskSize } from '../../shared/task-workspace';
import { spaceLabels as ownerSpaceLabels, demoSpaceLabels, spaceTaskDefaults, taskSpace, type ProjectView, type SpaceId } from '../../shared/workspaces';
import { projectKey } from '../../shared/task-workspace';
import { useConfirm } from './ConfirmProvider';

/** Task editor receives only task data and callbacks, keeping transport outside the form. */
interface Props {
  task: Task;
  busy: boolean;
  error: string;
  readOnly: boolean;
  projects: ProjectView[];
  onClose: () => void;
  onSave: (task: Task) => Promise<boolean>;
  onDelete: (task: Task) => Promise<boolean>;
}
/** Edits qualitative effort, status and dates without exposing an hour field. */
export default function TaskForm({task,busy,error,readOnly,projects,onClose,onSave,onDelete}: Props) {
  const ask=useConfirm(),spaceLabels=readOnly?demoSpaceLabels:ownerSpaceLabels;
  const dialog=useRef<HTMLDialogElement>(null);
  const [draft,setDraft]=useState(task),[dirty,setDirty]=useState(false);
  useEffect(()=>{const el=dialog.current!;el.showModal();return()=>el.close();},[]);
  useEffect(()=>{if(!dirty)return;const handler=(event:BeforeUnloadEvent)=>{event.preventDefault();};window.addEventListener('beforeunload',handler);return()=>window.removeEventListener('beforeunload',handler);},[dirty]);
  const space=taskSpace(draft);
  const projectOptions=projects.filter(project=>{const owner=project.project??project.tasks[0];return owner&&taskSpace(owner)===space;});
  /** Preserves unsaved input when validation or a network request fails. */
  function change<K extends keyof Task>(key:K,value:Task[K]) {setDraft(current=>({...current,[key]:value}));setDirty(true);}
  /** Checks dirty state before dismissing the native modal. */
  async function close() {if(busy)return;if(dirty&&!await ask('Descartar as alterações desta tarefa?',{title:'Alterações não salvas',accept:'Descartar'}))return;onClose();}
  /** Uses the current controlled draft; the server validates it before closing. */
  async function submit(event:FormEvent) {event.preventDefault();if(!busy&&await onSave(draft))onClose();}
  return <dialog ref={dialog} className="modal task-modal" aria-labelledby="task-form-title" onCancel={event=>{event.preventDefault();void close();}}>
    <div className="modal-heading"><div><p className="eyebrow">{draft.id?'SUA TAREFA':draft.project||'UM NOVO PASSO'}</p><h2 id="task-form-title">{readOnly?'Detalhes':draft.id?'Editar item':space==='academic'?(draft.academicKind==='exam'?'Nova prova':draft.academicKind==='assignment'?'Novo trabalho':'Nova tarefa'):'Nova tarefa'}</h2></div><button className="icon-button" disabled={busy} aria-label="Fechar tarefa" onClick={close}><X size={19}/></button></div>
    <form onSubmit={submit} className="dialog-body"><fieldset disabled={busy||readOnly}>
      <label className="field full">O que precisa ser feito?<input name="title" value={draft.title} maxLength={300} required autoFocus placeholder="Ex.: revisar os criativos da campanha" onChange={event=>change('title',event.target.value)}/></label>
      <div className="field size-field"><span>Tamanho da tarefa</span><div className="size-picker" role="group" aria-label="Tamanho da tarefa">{taskSizes.map(size=><button key={size} type="button" className={`size-choice size-${size} ${taskSize(draft)===size?'active':''}`} aria-pressed={taskSize(draft)===size} onClick={()=>change('size',size)}><span>{size}</span><small>{size==='Curta'?'Um passo simples':size==='Média'?'Algumas etapas':'Exige mais dedicação'}</small></button>)}</div></div>
      <details className="task-options" open={!!task.id}><summary>Projeto, datas e outros detalhes</summary><div className="form-grid"><label className="field">Espaço<select value={space} onChange={event=>{const next=event.target.value as SpaceId;setDraft(current=>({...current,...spaceTaskDefaults(next),project:'',projectId:null,academicKind:next==='academic'?'task':undefined}));setDirty(true);}}>{Object.entries(spaceLabels).filter(([id])=>id!=='other-work'||space==='other-work').map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label><label className="field">Status<select value={draft.status} onChange={event=>change('status',event.target.value as Task['status'])}>{statuses.map(status=><option key={status}>{status}</option>)}</select></label>
      {space==='academic'?<><label className="field">Tipo<select value={draft.academicKind??'task'} onChange={event=>change('academicKind',event.target.value as Task['academicKind'])}><option value="task">Tarefa</option><option value="assignment">Trabalho</option><option value="exam">Prova</option></select></label><label className="field">Disciplina <small>Opcional</small><input value={draft.project} maxLength={150} onChange={event=>change('project',event.target.value)}/></label></>:<label className="field">Projeto <small>Opcional</small><select value={draft.project?(projectOptions.find(project=>project.key===projectKey(draft))??projectOptions.find(project=>project.name===draft.project))?.key??'':''} onChange={event=>{const selected=projectOptions.find(project=>project.key===event.target.value);setDraft(current=>({...current,project:selected?.name??'',projectId:selected?.project?.id??null}));setDirty(true);}}><option value="">Sem projeto</option>{projectOptions.map(project=><option key={project.key} value={project.key}>{project.name}</option>)}</select>{!projectOptions.length&&<small>Crie seus projetos na seção Projetos deste espaço.</small>}</label>}
      {space==='other-work'&&<label className="field">Cliente<input value={draft.client} maxLength={150} onChange={event=>change('client',event.target.value)}/></label>}
      <label className="field">Fazer em <small>Opcional</small><input type="date" value={draft.scheduledFor||''} onChange={event=>change('scheduledFor',event.target.value||null)}/></label><label className="field">Prazo final <small>Opcional</small><input type="date" value={draft.due||''} onChange={event=>change('due',event.target.value||null)}/></label>
      {<label className="field full">Prioridade<select value={draft.priority} onChange={event=>change('priority',event.target.value as Task['priority'])}>{priorities.map(priority=><option key={priority}>{priority}</option>)}</select></label>}
      <label className="field full">Notas <small>Opcional</small><textarea rows={3} value={draft.notes} maxLength={10000} placeholder="Links, contexto ou próximos passos…" onChange={event=>change('notes',event.target.value)}/></label></div></details>
    </fieldset>{error&&<p className="form-error" role="alert">{error}</p>}
    <div className="modal-actions">{draft.id&&!readOnly&&<button type="button" className="text-button danger delete-task" disabled={busy} onClick={async()=>{if(await onDelete(draft))onClose();}}><Trash2 size={15}/>Excluir</button>}{draft.notionUrl&&<a className="text-button" href={draft.notionUrl} target="_blank" rel="noreferrer"><ExternalLink size={14}/>Notion</a>}<button type="button" className="button" disabled={busy} onClick={close}>{readOnly?'Fechar':'Cancelar'}</button>{!readOnly&&<button className="button primary" disabled={busy}>{busy?<LoaderCircle className="spinning" size={16}/>:null}Salvar tarefa</button>}</div></form>
  </dialog>;
}
