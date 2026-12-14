/** Pure calendar geometry uses São Paulo wall time, exclusive endpoints and separate lanes for overlaps. */
import {addDays} from './domain';
import {calendarDate,type CalendarEvent} from './calendar';

/** Visible calendar modes share a complete date range with the event API. */
export type CalendarMode='day'|'week'|'month';
/** Minutes are local to one day; lane/count describe one connected group of overlapping events. */
export interface CalendarSegment {event:CalendarEvent;start:number;end:number;lane:number;columns:number}
/** One minute maps to one CSS pixel; all views use the same hour spacing. */
export const CALENDAR_HOUR_HEIGHT=60;

/** Month ranges include adjacent dates so every displayed week can show its actual events. */
export function calendarPeriod(date:string,mode:CalendarMode):{from:string;to:string} {
  if(mode==='day')return {from:date,to:addDays(date,1)};
  const monday=(value:string)=>addDays(value,-((new Date(value+'T12:00:00Z').getUTCDay()+6)%7));
  if(mode==='week'){const from=monday(date);return {from,to:addDays(from,7)};}
  const first=date.slice(0,7)+'-01',next=new Date(first+'T12:00:00Z');next.setUTCMonth(next.getUTCMonth()+1);
  const from=monday(first),last=addDays(next.toISOString().slice(0,10),-1);
  return {from,to:addDays(monday(last),7)};
}
/** An event ending at midnight does not occupy the next day; all-day end dates are also exclusive. */
export function calendarOccurs(event:CalendarEvent,day:string):boolean {
  const start=calendarDate(event.start),end=event.allDay?event.end:calendarDate(new Date(Date.parse(event.end)-1).toISOString());
  return start<=day&&(event.allDay?day<end:day<=end);
}
/** Clips overnight events and assigns equal-width lanes within each group, including nested overlaps. */
export function calendarSegments(events:CalendarEvent[],day:string):CalendarSegment[] {
  const minute=(value:string)=>Number(value.slice(11,13))*60+Number(value.slice(14,16));
  const segments=events.filter(event=>!event.allDay&&calendarOccurs(event,day)).map(event=>{
    const start=calendarDate(event.start,true),end=calendarDate(event.end,true);
    return {event,start:start.slice(0,10)<day?0:minute(start),end:end.slice(0,10)>day?1440:minute(end),lane:0,columns:1};
  }).filter(item=>item.end>item.start).sort((a,b)=>a.start-b.start||b.end-a.end||a.event.id.localeCompare(b.event.id));
  let group:CalendarSegment[]=[],ends:number[]=[],groupEnd=-1;
  const finish=()=>{for(const item of group)item.columns=ends.length;group=[];ends=[];};
  for(const item of segments){
    if(item.start>=groupEnd)finish();
    const end=Math.min(1440,Math.max(item.end,item.start+24)),available=ends.findIndex(value=>value<=item.start);
    item.lane=available<0?ends.length:available;ends[item.lane]=end;group.push(item);groupEnd=Math.max(groupEnd,end);
  }
  finish();return segments;
}
