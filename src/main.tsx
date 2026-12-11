/** Mounts Agenda, Tarefas and Finanças inside the existing personal authentication boundary. */
import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { ConfirmProvider } from './components/ConfirmProvider';
import SessionGate from './components/SessionGate';
import './styles.css';
createRoot(document.getElementById('root')!).render(<React.StrictMode><ConfirmProvider><SessionGate><App/></SessionGate></ConfirmProvider></React.StrictMode>);
