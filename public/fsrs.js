/* Independent implementation of the published FSRS-6 memory model.
   https://github.com/open-spaced-repetition/awesome-fsrs/wiki/The-Algorithm#fsrs-6
   Learning steps and interval rounding are Pinyin Lab policy, not Anki's scheduler. */
(function(root){'use strict';
const W=Object.freeze([.212,1.2931,2.3065,8.2956,6.4133,.8334,3.0194,.001,1.8722,.1666,.796,1.4835,.0614,.2629,1.6483,.6014,1.8729,.5425,.0912,.0658,.1542]);
const DAY=86400000,MIN=60000,RETENTION=.9,FACTOR=Math.pow(.9,-1/W[20])-1;
const clamp=(n,lo,hi)=>Math.min(hi,Math.max(lo,n));
const d0=g=>W[4]-Math.exp(W[5]*(g-1))+1;
const retrievability=(elapsed,s)=>Math.pow(1+FACTOR*Math.max(0,elapsed)/s,-W[20]);
function memory(old,g,now){if(!Number.isInteger(g)||g<1||g>4)throw Error('Invalid rating');if(!old)return {stability:W[g-1],difficulty:clamp(d0(g),1,10)};
 const s=old.stability,d=old.difficulty,t=Math.max(0,Math.floor((now-old.lastReview)/DAY)),r=retrievability(t,s);
 let next;if(t===0){const inc=Math.exp(W[17]*(g-3+W[18]))*Math.pow(s,-W[19]);next=s*(g>=2?Math.max(1,inc):inc);}else if(g===1){next=Math.min(s,W[11]*Math.pow(d,-W[12])*(Math.pow(s+1,W[13])-1)*Math.exp(W[14]*(1-r)));}else{next=s*(1+Math.exp(W[8])*(11-d)*Math.pow(s,-W[9])*Math.expm1(W[10]*(1-r))*(g===2?W[15]:1)*(g===4?W[16]:1));}
 return {stability:clamp(next,.001,36500),difficulty:clamp(W[7]*d0(4)+(1-W[7])*(d-W[6]*(g-3)*(10-d)/9),1,10)};
}
function days(s){return clamp(Math.round(s/FACTOR*(Math.pow(RETENTION,-1/W[20])-1)),1,36500);}
function options(old,now=Date.now()){
 const m=[1,2,3,4].map(g=>memory(old,g,now));let intervals=m.map(x=>days(x.stability)*DAY);let states=['review','review','review','review'];
 if(!old||old.state==='learning'||old.state==='relearning'){
  const learning=old?.state==='relearning'?'relearning':'learning';intervals[0]=(learning==='relearning'?10:1)*MIN;intervals[1]=(learning==='relearning'?15:5)*MIN;states[0]=states[1]=learning;
  if(!old){intervals[2]=10*MIN;states[2]='learning';}
 }else{intervals[0]=10*MIN;states[0]='relearning';}
 // Preserve nondecreasing successful-rating intervals after rounding (bounded maximum).
 for(let i=2;i<4;i++)if(states[i]==='review'&&states[i-1]==='review')intervals[i]=Math.min(36500*DAY,Math.max(intervals[i],intervals[i-1]+DAY));
 return m.map((x,i)=>({...x,state:states[i],due:now+intervals[i],intervalMs:intervals[i],lastReview:now,firstReview:old?.firstReview??now,reps:(old?.reps||0)+1,lapses:(old?.lapses||0)+(i===0&&old?.state==='review'?1:0),rating:i+1,model:'FSRS-6'}));
}
function label(ms){if(ms<DAY)return Math.round(ms/MIN)+' min';const n=Math.round(ms/DAY);return n+' '+(n===1?'day':'days');}
function localDay(t=Date.now()){const d=new Date(t);return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;}
function queue(cards,states,usage,limits,now=Date.now()){
 const due=[],learning=[],fresh=[],future=[];for(const c of cards){const s=states.get(c.uid);if(!s)fresh.push(c);else if(s.due<=now){(s.state==='review'?due:learning).push(c);}else future.push(s.due);}
 const byDue=(a,b)=>states.get(a.uid).due-states.get(b.uid).due;learning.sort(byDue);due.sort(byDue);
 const eligibleDue=due.slice(0,Math.max(0,limits.review-usage.review)),eligibleNew=fresh.slice(0,Math.max(0,limits.new-usage.new));
 return {learning,due:eligibleDue,fresh:eligibleNew,totalDue:due.length,totalNew:fresh.length,next:future.length?Math.min(...future):null};
}
const api={W,DAY,MIN,RETENTION,memory,retrievability,options,label,localDay,queue};if(typeof module==='object'&&module.exports)module.exports=api;else root.FSRS=api;
})(typeof globalThis!=='undefined'?globalThis:this);
