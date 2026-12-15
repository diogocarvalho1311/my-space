/** Selectable-text A4 reports mirror the workspace's blue paper, white panel and linked task rows. */
import {groupLabel,type Report,type Task} from '../../shared/domain';
import {defaultReportTitle,reportHeadings,reportPeriod} from '../../shared/reports';
import {loadReportPdfFonts,type ReportPdfFonts} from './report-pdf-fonts';
import {saveNativePdf} from './native-app';

/** Task snapshots supply selected rows' labels; non-browser callers may provide embedded fonts. */
interface PdfOptions {tasks?:Task[];fonts?:ReportPdfFonts}
/** Builds paginated vector text without controls, time metrics, unselected tasks or clipped scroll areas. */
export async function buildReportPdf(report:Report,week:string,label:string,options:PdfOptions={}) {
  const {jsPDF}=await import('jspdf'),doc=new jsPDF({unit:'mm',format:'a4',compress:true});
  const fonts=options.fonts??(typeof window!=='undefined'?await loadReportPdfFonts():undefined);
  if(fonts)for(const [file,family,style,data] of [['body.ttf','ReportBody','normal',fonts.regular],['bold.ttf','ReportBody','bold',fonts.bold],['heading.ttf','ReportHeading','bold',fonts.heading]]){
    doc.addFileToVFS(file,data);doc.addFont(file,family,style);
  }
  const colors={sky:'#dceeff',paper:'#ffffff',ink:'#000000',muted:'#515861',rule:'#d6dce2',mint:'#55db9c',lavender:'#e9ccff',blue:'#4da2ff'};
  const title=report.title??defaultReportTitle(week,label),left=23,right=187,width=164,bottom=269;
  doc.setProperties({title,subject:'Relatório semanal',creator:'my space!'});
  /** Measures and draws with identical fonts so wrapping matches the final PDF. */
  function font(size:number,bold=false,heading=false){doc.setFont(fonts?(heading?'ReportHeading':'ReportBody'):'helvetica',bold?'bold':'normal');doc.setFontSize(size);}
  function lines(value:string,maxWidth=width,size=10,bold=false,heading=false):string[]{font(size,bold,heading);return doc.splitTextToSize(value,maxWidth);}
  function text(value:string|string[],x:number,y:number,size=10,bold=false,color=colors.ink,heading=false){font(size,bold,heading);doc.setTextColor(color);doc.text(value,x,y,{lineHeightFactor:1.45});}
  const titleLines=lines(title,width,24,true,true),titleHeight=titleLines.length*10;
  type Page={top:number;end:number;draw:(()=>void)[]};
  const pages:Page[]=[{top:39+titleHeight,end:39+titleHeight,draw:[]}];let y=pages[0].top+9;
  /** Reserves whole rows; long free text is split before reaching this helper. */
  function ensure(height:number){if(y+height>bottom){pages.at(-1)!.end=y;pages.push({top:29,end:29,draw:[]});y=38;}}
  function place(height:number,draw:(top:number)=>void){ensure(height);const top=y;pages.at(-1)!.draw.push(()=>draw(top));y+=height;pages.at(-1)!.end=y;}
  /** Simple vector symbols stay crisp at print size and match the page's icon language. */
  function icon(kind:'done'|'next'|'comments',x:number,top:number){
    doc.setDrawColor(colors.ink);doc.setLineWidth(.3);
    if(kind==='done'){doc.circle(x+1.6,top+1.6,1.6);doc.lines([[.7,.7],[1.2,-1.3]],x+.6,top+1.5);}
    else{doc.roundedRect(x,top,3.2,3.5,.4,.4);if(kind==='next'){doc.line(x,top+1.2,x+3.2,top+1.2);doc.line(x+.8,top-.5,x+.8,top+.5);doc.line(x+2.4,top-.5,x+2.4,top+.5);}else{doc.line(x+.7,top+1.2,x+2.5,top+1.2);doc.line(x+.7,top+2.2,x+2.5,top+2.2);}}
  }
  /** Notes keep manual line breaks and long URLs, expanding across pages instead of scroll areas. */
  function paragraph(content:string,caption?:string){
    if(!content.trim())return;
    const wrapped=content.trim().split('\n').flatMap(line=>line?lines(line,width-8,10):['']);
    ensure(22);if(caption)place(8,top=>text(caption,left,top+4,9,true));
    let offset=0;
    while(offset<wrapped.length){ensure(14);const count=Math.max(1,Math.min(wrapped.length-offset,Math.floor((bottom-y-8)/5.2))),chunk=wrapped.slice(offset,offset+count),height=chunk.length*5.2+8;
      place(height,top=>{doc.setDrawColor('#b5bdc7');doc.setLineWidth(.2);doc.roundedRect(left,top,width,height,2.5,2.5);chunk.forEach((line,index)=>text(line,left+4,top+5.5+index*5.2,10));});offset+=count;if(offset<wrapped.length)y+=3;
    }
    y+=5;
  }
  /** Task names wrap with their workspace subtitle; unusually long legacy names may span pages. */
  function taskRow(title:string,subtitle:string){
    const name=lines(title,width-8,10,true),sub=lines(subtitle,width-11,8),height=name.length*5+sub.length*4+7;
    ensure(Math.min(height,80));let offset=0;
    while(offset<name.length){ensure(16);const count=Math.max(1,Math.min(name.length-offset,Math.floor((bottom-y-12-sub.length*4)/5))),chunk=name.slice(offset,offset+count),last=offset+count===name.length,first=offset===0;
      place(chunk.length*5+(last?sub.length*4+7:4),top=>{
        if(first){doc.setFillColor(colors.ink);doc.roundedRect(left,top+.5,2.8,2.8,.3,.3,'F');doc.setDrawColor(colors.paper);doc.setLineWidth(.35);doc.lines([[.6,.6],[1.2,-1.4]],left+.5,top+1.7);}
        chunk.forEach((line,index)=>text(line,left+6,top+3+index*5,10,true));
        if(last){const base=top+chunk.length*5;doc.setFillColor(colors.blue);doc.circle(left+6.8,base+1.5,.6,'F');sub.forEach((line,index)=>text(line,left+9,base+2.5+index*4,8,false,colors.muted));doc.setDrawColor(colors.rule);doc.setLineWidth(.2);doc.line(left,top+chunk.length*5+sub.length*4+5,right,top+chunk.length*5+sub.length*4+5);}
      });offset+=count;
    }
  }
  /** Headings stay with their first content row; selected task counts match the current draft. */
  function section(kind:'done'|'next',heading:string){
    const ids=kind==='done'?report.doneTaskIds:report.nextTaskIds,notes=kind==='done'?report.doneNotes:report.nextNotes;
    const selected=ids!==undefined&&options.tasks?ids.map(id=>options.tasks!.find(task=>task.id===id)).filter((task):task is Task=>!!task):undefined;
    const legacy=report[kind].trim(),headingLines=lines(heading,width-7,12,true,true),headingHeight=headingLines.length*6+6;
    ensure(headingHeight+30);if(y>pages.at(-1)!.top+9)place(5,top=>{doc.setDrawColor(colors.rule);doc.setLineWidth(.2);doc.line(16,top,194,top);});
    place(headingHeight,top=>{icon(kind,left,top+.6);headingLines.forEach((line,index)=>text(line,left+6,top+4+index*6,12,true,colors.ink,true));});
    const rows=selected?.map(task=>({title:task.title,subtitle:groupLabel(task)}))??legacy.split('\n').filter(line=>/^\s*[•\-*]\s+/.test(line)).map(line=>({title:line.replace(/^\s*[•\-*]\s+/,''),subtitle:label}));
    if(rows.length){place(9,top=>{text('Tarefas vinculadas',left,top+4,8,false,colors.muted);const x=left+31;doc.setFillColor(colors.lavender);doc.setDrawColor(colors.ink);doc.roundedRect(x,top+.5,Math.max(5,4+String(rows.length).length*1.5),5,2.5,2.5,'FD');text(String(rows.length),x+1.8,top+4,8,true);});for(const row of rows)taskRow(row.title,row.subtitle);y+=4;}
    const free=selected!==undefined?notes||'':rows.length?legacy.split('\n').filter(line=>!/^\s*[•\-*]\s+/.test(line)).join('\n'):legacy;
    if(free.trim())paragraph(free,'Complemento livre');
    if(!rows.length&&!free.trim())place(10,top=>text('Nenhuma tarefa selecionada.',left,top+4,9,false,colors.muted));
  }
  place(10,top=>text('Seu relatório semanal',left,top+4.5,16,true,colors.ink,true));
  const labelLines=lines(label,110,11,true),labelHeight=labelLines.length*5+4;
  place(labelHeight+5,top=>{text('Relatório de',left,top+2,8,false,colors.muted);labelLines.forEach((line,index)=>text(line,left,top+8+index*5,11,true));const status=report.status||'Rascunho';font(9);const badgeWidth=doc.getTextWidth(status)+8;doc.setFillColor(status==='Enviado'?colors.mint:colors.lavender);doc.setDrawColor(colors.ink);doc.roundedRect(right-badgeWidth,top+1,badgeWidth,7,3.5,3.5,'FD');text(status,right-badgeWidth+4,top+5.5,9);});
  const period=lines(reportPeriod(week).replace(' → ',' a '),width-7,9);
  place(period.length*4.5+6,top=>{icon('next',left,top);period.forEach((line,index)=>text(line,left+6,top+3+index*4.5,9,false,colors.muted));});
  section('done',reportHeadings.done);section('next',reportHeadings.next);
  ensure(34);place(10,top=>{icon('comments',left,top+1);text(reportHeadings.comments,left+6,top+4.5,12,true,colors.ink,true);});
  if(report.comments.trim())paragraph(report.comments);else place(10,top=>text('Sem observações.',left,top+4,9,false,colors.muted));
  /** Every page has its own panel and footer; content stays above the protected footer area. */
  pages.forEach((page,index)=>{
    if(index)doc.addPage();doc.setFillColor(colors.sky);doc.rect(0,0,210,297,'F');doc.setDrawColor(colors.ink);doc.setLineWidth(.25);
    doc.setFillColor(colors.mint);doc.roundedRect(16,10,7,7,2,2,'FD');doc.setFillColor(colors.paper);doc.circle(19.5,13.5,2.35,'FD');doc.setFillColor('#ffd731');doc.triangle(20.7,12,19.7,14,18.2,15,'FD');
    text('my space!',26,15,12,true,colors.ink,true);text('RELATÓRIO SEMANAL',153,14.5,8,false,colors.muted);
    if(!index){titleLines.forEach((line,n)=>text(line,16,31+n*10,24,true,colors.ink,true));text('Reúna as entregas e planeje o que vem pela frente.',16,32+titleHeight,9,false,colors.muted);}
    else text('Seu relatório semanal · continuação',16,24,9,false,colors.muted);
    doc.setFillColor(colors.paper);doc.setDrawColor(colors.ink);doc.roundedRect(16,page.top,178,Math.min(279,page.end+8)-page.top,5,5,'FD');
    page.draw.forEach(draw=>draw());text('Desenvolvido por Diogo Carvalho',16,288,7.5,false,colors.muted);text(`${index+1} / ${pages.length}`,183,288,8,false,colors.muted);
  });
  const filename=`${title.replace(/[\\/:*?"<>|]/g,'-').trim()||'Relatório semanal'}.pdf`;
  return {filename,bytes:doc.output('arraybuffer')};
}
/** Downloads the edited draft, embedding local fonts and only the selected task snapshots. */
export async function downloadReportPdf(report:Report,week:string,label:string,tasks?:Task[]) {
  const {filename,bytes}=await buildReportPdf(report,week,label,{tasks});
  if(saveNativePdf(bytes,filename))return;
  const url=URL.createObjectURL(new Blob([bytes],{type:'application/pdf'}));
  const anchor=document.createElement('a');anchor.href=url;anchor.download=filename;anchor.click();setTimeout(()=>URL.revokeObjectURL(url),1500);
}
