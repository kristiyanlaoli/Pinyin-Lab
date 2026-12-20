'use strict';
(function(root){
const labels={daily:'Daily Review',free:'Free Practice',mistake:'Mistake Review'};
function history(logs){const out=new Map();for(const log of [...logs].sort((a,b)=>a.at-b.at)){if(!log.uid)continue;const s=out.get(log.uid)||{wrong:0,recovered:0,attempts:0,tone:0,spelling:0,missing:0,extra:0,lastWrong:0,lastAt:0,lastExact:null};s.attempts++;if(log.exact&&s.wrong)s.recovered=Math.min(2,s.recovered+1);if(!log.exact){s.recovered=0;s.wrong++;s.lastWrong=Math.max(s.lastWrong,log.at||0);for(const k of ['tone','spelling','missing','extra'])s[k]+=Number(log.errors?.[k])||0;}if((log.at||0)>=s.lastAt){s.lastAt=log.at||0;s.lastExact=!!log.exact;}out.set(log.uid,s);}return out;}
function mistakes(cards,stats,filter='all',order='frequent'){const matching=cards.filter(c=>{const s=stats.get(c.uid);return !!s&&s.wrong>0&&s.recovered<2&&(filter==='all'||(filter==='incomplete'?(s.missing+s.extra)>0:s[filter]>0));});if(order==='frequent')matching.sort((a,b)=>stats.get(b.uid).wrong-stats.get(a.uid).wrong||stats.get(b.uid).lastWrong-stats.get(a.uid).lastWrong);return matching;}
function shuffle(list,rand=Math.random){const copy=list.slice();for(let i=copy.length-1;i>0;i--){const j=Math.floor(rand()*(i+1));[copy[i],copy[j]]=[copy[j],copy[i]];}return copy;}
const api={labels,history,mistakes,shuffle};if(typeof module==='object'&&module.exports)module.exports=api;else root.StudyModes=api;
})(typeof globalThis!=='undefined'?globalThis:this);
