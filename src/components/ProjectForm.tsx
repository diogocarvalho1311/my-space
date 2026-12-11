import { useEffect, useRef, useState, type FormEvent } from 'react';
import { LoaderCircle, Trash2, X } from 'lucide-react';
import type { Project } from '../../shared/domain';
import { useConfirm } from './ConfirmProvider';

/** Project editor fixes ownership to the current space and preserves failed drafts. */
export default function ProjectForm({project,spaceLabel,busy,error,onClose,onSave,onDelete}:{project:Project&{originalName?:string};spaceLabel:string;busy:boolean;error:string;onClose:()=>void;onSave:(project:Project)=>Promise<boolean>;onDelete:(project:Project)=>Promise<boolean>}) {
  const dialog=useRef<HTMLDialogElement>(null),ask=useConfirm();
  const [draft,setDraft]=useState(project),[dirty,setDirty]=useState(false);
  useEffect(()=>{const el=dialog.current!;el.showModal();return()=>el.close();},[]);
  useEffect(()=>{if(!dirty)return;const handler=(event:BeforeUnloadEvent)=>event.preventDefault();window.addEventListener('beforeunload',handler);return()=>window.removeEventListener('beforeunload',handler);},[dirty]);
  /** Confirms deliberate dismissal when the project contains unsaved changes. */
  async function close(){if(busy)return;if(dirty&&!await ask('Descartar as alterações do projeto?',{title:'Alterações não salvas',accept:'Descartar'}))return;onClose();}
  /** Keeps the same form open on conflicts or validation errors. */
  async function submit(event:FormEvent){event.preventDefault();if(await onSave(draft))onClose();}
  return <dialog ref={dialog} className="modal" aria-labelledby="project-title" onCancel={event=>{event.preventDefault();void close();}}><div className="modal-heading"><div><p className="eyebrow">{spaceLabel}</p><h2 id="project-title">{project.id||project.originalName?'Editar projeto':'Novo projeto'}</h2></div><button className="icon-button" aria-label="Fechar projeto" disabled={busy} onClick={close}><X size={18}/></button></div><form className="dialog-body" onSubmit={submit}><fieldset disabled={busy}><label className="field">Nome do projeto<input required maxLength={150} autoFocus value={draft.name} placeholder="Ex.: Campanha de Natal" onChange={event=>{setDraft(current=>({...current,name:event.target.value}));setDirty(true);}}/></label><label className="field project-description">Descrição <small>Opcional</small><textarea rows={3} maxLength={10000} value={draft.notes} placeholder="Qual resultado você quer alcançar?" onChange={event=>{setDraft(current=>({...current,notes:event.target.value}));setDirty(true);}}/></label></fieldset>{error&&<p className="form-error" role="alert">{error}</p>}<div className="modal-actions">{project.id&&<button className="text-button danger delete-task" type="button" disabled={busy} onClick={async()=>{if(await onDelete(draft))onClose();}}><Trash2 size={15}/>Excluir projeto</button>}<button className="button" type="button" disabled={busy} onClick={close}>Cancelar</button><button className="button primary" disabled={busy}>{busy&&<LoaderCircle size={16} className="spinning"/>}Salvar projeto</button></div></form></dialog>;
}
