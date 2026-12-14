import { useEffect, useRef, useState, type FormEvent } from 'react';
import { LoaderCircle } from 'lucide-react';
import { priorities, taskSizes, type Task } from '../../shared/domain';
import { taskSize } from '../../shared/task-workspace';
import { useConfirm } from './ConfirmProvider';

/** Only these row fields are merged into the latest task before a revision-checked save. */
export type InlineTaskValues=Pick<Task,'title'|'priority'|'due'>&{size:NonNullable<Task['size']>};
/** The clicked cell determines initial keyboard focus inside the editable table row. */
export type InlineTaskField=keyof InlineTaskValues;
/** Inline edits share the existing task API without replacing project, notes or planning data. */
interface Props {
  task:Task;
  focus:InlineTaskField;
  busy:boolean;
  onDirtyChange:(dirty:boolean)=>void;
  onSave:(values:Partial<InlineTaskValues>)=>Promise<boolean>;
  onClose:()=>void;
  onDetails:()=>void;
}

/** Edits the four requested cells together; failed saves retain every typed value. */
export default function InlineTaskEditor({task,focus,busy,onDirtyChange,onSave,onClose,onDetails}:Props) {
  const ask=useConfirm(),form=useRef<HTMLFormElement>(null);
  const [initial]=useState<InlineTaskValues>(()=>({title:task.title,priority:task.priority,size:taskSize(task),due:task.due}));
  const [draft,setDraft]=useState(initial),[failed,setFailed]=useState(false);
  const dirty=JSON.stringify(draft)!==JSON.stringify(initial);
  useEffect(()=>{form.current?.querySelector<HTMLInputElement|HTMLSelectElement>(`[name="${focus}"]`)?.focus();},[focus]);
  useEffect(()=>{onDirtyChange(dirty);},[dirty,onDirtyChange]);
  /** Keeps explicit cancellation reversible until the user confirms discarding the draft. */
  async function cancel(){if(busy)return;if(dirty&&!await ask('Descartar as alterações desta tarefa?',{title:'Alterações não salvas',accept:'Descartar'}))return;onClose();}
  /** Sends only changed cells, preserving concurrent edits to other fields when a conflict is retried. */
  async function submit(event:FormEvent){event.preventDefault();if(busy||!dirty)return;setFailed(false);const changes=Object.fromEntries(Object.entries(draft).filter(([key,value])=>value!==initial[key as InlineTaskField])) as Partial<InlineTaskValues>;if(await onSave(changes))onClose();else setFailed(true);}
  return <form ref={form} className="task-inline-editor" aria-label={`Editar tarefa ${task.title}`} onSubmit={submit} onKeyDown={event=>{if(event.key==='Escape'){event.preventDefault();event.stopPropagation();void cancel();}}}>
    <fieldset disabled={busy} className="task-inline-fields">
      <label className="field inline-title">Nome da tarefa<input aria-label="Nome da tarefa" name="title" required maxLength={300} value={draft.title} onChange={event=>setDraft(current=>({...current,title:event.target.value}))}/></label>
      <label className="field">Duração<select aria-label="Duração" name="size" value={draft.size} onChange={event=>setDraft(current=>({...current,size:event.target.value as InlineTaskValues['size']}))}>{taskSizes.map(size=><option key={size}>{size}</option>)}</select></label>
      <label className="field">Prioridade<select aria-label="Prioridade" name="priority" value={draft.priority} onChange={event=>setDraft(current=>({...current,priority:event.target.value as Task['priority']}))}>{priorities.map(priority=><option key={priority}>{priority}</option>)}</select></label>
      <label className="field">Prazo final<input aria-label="Prazo final" name="due" type="date" value={draft.due??''} onChange={event=>setDraft(current=>({...current,due:event.target.value||null}))}/></label>
    </fieldset>
    {failed&&<p className="form-error" role="alert">Não foi possível salvar. Seus ajustes continuam aqui; confira a mensagem acima e tente novamente.</p>}
    <div className="task-inline-actions"><button type="button" className="text-button" disabled={busy||dirty} onClick={onDetails}>Mais detalhes</button><button type="button" className="button" disabled={busy} onClick={()=>void cancel()}>Cancelar</button><button className="button primary" disabled={busy||!dirty}>{busy&&<LoaderCircle size={15} className="spinning"/>}Salvar alterações</button></div>
  </form>;
}
