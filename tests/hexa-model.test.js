'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { create } = require('../public/hexa-model.js');

const word = (hanzi, ...syllables) => ({ hanzi, syllables });
const fixed = () => 0.999;
const find = (game, char, reading) => game.slots.findIndex(t =>
  t?.char === char && (!reading || t.pinyin === reading));

function seed(value) {
  return () => {
    value = (Math.imul(1664525, value) + 1013904223) >>> 0;
    return value / 4294967296;
  };
}

test('nonadjacent tiles work in order and only consumed positions refill', () => {
  const words = ['一下', '人', '手', '心', '木', '山', '下午', '太陽', '世界'].map(h => word(h));
  const game = create(words, fixed);
  const before = game.slots.slice();
  const a = find(game, '一');
  const b = find(game, '下'); // From 下午 in the deterministic deal.
  assert.equal(a, 9);
  assert.equal(b, 2);
  assert.equal(game.pick(a).type, 'selected');
  assert.deepEqual(game.selected, [a]);
  const result = game.pick(b);
  assert.equal(result.type, 'match');
  assert.equal(result.word, words[0]);
  assert.deepEqual(game.selected, []);
  assert.deepEqual(game.remaining, words.slice(1));
  assert.ok(game.slots.every(Boolean));
  game.slots.forEach((tile, i) => {
    if (i === a || i === b) assert.notEqual(tile, before[i]);
    else assert.equal(tile, before[i]);
  });
});

test('wrong order counts one mistake and a retry, undo, and clear are free', () => {
  const game = create([word('溫柔')]);
  const before = game.slots.slice();
  const [a, b] = game.hint();
  assert.equal(game.pick(b).type, 'selected');
  assert.equal(game.mistakes, 0);
  assert.equal(game.pick(a).type, 'miss');
  assert.equal(game.mistakes, 1);
  assert.deepEqual(game.slots, before);
  assert.deepEqual(game.selected, []);
  game.pick(a);
  game.pick(a);
  assert.deepEqual(game.selected, []);
  game.pick(a);
  assert.equal(game.confirm().type, 'ignore');
  game.clear();
  assert.deepEqual(game.selected, []);
  game.pick(a);
  assert.equal(game.pick(b).type, 'match');
  assert.equal(game.mistakes, 1);
  assert.deepEqual(game.hint(), []);
  assert.deepEqual(game.slots, Array(10).fill(null));
  for (const i of [a, -1, 10, '0', null, NaN]) assert.equal(game.pick(i).type, 'ignore');
});

test('shorter targets can be confirmed or extended without a timeout', () => {
  const short = word('怎麼');
  const long = word('怎麼辦');
  for (const first of [short, long]) {
    const other = first === short ? long : short;
    const game = create([short, long], fixed);
    const a = find(game, '怎');
    game.pick(a);
    assert.equal(game.hint()[0], a);
    const choice = game.pick(find(game, '麼'));
    assert.deepEqual(choice, { type: 'choice', word: short });
    const result = first === short ? game.confirm() : game.pick(find(game, '辦'));
    assert.equal(result.word, first);
    assert.deepEqual(game.remaining, [other]);
    for (const i of game.hint()) game.pick(i);
    assert.equal(game.remaining.length, 0);
    assert.equal(game.mistakes, 0);
  }
});

test('a longer word with a hidden character never blocks a visible answer', () => {
  const game = create([word('人'), word('人一二三四五六七八九')], fixed);
  assert.equal(game.pick(find(game, '人')).type, 'match');
  assert.equal(game.hint().length, 10);
});

test('homographs prefer the matching reading and preserve displaced readings', () => {
  const heavy = word('重', 'zhòng');
  const again = word('重', 'chóng');
  const game = create([again, heavy], fixed);
  assert.equal(game.pick(find(game, '重', 'zhòng')).word, heavy);
  assert.equal(game.pick(find(game, '重')).word, again);

  const luggage = word('行李', 'xíng', 'lǐ');
  const bank = word('銀行', 'yín', 'háng');
  const second = create([luggage, bank]);
  second.pick(find(second, '行', 'háng'));
  assert.equal(second.pick(find(second, '李')).word, luggage);
  assert.deepEqual(second.hint().map(i => second.slots[i].pinyin), ['yín', 'háng']);
});

