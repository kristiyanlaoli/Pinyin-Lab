'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const Dragon = require('../public/dragon.js');
const Modes = require('../public/modes.js');
const day = offset => new Date(2026, 0, 12 + offset, 12).getTime();
const data = (logs = [], states = new Map()) => ({logs, states});

test('XP counts one daily and one practice success per word and day', () => {
  const log = (mode, offset = 0, exact = true) => ({uid:'a', mode, at:day(offset), exact});
  const records = data([log('daily'),log('daily'),log('free'),log('mistake'),
    log('daily',1,false),log('mistake',1),log('mastered',1)]);
  assert.equal(Dragon.status('xp',4500,records).xp, 8);
  assert.equal(Dragon.status('xp',4500,records).total, 50000);
  assert.equal(Dragon.status('xp',4061,records).nextXP, 90);
});

test('awards XP per completed lesson once a day and keeps decks separate', () => {
  assert.equal(Dragon.game('first',1,2,45,day(0)),15);
  assert.equal(Dragon.game('first','1','2',45,day(0)),0);
  assert.equal(Dragon.game('first',1,2,45,day(1)),15);
  assert.equal(Dragon.status('first',50,data()).stage,1);
  Dragon.seen('first');
  assert.equal(Dragon.status('first',50,data()).evolved,false);
  assert.equal(Dragon.status('second',50,data()).xp,0);
});

test('final stages require mastery and remain earned if reviews become due', () => {
  const states = new Map();
  const progress = () => Dragon.status('growth',10,data([],states),day(0));
  for(let i=0;i<50;i++) Dragon.game('growth',1,i,60,day(0));
  assert.equal(progress().stage,3);
  for(let i=1;i<=8;i++){
    states.set(i,{state:'review',due:day(2)});
    if(i===3)assert.equal(progress().stage,4);
    if(i===5)assert.equal(progress().stage,5);
  }
  assert.equal(progress().stage,6);
  assert.equal(Dragon.status('growth',10,data([],states),day(9)).stage,6);
});

test('daily streak counts one completion across decks and resets after a gap', () => {
  Dragon.completed('a',day(0));
  Dragon.completed('b',day(0));
  assert.equal(Dragon.streak(day(0)),1);
  Dragon.completed('a',day(1));
  assert.equal(Dragon.streak(day(2)),2);
  assert.equal(Dragon.streak(day(3)),0);
  Dragon.completed('b',day(3));
  assert.equal(Dragon.streak(day(3)),1);
});

test('mistakes need two consecutive successes regardless of log storage order', () => {
  const logs = [false,true,false,true,true].map((exact, at)=>({uid:'word', at, exact}));
  const count = n => Modes.mistakes([{uid:'word'}],Modes.history(logs.slice(0,n).reverse())).length;
  assert.deepEqual([1,2,3,4,5].map(count),[1,1,1,1,0]);
});
