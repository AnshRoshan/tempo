import React from 'react';
import { Activity, CalendarDays, ChevronLeft, ChevronRight, Clock, Download, Droplets, Dumbbell, FileSpreadsheet, Flame, Moon } from 'lucide-react';
import type { ScheduleSubTab, ThemeMode, TrackSubTab, ViewName } from '../lib/tempoTypes';

const TITLES: Record<ViewName,string> = {
  Today:'Daily journal','90-day plan':'2027 planner',Track:'Track & wellness',
  Progress:'Progress & calculators','Field guide':'Field guide',Profile:'Account & settings',
};
const SCHEDULE = [
  {id:'day',label:'Day Focus',short:'Day',Icon:Clock},{id:'year',label:'2027 Calendar',short:'Calendar',Icon:CalendarDays},{id:'fitness',label:'90-Day Fitness',short:'Fitness',Icon:Dumbbell},
] as const;
const TRACK = [
  {id:'gps',label:'GPS & Fit',short:'GPS',Icon:Activity},{id:'workouts',label:'Workouts',short:'Workouts',Icon:Flame},
  {id:'fuel',label:'Fuel & Water',short:'Fuel',Icon:Droplets},{id:'recovery',label:'Recovery',short:'Recovery',Icon:Moon},
] as const;
type DateControls={value:string;min:string;max:string;label:string;previousLabel:string;nextLabel:string;onChange:(value:string)=>void;onPrevious:()=>void;onNext:()=>void;meta?:string;};
interface Props {
 view:ViewName;theme:ThemeMode;setTheme:(theme:ThemeMode)=>void;
 schedule:ScheduleSubTab;setSchedule:(tab:ScheduleSubTab)=>void;
 track:TrackSubTab;setTrack:(tab:TrackSubTab)=>void;
 date?:DateControls;onCsv:()=>void;onJson:()=>void;
}

export function WorkspaceHeader({view,theme,setTheme,schedule,setSchedule,track,setTrack,date,onCsv,onJson}:Props){
 const tabs=view==='90-day plan'?SCHEDULE:view==='Track'?TRACK:undefined;
 const selected=view==='90-day plan'?schedule:track;
 const change=(id:string)=>view==='90-day plan'?setSchedule(id as ScheduleSubTab):setTrack(id as TrackSubTab);
 const tools=!!(tabs||date||view==='Progress');
 return <header className="tempo-page-header no-print" data-context={tools?'true':'false'}>
   <div className="tempo-page-heading"><h1 id="workspace-title">{TITLES[view]}</h1></div>
   {tools && <div className="tempo-header-tools">
     {tabs && <div className="tempo-header-tabs" role="tablist" aria-label={view==='90-day plan'?'Schedule sections':'Tracking sections'}>
       {tabs.map(({id,label,short,Icon},index)=><button key={id} type="button" role="tab" aria-label={label} aria-selected={selected===id} tabIndex={selected===id?0:-1}
        onClick={()=>change(id)}
        onKeyDown={e=>{const byKey:Record<string,number>={ArrowRight:(index+1)%tabs.length,ArrowLeft:(index+tabs.length-1)%tabs.length,Home:0,End:tabs.length-1};const n=byKey[e.key];if(n===undefined)return;e.preventDefault();change(tabs[n].id);const next=e.currentTarget.parentElement?.querySelectorAll<HTMLButtonElement>('[role=tab]')[n];next?.focus();}}
        className="tempo-context-tab"><Icon className="size-4 shrink-0" aria-hidden="true"/><span className="tempo-tab-full">{label}</span><span className="tempo-tab-short" aria-hidden="true">{short}</span></button>)}
     </div>}
     {date && <div className="tempo-header-date" role="group" aria-label="Date navigation">
       {date.meta && <span className="tempo-date-meta">{date.meta}</span>}
       <button className="tempo-icon-button" type="button" aria-label={date.previousLabel} disabled={date.value<=date.min} onClick={date.onPrevious}><ChevronLeft size={16}/></button>
       <input type="date" aria-label={date.label} min={date.min} max={date.max} value={date.value} onChange={e=>e.target.value&&date.onChange(e.target.value)}/>
       <button className="tempo-icon-button" type="button" aria-label={date.nextLabel} disabled={date.value>=date.max} onClick={date.onNext}><ChevronRight size={16}/></button>
     </div>}
     {view==='Progress' && <div className="tempo-header-actions">
       <button type="button" onClick={onCsv}><FileSpreadsheet size={15}/>Export CSV</button>
       <button type="button" onClick={onJson}><Download size={15}/>JSON backup</button>
     </div>}
   </div>}
   <div className="tempo-appearance">
     <span className="tempo-theme-swatch" data-theme={theme} aria-hidden="true"/>
     <select aria-label="Appearance" value={theme} onChange={e=>setTheme(e.target.value as ThemeMode)} className="tempo-theme-select">
       <option value="light">Light</option><option value="dark">Graphite</option><option value="amoled">AMOLED</option>
     </select>
   </div>
 </header>;
}
