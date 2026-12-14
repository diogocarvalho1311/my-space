/** Public calendar contracts contain event fields only; OAuth credentials never cross this boundary. */
export interface CalendarInfo {id:string;name:string;primary:boolean;writable:boolean;timeZone:string;color:string}
/** Google expands recurring events into occurrences; all-day end dates are exclusive.
 * Timed endpoints are ISO instants, while all-day endpoints are plain calendar dates. */
export interface CalendarEvent {id:string;title:string;description:string;location:string;start:string;end:string;allDay:boolean;etag:string;recurring:boolean;editable:boolean;url:string}
/** Connection readiness is separate from the owner's explicit Google authorization. */
export interface CalendarStatus {configured:boolean;connected:boolean}
/** Dates use the personal workspace's São Paulo time zone. */
export const CALENDAR_ZONE='America/Sao_Paulo';
/** Converts an instant to a date or editable wall clock without using the device's time zone. */
export function calendarDate(value:string,withTime=false):string {
  if(/^\d{4}-\d{2}-\d{2}$/.test(value))return value;
  const parts=new Intl.DateTimeFormat('en-CA',{timeZone:CALENDAR_ZONE,year:'numeric',month:'2-digit',day:'2-digit',...(withTime?{hour:'2-digit',minute:'2-digit',hourCycle:'h23' as const}:{})}).formatToParts(new Date(value));
  const get=(name:string)=>parts.find(part=>part.type===name)?.value??'';
  return `${get('year')}-${get('month')}-${get('day')}${withTime?`T${get('hour')}:${get('minute')}`:''}`;
}
/** Deterministic examples stay independent of the private Google account in public previews. */
export function demoCalendarEvents():CalendarEvent[] {
  return [
    {id:'demo-event-1',title:'Planejar a semana',description:'Compromisso fictício para conhecer a agenda.',location:'',start:'2026-06-18T09:00:00-03:00',end:'2026-06-18T09:45:00-03:00',allDay:false,etag:'demo',recurring:false,editable:false,url:''},
    {id:'demo-event-2',title:'Entrega do projeto',description:'Exemplo de evento de dia inteiro.',location:'',start:'2026-06-20',end:'2026-06-21',allDay:true,etag:'demo',recurring:false,editable:false,url:''},
  ];
}