test('same IDs, repeated words, repeated glyphs and supplementary Hanzi', () => {
  const item = Object.freeze({ id: 'same', hanzi: '𠮷𠮷' });
  const words = Object.freeze([item, item, { ...item }]);
  const game = create(words);
  for (let n = 3; n > 0; n--) {
    assert.equal(game.remaining.length, n);
    assert.equal(game.slots.filter(Boolean).length, n * 2);
    const [a, b] = game.hint();
    assert.notEqual(a, b);
    assert.equal(game.pick(a).type, 'selected');
    assert.equal(game.pick(b).type, 'match');
  }
  assert.equal(game.remaining.length, 0);
  assert.throws(() => create([word('')]), RangeError);
  assert.throws(() => create([word('一'.repeat(11))]), RangeError);
  assert.deepEqual(create([]).hint(), []);
});

test('paid hints follow the current selection and never overdraw the star balance', () => {
  const game = create([word('水'), word('人'), word('小學生')], fixed);
  assert.equal(game.stars, 0);
  assert.equal(game.hintsUsed, 0);
  assert.deepEqual(game.useHint(), []);
  assert.equal(game.hintsUsed, 0);
  game.pick(find(game, '水'));
  game.pick(find(game, '人'));
  assert.equal(game.stars, 2);
  const first = find(game, '小');
  game.pick(first);
  const path = game.hint();
  assert.equal(path[0], first);
  assert.equal(path.length, 3);
  assert.equal(game.stars, 2);
  assert.deepEqual(game.useHint(), path);
  assert.equal(game.stars, 1);
  assert.deepEqual(game.useHint(), path);
  assert.equal(game.stars, 0);
  assert.deepEqual(game.useHint(), []);
  assert.deepEqual(game.hint(), path);
  assert.deepEqual(game.selected, [first]);
  assert.equal(game.hintsUsed, 2);
  assert.equal(game.complete, false);
  for (const i of path.slice(1)) game.pick(i);
  assert.equal(game.complete, true);
  assert.deepEqual(game.useHint(), []);
  assert.equal(game.stars, 1);
  assert.equal(game.hintsUsed, 2);
});

test('the final tiles disappear even when every available star is spent on hints', () => {
  const words = ['天', '樹木', '大學生', '人'].map(s => word(s));
  const game = create(words, fixed);
  for (const [turn, count] of [7, 6, 4, 1].entries()) {
    assert.equal(game.complete, false);
    assert.equal(game.slots.filter(Boolean).length, count);
    const path = turn ? game.useHint() : game.hint();
    assert.equal(game.stars, 0);
    assert.equal(game.hintsUsed, turn);
    for (const i of path) game.pick(i);
    assert.equal(game.stars, 1);
  }
  assert.equal(game.complete, true);
  assert.deepEqual(game.slots, Array(10).fill(null));
  assert.deepEqual(game.remaining, []);
  assert.equal(game.hintsUsed, 3);
  assert.equal(create([]).complete, true);
});

test('many seeded lessons always finish with no lost or extra characters', () => {
  const alphabet = '人大小學生天地好走木水金火鳥魚';
  for (let trial = 0; trial < 40; trial++) {
    const random = seed(trial);
    const words = Array.from({ length: 24 }, () => {
      const length = 1 + Math.floor(random() * 10);
      return word(Array.from({ length }, () => alphabet[Math.floor(random() * alphabet.length)]).join(''));
    });
    const game = create(words, random);
    for (let n = words.length; n; n--) {
      assert.equal(game.complete, false);
      assert.equal(game.stars, words.length - n);
      assert.equal(game.remaining.length, n);
      const reserve = game.remaining.flatMap(w => Array.from(w.hanzi));
      const visible = game.slots.filter(Boolean);
      assert.equal(visible.length, Math.min(10, reserve.length));
      for (const { char } of visible) {
        const i = reserve.indexOf(char);
        assert.ok(i >= 0);
        reserve.splice(i, 1);
      }
      const path = game.hint();
      assert.ok(path.length > 0 && new Set(path).size === path.length);
      const expected = path.map(i => game.slots[i].char).join('');
      let result;
      for (const i of path) result = game.pick(i);
      if (result.type === 'choice') result = game.confirm();
      assert.equal(result.type, 'match');
      assert.equal(result.word.hanzi, expected);
    }
    assert.equal(game.mistakes, 0);
    assert.equal(game.complete, true);
    assert.equal(game.stars, words.length);
    assert.equal(game.hintsUsed, 0);
    assert.deepEqual(game.remaining, []);
    assert.equal(game.slots.filter(Boolean).length, 0);
  }
});
