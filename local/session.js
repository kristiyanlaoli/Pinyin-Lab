'use strict';
// One resumable session per browser profile/origin. The review log is the
// authoritative checkpoint: each session step has a unique IndexedDB key.
const Session=(()=>{
 const key=typeof Identity==='undefined'?'pinyin-lab-session-v1':Identity.key('pinyin-lab-session-v1');
 function read(){const v=localStorage.getItem(key);if(!v)return null;const s=JSON.parse(v);if(s.version!==1||typeof s.id!=='string'||!Array.isArray(s.queue)||!s.queue.length||!['daily','free','mistake'].includes(s.mode)||!Number.isInteger(s.index)||s.index<0||s.index>s.queue.length)throw Error('Invalid saved session. Discard it to start again.');return s;}
 function write(s){localStorage.setItem(key,JSON.stringify(s));}
 function clear(id){if(id==null||read()?.id===id)localStorage.removeItem(key);}
 function eventId(id,step){return `session:${id}:${step}`;}
 function reconcile(s,logs){const byId=new Map(logs.map(x=>[x.eventId,x]));let i=0,correct=0;while(i<s.queue.length){const log=byId.get(eventId(s.id,i));if(!log||log.uid!==s.queue[i])break;if(log.exact)correct++;i++;}if(i<s.index)throw Error('Saved review history is missing. Start a new session rather than risking duplicate reviews.');return {...s,index:i,correct,draft:i===s.index?s.draft:null};}
 return {read,write,clear,eventId,reconcile};
})();
