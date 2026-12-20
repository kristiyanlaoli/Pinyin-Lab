'use strict';

(function (root) {
  const SIZE = 10;

  // Reserve matching readings first. A repeated character is interchangeable
  // when the player picks by Hanzi alone, even if its reading changes in context.
  function locate(needed, available, picked = []) {
    const path = needed.map((_, i) => picked[i] ?? -1);
    for (const strict of [true, false]) {
      needed.forEach((tile, i) => {
        if (path[i] >= 0) return;
        path[i] = available.findIndex((other, j) =>
          other && other.char === tile.char &&
          (!strict || other.pinyin === tile.pinyin) && !path.includes(j));
      });
    }
    return path;
  }

  function create(words, rng = Math.random) {
    function shuffle(items) {
      for (let i = items.length - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1));
        [items[i], items[j]] = [items[j], items[i]];
      }
      return items;
    }

    const remaining = words.slice();
    const targets = shuffle(words.map(word => {
      const tiles = Array.from(word.hanzi, (char, i) => ({
        char, pinyin: word.syllables?.[i] || ''
      }));
      if (!tiles.length || tiles.length > SIZE) {
        throw new RangeError('Each word must contain 1 to 10 characters.');
      }
      return { word, tiles };
    }));
    const slots = Array(SIZE).fill(null);
    const positions = slots.map((_, i) => i);
    const selected = [];
    const total = remaining.length;
    let mistakes = 0;
    let hintsUsed = 0;

    function refill() {
      if (!targets.length) return;
      const empty = shuffle(positions.filter(i => !slots[i]));

      // Guarantee one whole word. If a cross-word match broke up all the
      // remaining words, use holes first, then replace as few tiles as possible.
      let plan;
      for (const { tiles } of targets) {
        const path = locate(tiles, slots);
        const missing = tiles.filter((_, i) => path[i] < 0);
        if (!plan || missing.length < plan.missing.length) plan = { path, missing };
        if (!missing.length || empty.length === SIZE) break;
      }
      const spare = positions.filter(i => slots[i] && !plan.path.includes(i));
      for (const tile of plan.missing) {
        slots[empty.pop() ?? spare.pop()] = { ...tile };
      }

      // Recompute the reserve by subtracting the visible occurrences. A
      // selected character can have come from any word, including a duplicate.
      const pool = targets.flatMap(t => t.tiles);
      const occupied = positions.filter(i => slots[i]);
      const used = locate(occupied.map(i => slots[i]), pool);
      occupied.forEach((i, n) => {
        const tile = pool[used[n]];
        if (slots[i].pinyin !== tile.pinyin) slots[i] = { ...tile };
      });
      const reserve = pool.filter((_, i) => !used.includes(i));
      // Deal from shuffled words, mixing in a few tiles from later words.
      while (empty.length && reserve.length) {
        const j = empty.length <= 2 ? Math.floor(rng() * reserve.length) : 0;
        slots[empty.pop()] = { ...reserve.splice(j, 1)[0] };
      }
    }

    function options(picked) {
      const choices = [];
      for (const target of targets) {
        const { tiles } = target;
        if (picked.some((slot, i) => slots[slot].char !== tiles[i]?.char)) continue;
        const path = locate(tiles, slots, picked);
        if (path.includes(-1)) continue;
        const mismatches = path.filter((slot, i) => slots[slot].pinyin !== tiles[i].pinyin).length;
        choices.push({ target, path, mismatches });
      }
      return choices.sort((a, b) => a.mismatches - b.mismatches);
    }

    function hint() {
      const choice = options(selected)[0] || (selected.length && options([])[0]);
      return choice?.path || [];
    }

    function balance() {
      return total - remaining.length - hintsUsed;
    }

    function useHint() {
      if (balance() < 1) return [];
      const path = hint();
      if (path.length) hintsUsed++;
      return path;
    }

    function clear() {
      selected.length = 0;
    }

    function solve({ target }) {
      for (const i of selected) slots[i] = null;
      clear();
      targets.splice(targets.indexOf(target), 1);
      remaining.splice(remaining.indexOf(target.word), 1);
      refill();
      return { type: 'match', word: target.word };
    }

    function confirm() {
      const exact = options(selected).find(c => c.path.length === selected.length);
      return exact ? solve(exact) : { type: 'ignore' };
    }

    function pick(index) {
      if (!Number.isInteger(index) || !slots[index]) return { type: 'ignore' };
      const previous = selected.indexOf(index);
      if (previous < 0) selected.push(index);
      else selected.splice(previous, 1);

      const choices = options(selected);
      const exact = choices.find(c => c.path.length === selected.length);
      if (exact) {
        // A shorter word can also start another playable word. Never force
        // a time limit or commit an answer while the player is undoing a pick.
        if (previous >= 0 || choices.some(c => c.path.length > selected.length)) {
          return { type: 'choice', word: exact.target.word };
        }
        return solve(exact);
      }
      if (previous < 0 && !choices.length && selected.length >= 2) {
        clear();
        mistakes++;
        return { type: 'miss' };
      }
      return { type: 'selected' };
    }

    refill();
    return {
      slots, remaining, selected, get mistakes() { return mistakes; },
      get complete() { return remaining.length === 0 && slots.every(tile => !tile); },
      get stars() { return balance(); },
      get hintsUsed() { return hintsUsed; },
      pick, confirm, clear, hint, useHint
    };
  }

  root.HexaModel = { create };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.HexaModel;
})(globalThis);
