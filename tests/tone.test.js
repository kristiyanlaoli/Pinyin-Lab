'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const Tone = require('../public/tone-model.js');
const Dragon = require('../public/dragon.js');
const Audio = require('../public/hexa-lessons.js');
const decks = require('../public/default.json').decks;
const lesson = Tone.prepare(decks[0].cards.slice(0,12));

test('all included words have exactly four distinct options and one spoken key',()=>{
  for(const deck of decks){
    const cards=Tone.prepare(deck.cards);
    assert.ok(cards.length>3900);
    for(const card of cards){
      const answers=Tone.choices(card);
      assert.equal(answers.length,4);
      assert.equal(new Set(answers).size,4);
      assert.ok(answers.every(s=>s.length===card.tones.length && /^[1-5]+$/.test(s)));
      assert.ok(answers.includes(card.tones));
      if(card.dictionary!==card.tones)assert.ok(!answers.includes(card.dictionary));
    }
  }
});
test('sandhi, neutral tones, ambiguous variants and empty cards',()=>{
  const pair=Tone.prepare(decks[0].cards.filter(c=>c.hanzi==='小姐'))[0];
  assert.equal(pair.tones,'23');
  assert.equal(pair.dictionary,'33');
  assert.equal(pair.reading,'xiáo jiě');
  assert.equal(pair.plain,'xiao jie');
  const variant=t=>({spoken:[{s:'ma',t}],original:[{s:'ma',t}]});
  assert.equal(Tone.prepare([{hanzi:'嗎',variants:[variant(5)]}])[0].tones,'5');
  assert.deepEqual(Tone.prepare([null,{}, {hanzi:'和',variants:[variant(2),variant(4)]}]),[]);
  assert.throws(()=>Tone.create([]));
});
test('a wrong choice can only be scored once and stays in the next round',()=>{
  const g=Tone.create(lesson);
  const first=g.current;
  assert.equal(g.answer('bad input'),false);
  g.next();
  assert.equal(g.current,first);
  assert.equal(g.answer(g.options.find(v=>v!==first.tones)),true);
  assert.equal(g.answer(first.tones),false);
  g.next();
  while(g.current){assert.ok(g.answer(g.current.tones));g.next();}
  assert.equal(g.done,false);
  assert.equal(g.hits,lesson.length-1);
  assert.deepEqual(g.misses,[first]);
  g.retry();
  assert.equal(g.pass,2);
  assert.equal(g.count,1);
  assert.equal(g.current,first);
  g.answer(g.current.tones);
  g.next();
  assert.equal(g.hits,g.total);
  assert.equal(g.done,true);
  g.retry();
  assert.equal(g.current,undefined);
});
test('one award per game, day and lesson',()=>{
  const now=Date.now();
  for(const mode of ['hexa','rain','tone']){
    assert.equal(Dragon.game('test-tone',1,2,13,now,mode),5);
    assert.equal(Dragon.game('test-tone','1','2',13,now,mode),0);
  }
});
test('recording hooks notify the game and ignore late events after stop',async t=>{
  const before=globalThis.Audio;
  t.after(()=>{Audio.stop();if(before)globalThis.Audio=before;else delete globalThis.Audio;});
  let ended, events=[];
  globalThis.Audio=class {
    async play(){this.onplaying();ended=this.onended;}
    pause(){} removeAttribute(){} load(){}
  };
  const play=()=>Audio.play({audio:'recording.mp3'},()=>events.push('error'),
    {start:title=>events.push(title),end:()=>events.push('end')});
  await play();
  Audio.stop();
  ended();
  await play();
  ended();
  assert.deepEqual(events,['Recording','Recording','end']);
});
