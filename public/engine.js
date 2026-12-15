(function(root){
'use strict';
const mark={a:'āáǎà',e:'ēéěè',i:'īíǐì',o:'ōóǒò',u:'ūúǔù',ü:'ǖǘǚǜ'};
function base(s){return String(s).toLowerCase().normalize('NFD').replace(/u\u0308/g,'ü').replace(/[\u0300\u0301\u0304\u030c]/g,'').normalize('NFC').replace(/u:|v/g,'ü').replace(/[\s’']/g,'');}
function accent(s,t){s=base(s);let i=s.indexOf('a');if(i<0)i=s.indexOf('e');if(i<0&&s.includes('ou'))i=s.indexOf('ou');if(i<0)for(let j=s.length-1;j>=0;j--)if(mark[s[j]]){i=j;break;}return t>=1&&t<=4&&i>=0?s.slice(0,i)+mark[s[i]][t-1]+s.slice(i+1):s;}
function token(s,t){s=base(s);if(!/^[a-zü]+$/.test(s)||(!/[aeiouü]/.test(s)&&!['m','n','ng','r'].includes(s))||!Number.isInteger(t)||t<1||t>5)return null;return {s,t};}
function matches(a,b){return a.length===b.length&&a.every((x,i)=>x.s===b[i].s&&x.t===b[i].t);}
// Sequence alignment: match, substitution, missing, extra, joined neutral chunks,
// and an unmarked trailing r for erhua. Never infer missing non-neutral tones.
function align(chunks,ref){
 const n=chunks.length,m=ref.length,dp=Array.from({length:n+1},()=>Array(m+1).fill(null));
 dp[0][0]={cost:0,count:0,ops:[]};
 const compare=(a,b)=>!b||a.cost<b.cost||(a.cost===b.cost&&a.count>b.count);
 function push(i,j,prev,ops){const cost=prev.cost+ops.reduce((c,o)=>c+({correct:0,tone:1,spelling:2,missing:2,extra:2}[o.status]),0);const count=prev.count+ops.filter(o=>o.status==='correct').length;const a={cost,count,ops:prev.ops.concat(ops)};if(compare(a,dp[i][j]))dp[i][j]=a;}
 function pair(x,j){const y=ref[j];return {input:x,expected:y,refIndex:j,status:x.s!==y.s?'spelling':x.t!==y.t?'tone':'correct'};}
 for(let i=0;i<=n;i++)for(let j=0;j<=m;j++){
  const p=dp[i][j];if(!p)continue;
  if(i<n&&j<m){const x=chunks[i];push(i+1,j+1,p,[pair(x,j)]);
   // A joined chunk may contain unmarked neutral syllables before its final tone.
   let joined=ref[j].s;
   for(let k=j+1;k<m&&joined.length<x.s.length;k++){joined+=ref[k].s;if(joined===x.s){const ops=ref.slice(j,k+1).map((y,l)=>pair({s:y.s,t:j+l===k?x.t:5},j+l));push(i+1,k+1,p,ops);}}
   // Also accept na3r for nar3, without interpreting r as a separate voiced syllable.
   if(i+1<n&&chunks[i+1].s==='r'&&chunks[i+1].t===5&&x.s+'r'===ref[j].s)push(i+2,j+1,p,[pair({s:x.s+'r',t:x.t},j)]);
  }
  if(j<m)push(i,j+1,p,[{input:null,expected:ref[j],refIndex:j,status:'missing'}]);
  if(i<n)push(i+1,j,p,[{input:chunks[i],expected:null,refIndex:null,status:'extra'}]);
 }
 return dp[n][m];
}
function evaluate(chunks,variants){let best=null;for(const v of variants){for(const ref of [v.original,v.spoken]){const a=align(chunks,ref);const exact=a.cost===0;const visible=a.ops.filter(o=>o.input);const candidate={exact,ops:a.ops,parts:visible.map(o=>o.status),count:a.count,missing:a.ops.filter(o=>o.status==='missing').length,extra:a.ops.filter(o=>o.status==='extra').length,cost:a.cost,variant:v,input:visible.map(o=>o.input)};if(!best||candidate.cost<best.cost||candidate.cost===best.cost&&candidate.count>best.count)best=candidate;}}return best;}
const api={base,accent,token,matches,align,evaluate};if(typeof module!=='undefined')module.exports=api;else root.Pinyin=api;
})(typeof globalThis!=='undefined'?globalThis:this);
