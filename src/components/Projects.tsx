import { ArrowUpRight, Folder, Pencil, Plus } from 'lucide-react';
import type { ProjectView } from '../../shared/workspaces';

/** Projects are named records inside a space and offer direct task creation, including when the project is still empty. */
export default function Projects({projects,onOpen,onCreate,onAddTask,onEdit,readOnly}:{projects:ProjectView[];onOpen:(project:ProjectView)=>void;onCreate:()=>void;onAddTask:(project:ProjectView)=>void;onEdit:(project:ProjectView)=>void;readOnly:boolean}) {
  return projects.length?<div className="projects-grid">{projects.map((project,index)=>{
    const done=project.tasks.filter(task=>task.status==='Concluída').length;
    return <article key={project.key} className={`project-card project-color-${index%3}`}><div className="project-card-top"><span className="project-symbol"><Folder size={22}/></span>{!readOnly&&<button className="icon-button" aria-label={`Editar projeto ${project.name}`} onClick={()=>onEdit(project)}><Pencil size={16}/></button>}</div><button className="project-open" onClick={()=>onOpen(project)}><h2>{project.name}</h2><ArrowUpRight size={20}/></button>{project.notes&&<p>{project.notes}</p>}<div className="project-progress"><span style={{width:`${project.tasks.length?done/project.tasks.length*100:0}%`}}/></div><div className="project-card-bottom"><span>{project.tasks.length-done} pendentes</span><span>{done} de {project.tasks.length} concluídas</span></div>{!readOnly&&<button className="button project-add-task" aria-label={`Adicionar tarefa em ${project.name}`} onClick={()=>onAddTask(project)}><Plus size={16}/>Adicionar tarefa</button>}</article>;
  })}</div>:<section className="panel empty"><span className="empty-icon"><Folder size={28}/></span><h2>Qual é o seu próximo projeto?</h2><p>Crie um projeto aqui e reúna as tarefas que levam até o resultado.</p>{!readOnly&&<button className="button primary" onClick={onCreate}><Plus size={16}/>Novo projeto</button>}</section>;
}
