'use strict';
(function(root){
  const pinyin = typeof module === 'object' ? require('./engine.js') : root.Pinyin;
  const speeds = {relaxed:22, normal:15, fast:10};
  const toMarks = parts => parts.map(x => pinyin.accent(x.s,x.t)).join('');
  const normalize = s => s.normalize('NFC').toLowerCase().replace(/[\s'’]/g,'').replace(/v|u:/g,'ü');

  function prepare(cards) {
    const words = [];
    for (const card of cards) {
      const hanzi = String(card.hanzi || '').trim();
      if (!/[\p{Unified_Ideograph}〇]/u.test(hanzi) || Array.from(hanzi).length > 10) continue;
      const variants = (card.variants || []).filter(v =>
        [v.original,v.spoken].every(ref => Array.isArray(ref) && ref.length && ref.length<=16 &&
          ref.every(x => /^[a-zü]+$/.test(x.s) && Number.isInteger(x.t) && x.t>=1 && x.t<=5)));
      if (!variants.length) continue;
      const marks = new Set(variants.flatMap(v => [toMarks(v.original),toMarks(v.spoken)]));
      words.push({hanzi,variants,marks,reading:toMarks(variants[0].original)});
    }
    return words;
  }

  function matches(word, input) {
    const s = normalize(input);
    if (!s || s.length>128) return false;
    if (word.marks.has(s)) return true;
    if (!/^(?:[a-zü]+[1-5])*[a-zü]*$/.test(s)) return false;
    const chunks = Array.from(s.matchAll(/([a-zü]+)([1-5]?)/g),m=>({s:m[1],t:Number(m[2]||5)}));
    return pinyin.evaluate(chunks,word.variants).exact;
  }

  function create(words, speed='normal', random=Math.random) {
    if(!words.length) throw Error('Choose a lesson with playable words.');
    const queue=words.slice();
    for(let i=queue.length-1;i>0;i--){
      const j=Math.floor(random()*(i+1));
      [queue[i],queue[j]]=[queue[j],queue[i]];
    }
    const active=[], misses=[];
    let hearts=3, score=0, combo=0, best=0, solved=0, lane=1, delay=0, id=0;
    const total=queue.length;
    const duration=() => (speeds[speed] || speeds.normal)*(1-.35*solved/total);
    function spawn(progress=0) {
      if(!queue.length || active.length>=3) return;
      while(active.some(d=>d.lane===lane)) lane=(lane+1)%3;
      const word=queue.shift();
      const extra=Math.max(0,word.variants[0].original.length-2)*1.6;
      active.push({id:++id,lane,word,progress,duration:duration()+extra});
      lane=(lane+1)%3;
      delay=duration()*.23;
    }
    spawn(.24);
    spawn();
    function done(){return hearts===0 || solved===total;}
    function replenish() {
      if(!done() && (!active.length || delay<=0)) spawn();
    }
    function tick(seconds) {
      if(done() || !(seconds>0))return [];
      delay-=seconds;
      const lost=[];
      for(const drop of active.slice()){
        drop.progress+=seconds/drop.duration;
        if(drop.progress<1)continue;
        active.splice(active.indexOf(drop),1);
        misses.push(drop.word);
        lost.push(drop);
        combo=0;
        hearts--;
        // An escaped word must still be answered before a win.
        queue.push(drop.word);
        if(!hearts)break;
      }
      replenish();
      return lost;
    }
    function answer(input) {
      if(done() || !input.trim())return null;
      // Homophones clear the most urgent matching card first.
      const drop=active.slice().sort((a,b)=>(1-a.progress)*a.duration-(1-b.progress)*b.duration)
        .find(d=>matches(d.word,input));
      if(!drop){combo=0;return null;}
      active.splice(active.indexOf(drop),1);
      solved++;
      combo++;
      best=Math.max(combo,best);
      const points=10+Math.min(combo-1,5)*2;
      score+=points;
      replenish();
      return {drop,points};
    }
    return {active,misses,total,tick,answer,get done(){return done();},get won(){return solved===total;},
      get hearts(){return hearts;},get solved(){return solved;},get score(){return score;},
      get combo(){return combo;},get best(){return best;}};
  }
  const api={prepare,matches,create};
  if (typeof module==='object') module.exports=api;
  else root.RainModel=api;
})(globalThis);
