/** Mount-local finance controller reuses the original views, forms and accounting rules. */
import { financeSections, type FinanceTab } from '../../shared/workspaces';
import { today, validDate } from '../../shared/finance/finance';
import { DEMO_DATE } from '../../shared/finance/demo';
import { createFinanceForms } from './forms';
import { createFinanceTransport, dateLabel, esc, rows, type Data, type State } from './ui';
import { view } from './views';
import { mountCalculator } from './calculator';
import styles from './style.css?inline';
import calculatorStyles from './calculator.css?inline';

/** Host callbacks protect financial drafts and in-flight writes during module navigation. */
export interface FinanceMountOptions {
  demo:boolean;
  /** Active section is controlled by the shared sidebar and URL. */
  tab:FinanceTab;
  /** Internal shortcuts use the same guarded navigation as sidebar links. */
  onNavigateTab:(tab:FinanceTab)=>void;
  fetcher:typeof fetch;
  onDirtyChange:(dirty:boolean)=>void;
  onBusyChange:(busy:boolean)=>void;
}
/** Mounts the existing financial workspace within the shared authenticated application.
 * Shadow DOM isolates legacy finance styles; cleanup removes listeners and private data.
 */
export function mountFinance(root:ShadowRoot,options:FinanceMountOptions) {
  root.innerHTML='<div id="app"><div class="initial-loading" role="status">Abrindo suas finanças…</div></div><div id="toast" role="status" aria-live="polite"></div><dialog id="modal" aria-labelledby="dialog-title"></dialog>';
  const style=document.createElement('style');style.textContent=styles+'\n'+calculatorStyles;root.prepend(style);
  const app=root.querySelector<HTMLDivElement>('#app')!,modal=root.querySelector<HTMLDialogElement>('#modal')!;
  const listeners=new AbortController();let disposed=false,refreshVersion=0,loaded=false;
  /** Tracks write completion independently of view refreshes, so switching cannot hide a pending write. */
  const transport:typeof fetch=async(input,init)=>{
    const writing=!!init?.method&&!['GET','HEAD'].includes(init.method);
    if(writing)options.onBusyChange(true);
    try{return await options.fetcher(input,{...init,signal:listeners.signal});}
    finally{if(writing)options.onBusyChange(false);}
  };
  const {api,toast}=createFinanceTransport(root,transport);
  const forms=createFinanceForms(root,api,toast),calculator=mountCalculator(root);
  const date=options.demo?DEMO_DATE:today();
  const state:State={demo:options.demo,data:{accounts:[],transactions:[],fixed:[],shopping:[],today:date},tab:options.tab,mode:'month',month:date.slice(0,7),from:`${date.slice(0,7)}-01`,to:date,account:'all',kind:'all',query:'',page:1};
  /** Preserves keyboard focus and selection while repainting filtered financial records. */
  function render():void {
    if(disposed)return;
    const focused=root.activeElement as HTMLInputElement|null,key=focused?.dataset.filter,selection=focused?.selectionStart;
    app.innerHTML=view(state);calculator.setVisible(true);
    if(state.demo){
      app.querySelectorAll('[data-edit],[data-delete],[data-edit-fixed],[data-pay],[data-edit-account],[data-action="new-transaction"],[data-action="new-fixed"]').forEach(element=>element.remove());
      app.querySelector('#transactions-title')?.closest('.panel')?.querySelectorAll('tr').forEach(row=>row.lastElementChild?.remove());
    }
    if(key){const input=app.querySelector<HTMLInputElement>(`[data-filter="${key}"]`);input?.focus();if(input?.type==='search'&&selection!==null&&selection!==undefined)input.setSelectionRange(selection,selection);}
  }
  /** Loads confirmed records from the shared host, never from a copied financial snapshot. */
  async function refresh():Promise<void> {
    const version=++refreshVersion,data=await api<Data>('/data');
    if(disposed||version!==refreshVersion)return;
    state.data=data;loaded=true;render();
  }
  /** Downloads every filtered row with the original formula-safe Brazilian CSV formatting. */
  function exportCsv():void {
    const quote=(value:unknown,column:number)=>{const text=column===1?String(value).replace(/^(\s*[=+@\-]|[\t\r])/ ,"'$&"):String(value);return `"${text.replaceAll('"','""')}"`;};
    const csv=[['Data','Descrição','Movimento','Categoria','Conta','Valor (R$)','Status'],...rows(state,true).map(item=>[dateLabel(item.date),item.description,item.kind==='income'?'Entrada':'Saída',item.category,item.account,`${item.kind==='expense'?'-':''}${(item.amount/100).toFixed(2).replace('.',',')}`,item.date>state.data.today?'Previsto':'Realizado'])].map(row=>row.map(quote).join(';')).join('\r\n');
    const url=URL.createObjectURL(new Blob(['\uFEFF',csv],{type:'text/csv;charset=utf-8'})),link=document.createElement('a');link.href=url;link.download='minhas-financas.csv';link.click();setTimeout(()=>URL.revokeObjectURL(url),1500);
  }
  app.addEventListener('click',event=>{
    const button=(event.target as HTMLElement).closest<HTMLButtonElement>('button');if(!button||button.disabled)return;
    const d=button.dataset;
    if(d.action==='retry'){showLoading();void refresh().catch(showError);return;}
    if(d.tab){if(financeSections.some(section=>section.id===d.tab))options.onNavigateTab(d.tab as FinanceTab);return;}
    if(d.mode){state.mode=d.mode as State['mode'];state.page=1;render();return;}
    if(d.shift){const value=new Date(`${state.month}-01T12:00:00Z`);value.setUTCMonth(value.getUTCMonth()+Number(d.shift));const month=value.toISOString().slice(0,7);if(validDate(`${month}-01`)){state.month=month;state.page=1;render();}return;}
    if(d.page){state.page=Number(d.page);render();return;}
    if(d.action==='clear-filters'){state.account='all';state.kind='all';state.query='';state.page=1;render();return;}
    if(d.action==='export'){exportCsv();return;}
    if(state.demo)return;
    const item=state.data.transactions.find(item=>item.id===(d.edit??d.delete)),rule=state.data.fixed.find(item=>item.id===(d.editFixed??d.pay)),wish=state.data.shopping.find(item=>item.id===(d.editShopping??d.deleteShopping));
    if(d.editShopping&&wish)forms.shoppingForm(refresh,wish);
    if(d.deleteShopping&&wish)forms.deleteShoppingForm(refresh,wish);
    if(d.edit&&item)forms.transactionForm(state,refresh,item);
    if(d.delete&&item)forms.deleteForm(refresh,item);
    if(d.editFixed&&rule)forms.fixedForm(state,refresh,rule);
    if(d.pay&&rule)forms.payForm(state,refresh,rule,d.occurrence);
    if(d.editAccount)forms.accountForm(state,refresh,d.editAccount);
    if(d.action==='new-transaction')forms.transactionForm(state,refresh);
    if(d.action==='new-fixed')forms.fixedForm(state,refresh);
    if(d.action==='new-shopping')forms.shoppingForm(refresh);
  },{signal:listeners.signal});
  /** Validates date ranges before applying the same table and dashboard filters. */
  function filter(event:Event):void {
    const input=event.target as HTMLInputElement,key=input.dataset.filter,value=input.value;if(!key)return;
    if((key==='month'&&!validDate(`${value}-01`))||(['from','to'].includes(key)&&!validDate(value)))return;
    if(key==='from'&&value>state.to||key==='to'&&value<state.from)return;
    if(key==='query')state.query=value;else if(key==='month')state.month=value;else if(key==='from')state.from=value;else if(key==='to')state.to=value;else if(key==='kind')state.kind=value;else if(key==='account')state.account=value;
    state.page=1;render();
  }
  app.addEventListener('input',event=>{if((event.target as HTMLInputElement).type==='search')filter(event);},{signal:listeners.signal});
  app.addEventListener('change',event=>{if((event.target as HTMLInputElement).type!=='search')filter(event);},{signal:listeners.signal});
  modal.addEventListener('input',()=>options.onDirtyChange(true),{signal:listeners.signal});
  modal.addEventListener('change',()=>options.onDirtyChange(true),{signal:listeners.signal});
  modal.addEventListener('close',()=>options.onDirtyChange(false),{signal:listeners.signal});
  window.addEventListener('focus',()=>{if(!modal.open)void refresh().catch(()=>{});},{signal:listeners.signal});
  /** Keeps connection failures visible and retryable without replacing an open editor. */
  function showError(cause:unknown):void {
    if(disposed)return;
    app.innerHTML=`<main class="load-error"><p class="eyebrow">FINANÇAS</p><h1>Não foi possível abrir suas finanças.</h1><p role="alert">${esc(cause instanceof Error?cause.message:'Confira sua conexão e tente novamente.')}</p><button class="button" data-action="retry">Tentar novamente</button></main>`;
  }
  /** Communicates the loading state on initial access and explicit retries. */
  function showLoading(){app.innerHTML='<div class="initial-loading" role="status">Abrindo suas finanças…</div>';}
  void refresh().catch(showError);
  return {
    /** Changes sections without dropping filters, refetching records or remounting the calculator. */
    setTab(tab:FinanceTab){if(tab===state.tab)return;state.tab=tab;state.page=1;if(loaded)render();},
    /** Clears private data, listeners and any open native dialog when leaving the module. */
    destroy(){disposed=true;refreshVersion++;listeners.abort();if(modal.open)modal.close();calculator.setVisible(false);state.data={accounts:[],transactions:[],fixed:[],shopping:[],today:date};root.replaceChildren();options.onDirtyChange(false);options.onBusyChange(false);},
  };
}
