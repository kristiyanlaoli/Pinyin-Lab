'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const lessons = require('../public/hexa-lessons.js');

function mockGlobals(t, entries) {
  t.after(() => lessons.stop());
  for (const [key, value] of Object.entries(entries)) {
    const previous = Object.getOwnPropertyDescriptor(globalThis, key);
    t.after(() => {
      if (previous) Object.defineProperty(globalThis, key, previous);
      else delete globalThis[key];
    });
    globalThis[key] = value;
  }
}

test('list and load use the app storage routes without reading or changing Home', async t => {
  const decks = [{key: 'public-a', name: 'Public', count: 1}, {key: 'a&b', name: 'Local', count: 2}];
  const cards = [{hanzi: '一'}, {hanzi: '二'}];
  mockGlobals(t, {WebDecks: {route: async path => {
    if (path === '/api/decks') return {decks};
    assert.equal(path, '/api/cards?deck=a%26b');
    return {cards};
  }}});
  assert.deepEqual(await lessons.list(), decks.map(({key, name}) => ({key, name})));
  assert.deepEqual(await lessons.load('a&b'), cards);
});

test('uses source tones, preserving the deck and its unmodified cards', () => {
  const card = {
    hanzi: ' 一下 ', pinyin: 'yíxià', audio: 'recording.mp3', meaning: ' a bit ',
    variants: [{original: [{s:'yi',t:1},{s:'xia',t:4}], spoken: [{s:'yi',t:2},{s:'xia',t:4}]}]
  };
  const [word] = lessons.prepare([card]);
  assert.equal(word.hanzi, '一下');
  assert.equal(word.meaning, 'a bit');
  assert.equal(word.audio, 'recording.mp3');
  assert.deepEqual(word.syllables, ['yī', 'xià']);
  assert.equal(word.pinyin, 'yī xià');
  assert.equal(card.pinyin, 'yíxià');
  assert.deepEqual(lessons.prepare([word]), [word]);
});

test('aligns erhua, separated syllables and numbered tones without guessing', () => {
  const words = lessons.prepare([
    {hanzi:'點兒',variants:[{original:[{s:'dianr',t:3}]}]},
    {hanzi:'你好',pinyin:'nǐ hǎo'}, {hanzi:'綠',pinyin:'lü4'},
    {hanzi:'學生',pinyin:'xuéshēng'}, {hanzi:'不'}
  ]);
  assert.deepEqual(words.map(w => w.syllables), [['diǎn','r'], ['nǐ','hǎo'], ['lǜ'], ['',''], ['']]);
  assert.equal(words[3].pinyin, 'xuéshēng');
});

test('accepts one to ten actual Hanzi, counting supplementary characters once', () => {
  const words = lessons.prepare([null, {}, ...['', ' ', 'test', '你，好', '你 好','𠀀', '日'.repeat(10), '日'.repeat(11)].map(hanzi => ({hanzi}))]);
  assert.deepEqual(words.map(w => w.hanzi), ['𠀀', '日'.repeat(10)]);
});

test('plays a deck recording and releases the object URL on stop', async t => {
  const sources = [];
  let paused = false;
  mockGlobals(t, {
    WebDecks: {isLocalAudio: () => true, audioBlob: async () => new Blob(['test'])},
    Audio: class {
      constructor(src) { sources.push(src); }
      async play() {}
      pause() { paused = true; }
      removeAttribute() {}
      load() {}
    }
  });
  await lessons.play({audio:'local-audio:example'});
  assert.match(sources[0], /^blob:/);
  lessons.stop();
  assert.equal(paused, true);
  await assert.rejects(fetch(sources[0]));
});

test('a late local recording cannot interrupt the next word or trigger a false error', async t => {
  let complete, spoken = [], failed = 0;
  mockGlobals(t, {
    WebDecks: {isLocalAudio: () => true, audioBlob: () => new Promise(resolve => {complete = resolve;})},
    SpeechSynthesisUtterance: class { constructor(text) { this.text = text; } },
    speechSynthesis: {getVoices: () => [], speak: utterance => spoken.push(utterance.text), cancel() {}}
  });
  const pending = lessons.play({hanzi:'好',audio:'local-audio:example'}, () => failed++);
  await lessons.play({hanzi:'學'}, () => failed++);
  complete(null);
  await pending;
  assert.equal(failed, 0);
  assert.deepEqual(spoken, ['學']);
});

test('reports unavailable audio when neither a recording nor speech is available', async () => {
  let failed = 0;
  await lessons.play({hanzi:'學'}, () => failed++);
  assert.equal(failed, 1);
});

test('a failed recording falls back to an available Mandarin voice and stops cleanly', async t => {
  let spoken, cancelled = false, failed = 0;
  const voice = {lang:'zh-CN'};
  mockGlobals(t, {
    Audio: class {
      async play() { throw Error('Offline'); }
      pause() {}
      removeAttribute() {}
      load() {}
    },
    SpeechSynthesisUtterance: class { constructor(text) { this.text = text; } },
    speechSynthesis: {
      getVoices: () => [{lang:'en-US'}, voice],
      speak: utterance => { spoken = utterance; },
      cancel: () => { cancelled = true; }
    }
  });
  await lessons.play({hanzi:'怎麼辦', audio:'example.mp3'}, () => failed++);
  assert.equal(spoken.text, '怎麼辦');
  assert.equal(spoken.voice, voice);
  assert.equal(spoken.lang, voice.lang);
  lessons.stop();
  assert.equal(cancelled, true);
  assert.equal(failed, 0);
});
