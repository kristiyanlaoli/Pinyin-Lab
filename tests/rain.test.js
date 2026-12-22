'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const Rain = require('../public/rain-model.js');
const Dragon = require('../public/dragon.js');
const decks = require('../public/default.json').decks;
const sample = decks[0].cards;
const teacher = Rain.prepare(sample.filter(c=>c.hanzi==='老師'))[0];
const spell = word => word.variants[0].original.map(x=>x.s+x.t).join('');

test('numbered pinyin, tone marks, neutral tones, ü and alternatives',()=>{
  const ni = Rain.prepare(sample.filter(c=>c.hanzi==='你好/妳好'))[0];
  for(const answer of ['lao3shi1','LAO3 shi1','lǎoshī']) assert.ok(Rain.matches(teacher,answer));
  for(const answer of ['','laoshi','lao2shi1','lao3shi','lao3shi11']) assert.ok(!Rain.matches(teacher,answer));
  assert.ok(Rain.matches(ni,'ni3hao3'));
  assert.ok(Rain.matches(ni,'ni2hao3'));
  const original=[{s:'nü',t:3},{s:'er',t:5}];
  const word=Rain.prepare([{hanzi:'女兒',variants:[{original,spoken:original}]}])[0];
  for(const a of ['nü3er','nv3er5','nu:3 er5'])assert.ok(Rain.matches(word,a));
});

test('every playable card can be entered and every supplied lesson can finish',()=>{
  for(const deck of decks){
    const groups=new Map();
    for(const c of deck.cards){
      const key=c.book+'-'+c.lesson;
      if(!groups.has(key))groups.set(key,[]);
      groups.get(key).push(c);
    }
    for(const cards of groups.values()){
      const words=Rain.prepare(cards);
      assert.ok(words.length);
      const game=Rain.create(words,'fast');
      for(const w of words){
        assert.ok(Rain.matches(w,spell(w)));
        assert.ok(game.answer(spell(game.active[0].word)));
      }
      assert.ok(game.won && game.done);
      assert.equal(game.active.length,0);
      assert.equal(game.solved,words.length);
      assert.equal(game.hearts,3);
    }
  }
});
test('lost words reappear, wrong answers reset combos and identical readings clear one card',()=>{
  const g=Rain.create([teacher,teacher,teacher],'normal');
  assert.equal(g.answer('lao3shi1').points,10);
  assert.equal(g.answer('lao3shi1').points,12);
  assert.equal(g.combo,2);
  assert.equal(g.answer('lao2shi1'),null);
  assert.equal(g.combo,0);
  assert.equal(g.hearts,3);
  assert.equal(g.tick(16).length,1);
  assert.equal(g.active.length,1);
  assert.equal(g.hearts,2);
  assert.equal(g.won,false);
  g.answer('lao3shi1');
  assert.ok(g.won);
  assert.equal(g.best,2);
});
test('three misses end the round, lane assignments stay unique, pause is safe',()=>{
  for(const speed of ['relaxed','normal','fast']){
    const g=Rain.create(Array(9).fill(teacher),speed);
    for(let t=0;t<900&&!g.done;t++){
      g.tick(.1);
      assert.equal(new Set(g.active.map(d=>d.lane)).size,g.active.length);
    }
    assert.ok(g.done&&!g.won);
    assert.equal(g.misses.length,3);
    assert.deepEqual(g.tick(50),[]);
    assert.equal(g.answer('lao3shi1'),null);
    assert.equal(g.hearts,0);
  }
});
test('reward is once per game, lesson and day, independent of speed',()=>{
  const key='rain-reward',now=Date.now();
  assert.equal(Dragon.game(key,'1','01',13,now),5);
  assert.equal(Dragon.game(key,'1','01',13,now,'rain'),5);
  assert.equal(Dragon.game(key,'1','01',13,now,'rain'),0);
  assert.equal(Dragon.game(key,'1','01',13,now),0);
});
