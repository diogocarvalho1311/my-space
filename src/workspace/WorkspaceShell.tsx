/** Sidebar chrome keeps workspaces separate from the projects they contain. */
import { useEffect, useRef, useState, type ReactNode, type MouseEvent } from 'react';
import { ArrowDownUp, BarChart3, Repeat, ShoppingCart, CalendarDays, Wallet, FileText, Folder, GraduationCap, ListTodo, LockKeyhole, LogOut, Menu, NotebookPen, Settings2, X } from 'lucide-react';
import { InstallApp } from '../components/InstallApp';
import { BrandMark } from './BrandMark';
import { useRuntime } from '../components/SessionGate';
import { spaceLabels as ownerSpaceLabels, demoSpaceLabels, financeSections, type SpaceId, type SpacePage, type WorkspaceLocation } from '../../shared/workspaces';

/** Existing imports can use the page type without coupling the shell to task records. */
export type WorkspacePage=SpacePage;
/** Navigation receives a complete location so switching client never mixes the lists. */
export interface WorkspaceShellProps {
  location:WorkspaceLocation;
  onNavigate:(location:WorkspaceLocation)=>void;
  onLogout?:()=>void;
  readOnly:boolean;
  counts:Record<string,number>;
  hasOtherWork:boolean;
  children:ReactNode;
}
/** Uses a fixed sidebar on desktop and a keyboard-trapped native drawer on small screens. */
export function WorkspaceShell({location,onNavigate,onLogout,readOnly,counts,hasOtherWork,children}:WorkspaceShellProps) {
  const module=location.module??'tasks';
  const {demo}=useRuntime(),spaceLabels=demo?demoSpaceLabels:ownerSpaceLabels;
  const [mobile,setMobile]=useState(()=>matchMedia('(max-width:900px)').matches),[open,setOpen]=useState(false);
  const drawer=useRef<HTMLDialogElement>(null);
  /** Close the native dialog immediately, including in installed mobile windows, then synchronize React state. */
  function closeDrawer(){if(drawer.current?.open)drawer.current.close();setOpen(false);}
  /** Native backdrop clicks are retargeted to the dialog; padding and child/portal events stay inside. */
  function dismissBackdrop(event:MouseEvent<HTMLDialogElement>){
    if(event.target!==event.currentTarget)return;
    const bounds=event.currentTarget.getBoundingClientRect();
    if(event.clientX<bounds.left||event.clientX>=bounds.right||event.clientY<bounds.top||event.clientY>=bounds.bottom)closeDrawer();
  }

  useEffect(()=>{const query=matchMedia('(max-width:900px)'),change=()=>{setMobile(query.matches);closeDrawer();};query.addEventListener('change',change);return()=>query.removeEventListener('change',change);},[]);
  useEffect(()=>{const el=drawer.current;if(!el)return;if(open&&!el.open)el.showModal();if(!open&&el.open)el.close();},[mobile,open]);
  /** Closes the mobile drawer before performing the guarded workspace transition. */
  function go(space:SpaceId,page:SpacePage) {closeDrawer();onNavigate({module:'tasks',space,page});}
  /** Renders uniquely labeled links while keeping their visible text short. */
  function link(space:SpaceId,page:SpacePage,label:string) {
    const Icon=page==='projects'?Folder:page==='reports'?FileText:page==='exams'?GraduationCap:page==='assignments'?NotebookPen:ListTodo;
    const active=location.space===space&&location.page===page,key=`${space}:${page}`;
    return <button key={key} className={`sidebar-link ${active?'active':''}`} aria-label={`${spaceLabels[space]} — ${label}`} aria-current={active?'page':undefined} onClick={()=>go(space,page)}><Icon size={17}/><span>{label}</span>{counts[key]>0&&<small>{counts[key]}</small>}</button>;
  }
  const navigation=<><div className="sidebar-brand"><button className="brand" aria-label="my space! — início" onClick={()=>{closeDrawer();onNavigate({...location,module:'agenda'});}}><BrandMark/>my space!</button>{mobile&&<button className="icon-button" type="button" aria-label="Fechar menu" onClick={()=>closeDrawer()}><X size={18}/></button>}</div>
    <nav className="sidebar-navigation" aria-label="Navegação principal"><div className="sidebar-modules">{([{id:'agenda',label:'Agenda',Icon:CalendarDays},{id:'tasks',label:'Tarefas',Icon:ListTodo},{id:'finance',label:'Finanças',Icon:Wallet}] as const).map(({id,label,Icon})=><button key={id} className={`sidebar-module ${module===id?'active':''}`} aria-label={label} aria-current={module===id?'page':undefined} onClick={()=>{closeDrawer();onNavigate({...location,module:id});}}><Icon size={21}/><span>{label}</span>{id==='agenda'&&<small>Início</small>}</button>)}</div>{module==='tasks'&&<div className="sidebar-task-spaces"><p className="sidebar-caption">MEUS ESPAÇOS</p><section className="sidebar-section"><h2>Trabalho</h2>{(['aurora','horizonte',...(hasOtherWork?['other-work']:[])] as SpaceId[]).map(space=><div key={space} className="sidebar-client"><p className="sidebar-space-label"><span className={`space-dot space-${space}`}/>{spaceLabels[space]}</p>{link(space,'tasks','Tarefas')}{link(space,'projects','Projetos')}{link(space,'reports','Relatórios')}</div>)}</section>
    <section className="sidebar-section"><h2>Faculdade</h2>{link('academic','tasks','Tarefas')}{link('academic','assignments','Trabalhos')}{link('academic','exams','Provas')}</section>
    <section className="sidebar-section"><h2>Pessoal</h2>{link('personal','tasks','Tarefas')}{link('personal','projects','Projetos')}</section></div>}{module==='finance'&&<div className="sidebar-finance-spaces"><p className="sidebar-caption">MINHAS FINANÇAS</p>{financeSections.map(section=>{const Icon=section.id==='dashboard'?BarChart3:section.id==='fixed'?Repeat:section.id==='shopping'?ShoppingCart:section.id==='accounts'?Wallet:ArrowDownUp;const active=(location.financeTab??'transactions')===section.id;return <button key={section.id} className={`sidebar-link ${active?'active':''}`} aria-label={`Finanças — ${section.label}`} aria-current={active?'page':undefined} onClick={()=>{closeDrawer();onNavigate({...location,module:'finance',financeTab:section.id});}}><Icon size={17}/><span>{section.label}</span></button>;})}</div>}</nav>
    <div className="sidebar-footer">{!readOnly&&<InstallApp onOpen={()=>closeDrawer()}/>}<button className={`sidebar-link ${module==='tasks'&&location.page==='settings'?'active':''}`} aria-label="Configurações" onClick={()=>go(location.space,'settings')}><Settings2 size={17}/>Configurações</button>{onLogout&&<button className="sidebar-link" aria-label="Sair da conta" onClick={()=>{closeDrawer();onLogout();}}><LogOut size={17}/>Sair da conta</button>}<p><LockKeyhole size={12}/>{readOnly?'Demonstração · somente leitura':'Meu espaço pessoal'}</p></div></>;
  const pageLabel=location.page==='projects'?'Projetos':location.page==='reports'?'Relatórios':location.page==='assignments'?'Trabalhos':location.page==='exams'?'Provas':location.page==='settings'?'Configurações':'Tarefas';
  return <div className={`workspace-shell sidebar-layout${module==='agenda'?' agenda-layout':''}`}>{mobile?<dialog ref={drawer} className="sidebar-drawer" aria-label="Menu de navegação" onClick={dismissBackdrop} onClose={event=>{if(event.target===event.currentTarget)setOpen(false);}} onCancel={event=>{event.preventDefault();closeDrawer();}}>{navigation}</dialog>:<aside className="workspace-sidebar">{navigation}</aside>}
    <div className="workspace-body"><header className="workspace-topbar">{mobile&&<button className="icon-button" type="button" aria-label="Abrir menu" aria-expanded={open} onClick={()=>setOpen(true)}><Menu size={19}/></button>}<div className="workspace-breadcrumb">{module==='tasks'?<><span>Tarefas</span><span aria-hidden="true">/</span><span>{spaceLabels[location.space]}</span><span aria-hidden="true">/</span><strong>{pageLabel}</strong></>:<><span>my space!</span><span aria-hidden="true">/</span><strong>{module==='agenda'?'Agenda':'Finanças'}</strong>{module==='finance'&&<><span aria-hidden="true">/</span><span>{financeSections.find(section=>section.id===(location.financeTab??'transactions'))?.label}</span></>}</>}</div><span className="workspace-privacy"><LockKeyhole size={13}/>{readOnly?'Demonstração':'Pessoal e privado'}</span></header>{children}<footer className="page-footer"><span>Desenvolvido por Diogo Carvalho</span><span>{readOnly?'Dados fictícios · somente leitura':'Um passo de cada vez.'}</span></footer></div>
  </div>;
}
