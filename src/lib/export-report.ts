import { type Report } from '../../shared/domain';
import { defaultReportTitle, reportHeadings, reportPeriod } from '../../shared/reports';

/** Gera o PDF do relatório com cabeçalho e seções, sem os cards de métricas da tela. */
export async function buildReportPdf(report:Report,week:string,label:string) {
  const {jsPDF}=await import('jspdf');
  const doc=new jsPDF({unit:'mm',format:'a4',compress:true});
  const margin=22,width=166,bottom=274,accent='#4da2ff';
  const title=report.title??defaultReportTitle(week,label);
  doc.setProperties({title,subject:'Relatório semanal',creator:'Minhas tarefas'});
  let y=29;
  function paintPage(first=false) {
    doc.setFillColor('#ffffff');doc.rect(0,0,210,297,'F');
    doc.setFillColor(accent);doc.rect(0,0,210,1.6,'F');
    doc.setFont('helvetica','normal');doc.setFontSize(8);doc.setTextColor('#515861');
    doc.text('Minhas tarefas',margin,15);doc.text('RELATÓRIO SEMANAL',188,15,{align:'right'});
    if(!first){doc.setDrawColor('#000000');doc.line(margin,20,188,20);}
  }
  paintPage(true);
  const newPage=()=>{doc.addPage();paintPage();y=30;};
  const ensure=(height:number)=>{if(y+height>bottom)newPage();};
  const text=(content:string,x:number,maxWidth:number,fontSize:number,lineHeight:number,bold=false,color='#202020')=>{
    doc.setFont('helvetica',bold?'bold':'normal');doc.setFontSize(fontSize);
    const lines=doc.splitTextToSize(content,maxWidth) as string[];
    for(const line of lines){ensure(lineHeight);doc.setFont('helvetica',bold?'bold':'normal');doc.setFontSize(fontSize);doc.setTextColor(color);doc.text(line,x,y);y+=lineHeight;}
  };
  text(title,margin,width,23,10,true,'#000000');y+=4;
  doc.setFont('helvetica','bold');doc.setFontSize(10.5);doc.setTextColor('#145ea8');doc.text(label,margin,y);
  doc.setFont('helvetica','normal');doc.setFontSize(9);doc.setTextColor('#515861');doc.text(report.status||'Rascunho',188,y,{align:'right'});y+=7;
  text(reportPeriod(week).replace(' → ',' a '),margin,width,9,5,false,'#515861');y+=8;
  const section=(number:string,heading:string,content:string,fallback:string)=>{
    ensure(29);doc.setFillColor(accent);doc.roundedRect(margin,y-4.5,9,7,1.8,1.8,'F');
    doc.setFont('helvetica','bold');doc.setFontSize(8);doc.setTextColor('#101010');doc.text(number,margin+4.5,y,{align:'center'});
    text(heading,margin+13,width-13,12.5,6,true,'#000000');y+=5;
    for(const line of (content.trim()||fallback).split('\n')) {
      if(!line.trim()){y+=3;continue;}
      const bullet=/^\s*[•\-*]\s+/.test(line),clean=line.replace(/^\s*[•\-*]\s+/,'');
      if(bullet){ensure(6);doc.setFillColor(accent);doc.circle(margin+1.7,y-1,.65,'F');}
      text(clean,bullet?margin+6:margin,bullet?width-6:width,10.5,5.8);y+=2;
    }
    y+=8;
  };
  section('01',reportHeadings.done,report.done,'Nenhuma tarefa selecionada.');
  section('02',reportHeadings.next,report.next,'Nenhuma tarefa selecionada.');
  section('03',reportHeadings.comments,report.comments,'Sem observações.');
  const pages=doc.getNumberOfPages();
  for(let i=1;i<=pages;i++) {
    doc.setPage(i);doc.setDrawColor('#000000');doc.line(margin,280,188,280);
    doc.setFont('helvetica','normal');doc.setFontSize(8);doc.setTextColor('#515861');
    const footer=doc.splitTextToSize(title,142) as string[];
    doc.text(footer[0]+(footer.length>1?'…':''),margin,287);doc.text(`${i} / ${pages}`,188,287,{align:'right'});
  }
  const filename=`${title.replace(/[\\/:*?"<>|]/g,'-').trim()||'Relatório semanal'}.pdf`;
  return {filename,bytes:doc.output('arraybuffer')};
}
/** Baixa o relatório em PDF, sem incluir os cards de métricas da tela. */
export async function downloadReportPdf(report:Report,week:string,label:string) {
  const {filename,bytes}=await buildReportPdf(report,week,label);
  const url=URL.createObjectURL(new Blob([bytes],{type:'application/pdf'}));
  const anchor=document.createElement('a');anchor.href=url;anchor.download=filename;anchor.click();
  setTimeout(()=>URL.revokeObjectURL(url),1500);
}
