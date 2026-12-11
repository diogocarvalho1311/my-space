/** Bridges React's workspace lifecycle to the existing finance views and native editors. */
import { useEffect, useRef } from 'react';
import { apiFetch } from '../components/SessionGate';
import { mountFinance } from './client';

/** Finance is lazy mounted after host authentication; unmounting clears private financial data. */
export default function FinanceWorkspace({demo,onDirtyChange,onBusyChange}:{demo:boolean;onDirtyChange:(dirty:boolean)=>void;onBusyChange:(busy:boolean)=>void}) {
  const host=useRef<HTMLDivElement>(null),callbacks=useRef({onDirtyChange,onBusyChange});
  callbacks.current={onDirtyChange,onBusyChange};
  useEffect(()=>{const node=host.current!;const root=node.shadowRoot??node.attachShadow({mode:'open'});return mountFinance(root,{demo,fetcher:apiFetch,onDirtyChange:dirty=>callbacks.current.onDirtyChange(dirty),onBusyChange:busy=>callbacks.current.onBusyChange(busy)});},[demo]);
  return <div ref={host} className="finance-workspace"/>;
}
