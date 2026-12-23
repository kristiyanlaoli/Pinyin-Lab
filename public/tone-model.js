'use strict';
(function(root) {
  const P = typeof module === 'object' ? require('./engine.js') : root.Pinyin;
  const label = ref => ref.map(x=>P.accent(x.s,x.t)).join(' ');
  const sequence = ref => ref.map(x=>x.t).join('');
  function prepare(cards) {
    const out=[];
    for(const card of cards) {
      const hanzi=String(card?.hanzi||'').trim();
      const variants=card?.variants;
      if(!/[\p{Unified_Ideograph}〇]/u.test(hanzi) || !variants?.length) continue;
      const valid=ref=>Array.isArray(ref) && ref.length>0 && ref.length<=8 &&
        ref.every(x=>x && /^[a-zü]+$/.test(x.s) && Number.isInteger(x.t) && x.t>=1 && x.t<=5);
      if(!variants.every(v=>valid(v?.spoken)&&valid(v?.original)))continue;
      const {original,spoken}=variants[0];
      const tones=sequence(spoken);
      // A recording shared by multiple readings must have a single answer.
      if(variants.some(v=>sequence(v.spoken)!==tones))continue;
      const reading=label(spoken);
      out.push({hanzi,audio:card.audio,tones,reading,source:label(original),
        dictionary:sequence(original),plain:spoken.map(x=>x.s).join(' '),
        meaning:String(card.meaning||'').trim(),...(card.simplified?{lang:'zh-CN'}:{}),say:card.simplified||hanzi.split(/[\/／（(]/)[0] || hanzi});
    }
    return out;
  }
  function mix(items,random) {
    const a=items.slice();
    for(let i=a.length-1;i>0;i--){
      const j=Math.floor(random()*(i+1));
      [a[i],a[j]]=[a[j],a[i]];
    }
    return a;
  }
  function choices(word,random=Math.random) {
    const correct=word.tones, near=[], far=[];
    for(let i=0;i<correct.length;i++){
      for(const t of '12345'){
        if(t===correct[i])continue;
        const alt=correct.slice(0,i)+t+correct.slice(i+1);
        if(alt!==word.dictionary)near.push(alt);
        if(correct.length>1){
          const j=(i+1)%correct.length;
          const u=String(Number(correct[j])%4+1);
          const swapped=alt.slice(0,j)+u+alt.slice(j+1);
          if(swapped!==word.dictionary)far.push(swapped);
        }
      }
    }
    const pool=[...new Set([...mix(near,random).slice(0,2),...mix(far,random),...mix(near,random)])];
    return mix([correct,...pool.slice(0,3)],random);
  }
  function create(words,random=Math.random) {
    if(!words.length) throw Error('No tone questions');
    const total=words.length;
    let queue=mix(words,random), misses=[], index=0, pass=1, selected='', hits=0;
    let options=choices(queue[0],random);
    function answer(value) {
      if(selected || !queue[index] || !options.includes(value))return false;
      selected=value;
      if(value===queue[index].tones) hits++;
      else misses.push(queue[index]);
      return true;
    }
    function next() {
      if(!selected)return;
      index++;
      selected='';
      options=queue[index]?choices(queue[index],random):[];
    }
    function retry() {
      if(index!==queue.length || !misses.length)return;
      queue=mix(misses,random);
      misses=[];
      index=0;
      pass++;
      options=choices(queue[0],random);
    }
    return {answer,next,retry,total,get hits(){return hits;},get pass(){return pass;},
      get count(){return queue.length;},get index(){return index;},get selected(){return selected;},
      get current(){return queue[index];},get options(){return options;},get misses(){return misses;},
      get done(){return index===queue.length && !misses.length;}};
  }
  const api={prepare,choices,create};
  if(typeof module==='object')module.exports=api;
  else root.ToneModel=api;
})(globalThis);
