/** Bridges the shared sidebar to mount-local finance state without resetting active filters. */
import { useEffect, useRef } from 'react';
import type { FinanceTab } from '../../shared/workspaces';
import { apiFetch } from '../components/SessionGate';
import { mountFinance } from './client';

/** Finance is lazy mounted after authentication; section changes preserve its data and filters. */
export default function FinanceWorkspace({demo,tab,onTabChange,onDirtyChange,onBusyChange}:{demo:boolean;tab:FinanceTab;onTabChange:(tab:FinanceTab)=>void;onDirtyChange:(dirty:boolean)=>void;onBusyChange:(busy:boolean)=>void}) {
  const host=useRef<HTMLDivElement>(null),controller=useRef<ReturnType<typeof mountFinance>|null>(null),currentTab=useRef(tab),callbacks=useRef({onTabChange,onDirtyChange,onBusyChange});
  callbacks.current={onTabChange,onDirtyChange,onBusyChange};currentTab.current=tab;
  useEffect(()=>{const node=host.current!,root=node.shadowRoot??node.attachShadow({mode:'open'});const instance=mountFinance(root,{demo,tab:currentTab.current,fetcher:apiFetch,onNavigateTab:tab=>callbacks.current.onTabChange(tab),onDirtyChange:dirty=>callbacks.current.onDirtyChange(dirty),onBusyChange:busy=>callbacks.current.onBusyChange(busy)});controller.current=instance;return()=>{instance.destroy();if(controller.current===instance)controller.current=null;};},[demo]);
  useEffect(()=>{controller.current?.setTab(tab);},[tab]);
  return <div ref={host} className="finance-workspace"/>;
}
