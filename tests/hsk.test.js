'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const HSK = require('../public/hsk.js');
const {cards} = HSK.unpack(require('../public/hsk/words.json'));

test('HSK 2026 contains 440 complete lessons with stable progress keys', () => {
  assert.equal(new Set(cards.map(c=>c.uid)).size, 11000);
  const groups = new Map();
  for (const c of cards) {
    const label=c.book + '/' + c.lesson;
    groups.set(label,1+(groups.get(label)||0));
    assert.ok(c.pinyin && c.meaning && c.simplified && c.traditional);
  }
  assert.equal(groups.size,440);
  for (const count of groups.values()) assert.equal(count,25);
  assert.deepEqual(HSK.levels.map(level=>cards.filter(c=>c.book==='HSK '+level).length),
    [300,200,500,1000,1600,1800,5600]);
  for (const word of ['谁','熟']) {
    const found=cards.filter(c=>c.simplified===word);
    assert.equal(found.length,1);
    assert.equal(found[0].variants.length,2);
  }
});

test('switching script preserves identity and eligibility for all games', () => {
  const sample = cards.find(c=>c.hanzi==='爱');
  const first=sample.uid;
  global.document={querySelectorAll:()=>[]};
  try {
    for (const script of ['traditional','simplified']) {
      HSK.setScript(script);
      assert.equal(sample.hanzi,script==='traditional'?'愛':'爱');
      assert.equal(sample.uid,first);
      for(const name of ['hexa-lessons','rain-model','tone-model']) {
        const game=require('../public/'+name+'.js');
        assert.equal(game.prepare(cards).length,11000,name);
      }
    }
  } finally {
    HSK.setScript('simplified');
    delete global.document;
  }
});

test('every HSK audio reference resolves to its MP3 inside the expected pack', () => {
  const packs=Array.from({length:44},(_,i)=>fs.readFileSync(__dirname+'/../public/hsk/audio-'+i+'.bin'));
  let total=0;
  cards.forEach((c,i)=>{
    if(!c.audio)return;
    assert.ok(HSK.isRecording(c.audio));
    const [,pack,start,size]=c.audio.split(':').map(Number);
    assert.equal(pack,Math.floor(i/250));
    const bytes=packs[pack].subarray(start,start+size);
    assert.equal(bytes.length,size);
    assert.ok(bytes.toString('ascii',0,3)==='ID3'||(bytes[0]===255 && (bytes[1]&224)===224));
    total++;
  });
  assert.equal(total,6974);
  assert.equal(cards.length-total,HSK.summary.noaudio);
});
