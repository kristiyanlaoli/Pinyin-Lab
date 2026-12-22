'use strict';
(function(root){
  const names=['Egg','Hatchling','Baby Dragon','Young Dragon','Adult Dragon','Ancient Dragon','Celestial Dragon'];
  const elements=['wood','fire','earth','metal','water'];
  const mastery=[0,0,0,0,30,50,80];
  const memory=new Map();
  function record(id,write) {
    const key=typeof Identity==='undefined' ? id : Identity.key('dragon-v1:'+id);
    if(write) {
      memory.set(key,write);
      try {localStorage.setItem(key,JSON.stringify(write));} catch {}
      return;
    }
    try {return JSON.parse(localStorage.getItem(key)) || memory.get(key) || {};} catch {return memory.get(key)||{};}
  }
  const localDay=ts=>{const d=new Date(ts);return Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())/86400000;};
  function register(keys){
    const counts=new Map(elements.map(e=>[e,0]));
    const pending=[];
    for(const key of keys){
      const p=record(key);
      if(!counts.has(p.element))pending.push(key);
      else counts.set(p.element,counts.get(p.element)+1);
    }
    for(const key of pending){
      const min=Math.min(...counts.values());
      const pool=elements.filter(e=>counts.get(e)===min);
      const element=pool[Math.floor(Math.random()*pool.length)];
      record(key,{...record(key),element});
      counts.set(element,min+1);
    }
  }
  function completed(key,now=Date.now()){
    const day=localDay(now);
    const global=record('streak');
    if(global.day!==day)record('streak',{day,days:global.day===day-1 ? global.days+1 : 1});
    record(key,{...record(key),last:day});
  }
  function streak(now=Date.now()){
    const s=record('streak');
    return s.day>=localDay(now)-1 ? s.days : 0;
  }
  function game(key,book,lesson,length,now=Date.now(),mode='hexa'){
    const p=record(key), day=localDay(now);
    const lessons=p.gameDay===day ? p.lessons : {};
    const id=JSON.stringify([String(book),String(lesson),...(mode==='rain'?['rain']:[])]);
    if(lessons[id]||!(length>0))return 0;
    const xp=Math.ceil(length/3);
    record(key,{...p,gameXP:(p.gameXP||0)+xp,gameDay:day,lessons:{...lessons,[id]:true}});
    return xp;
  }
  function thresholds(count){
    const total=Math.min(50000,Math.max(1000,Math.round(count*50000/4500)));
    return [0,Math.max(30,Math.round(total*.002)),Math.max(60,Math.round(total*.02)),
      Math.round(total*.1),Math.round(total*.3),Math.round(total*.6),total];
  }
  function status(key,count,data,now=Date.now()){
    const p=record(key), limits=thresholds(count), rewarded=new Set();
    let xp=p.gameXP||0, mastered=0, due=0, oldest=now;
    for(const l of data.logs||[]){
      if(!l.exact||!l.uid)continue;
      const practice=l.mode==='free'||l.mode==='mistake'||l.mode==='daily-practice';
      const id=[l.day||localDay(l.at),practice,l.uid].join('/');
      if(!rewarded.has(id))xp+=practice?1:3;
      rewarded.add(id);
    }
    for(const s of data.states.values()){
      if(s.due<=now){due++;oldest=Math.min(oldest,s.due);}
      else if(s.state==='review')mastered++;
    }
    let stage=p.stage||0;
    while(stage<6 && xp>=limits[stage+1] && mastered*100>=count*mastery[stage+1])stage++;
    if(stage>(p.stage||0)) record(key,{...p,stage});
    const today=localDay(now);
    const days=Math.min(today-(p.last??0),today-localDay(oldest));
    const mood=!due?'happy':days>=7?'sad':days>=4?'lonely':days>=2?'sleepy':'normal';
    const nextXP=limits[stage+1]??limits[6];
    const ratio=stage===6?1:Math.min(1,Math.max(0,(xp-limits[stage])/(nextXP-limits[stage])));
    return {xp,total:limits[6],stage,name:names[stage],element:p.element||'fire',mood,nextXP,
      nextMastery:mastery[stage+1]||0,mastered,thresholds:limits,ratio,evolved:stage>(p.seen||0)};
  }
  function seen(key){
    const p=record(key);
    record(key,{...p,seen:p.stage||0});
  }
  const api={register,completed,game,status,seen,streak,names,thresholds};
  if(typeof module==='object')module.exports=api;
  else root.Dragon=api;
})(globalThis);
