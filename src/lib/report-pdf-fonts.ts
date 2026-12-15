/** Local workspace typefaces embedded in the PDF, including Portuguese accents. */
export interface ReportPdfFonts {regular:string;bold:string;heading:string}
let pending:Promise<ReportPdfFonts>|undefined;
/** Caches font downloads for this session; failures remain retryable on the next export. */
export function loadReportPdfFonts():Promise<ReportPdfFonts> {
  return pending??=Promise.all(['font-0.ttf','font-3.ttf','font-6.ttf'].map(async name=>{
    const response=await fetch(`/fonts/${name}`);
    if(!response.ok)throw new Error('Não foi possível carregar a fonte do relatório.');
    const bytes=new Uint8Array(await response.arrayBuffer());let binary='';
    for(let start=0;start<bytes.length;start+=32768)binary+=String.fromCharCode(...bytes.subarray(start,start+32768));
    return btoa(binary);
  })).then(([regular,bold,heading])=>({regular,bold,heading})).catch(error=>{pending=undefined;throw error;});
}
