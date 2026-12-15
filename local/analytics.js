/* Analytics uses actual saved review events; never reconstruct missing tone observations. */
(function(root){'use strict';
const day=t=>{const d=new Date(t);return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;};
function daysAround(now,count,offset=0){const d=new Date(now);d.setHours(12,0,0,0);d.setDate(d.getDate()+offset);return Array.from({length:count},(_,i)=>{const x=new Date(d);x.setDate(x.getDate()+i);return day(x);});}
function calculate(cards,states,logs,{period=30,mode='all',now=Date.now()}={}){
 const cardMap=new Map(cards.map(c=>[c.uid,c]));const valid=logs.filter(l=>cardMap.has(l.uid)&&Number.isFinite(l.at)&&l.at<=now);const modeLogs=valid.filter(l=>mode==='all'||(l.mode||'daily')===mode);const start=period==='all'?null:daysAround(now,1,1-Number(period))[0];const chosen=modeLogs.filter(l=>!start||day(l.at)>=start);const activity=new Map(),allActivity=new Map(),mistakes=new Map(),tones=Array.from({length:5},()=>({total:0,correct:0})),errors={tone:0,spelling:0,missing:0,extra:0};let correct=0,toneEvents=0;
 for(const l of modeLogs){const k=day(l.at);allActivity.set(k,(allActivity.get(k)||0)+1);}
 for(const l of chosen){const k=day(l.at),a=activity.get(k)||{total:0,correct:0};a.total++;if(l.exact){correct++;a.correct++;}else{mistakes.set(l.uid,(mistakes.get(l.uid)||0)+1);for(const key of Object.keys(errors))errors[key]+=Number(l.errors?.[key])||0;}activity.set(k,a);if(Array.isArray(l.tones)&&l.tones.length){toneEvents++;for(const t of l.tones){if(Number.isInteger(t.tone)&&t.tone>=1&&t.tone<=5){const r=tones[t.tone-1];r.total++;if(t.correct)r.correct++;}}}}
 let streak=0;const today=day(now);let offset=allActivity.has(today)?0:-1;while(allActivity.has(daysAround(now,1,offset-streak)[0]))streak++;
 const mastery={new:0,learning:0,young:0,mature:0},byBook=new Map(),forecast=new Map(daysAround(now,14).map(d=>[d,0]));let overdue=0;
 for(const c of cards){const s=states.get(c.uid);const group=!s?'new':s.state!=='review'?'learning':s.intervalMs>=21*86400000?'mature':'young';mastery[group]++;const key=c.book||'Other';const g=byBook.get(key)||{total:0,studied:0,mature:0};g.total++;if(s)g.studied++;if(group==='mature')g.mature++;byBook.set(key,g);if(s&&Number.isFinite(s.due)){if(s.due<now)overdue++;const k=day(s.due);if(forecast.has(k))forecast.set(k,forecast.get(k)+1);}}
 return {attempts:chosen.length,correct,accuracy:chosen.length?correct/chosen.length:null,unique:new Set(chosen.map(l=>l.uid)).size,streak,mastery,byBook,activity,allActivity,tones,toneEvents,errors,forecast,overdue,hardest:[...mistakes].sort((a,b)=>b[1]-a[1]).slice(0,10).map(([id,count])=>({card:cardMap.get(id),count})),logs:chosen.slice().sort((a,b)=>b.at-a.at)};
}
const api={day,daysAround,calculate};if(typeof module==='object'&&module.exports)module.exports=api;else root.Analytics=api;
})(typeof globalThis!=='undefined'?globalThis:this);
