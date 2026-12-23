'use strict';
(function (root) {
  const $ = id => document.getElementById(id);
  const { list, load, prepare, play, stop } = HexaLessons;
  const key = name => typeof Identity === 'undefined' ? name : Identity.key(name);
  function get(name, fallback) {
    try { return JSON.parse(localStorage.getItem(key(name))) ?? fallback; }
    catch { return fallback; }
  }
  function save(name, value) {
    try { localStorage.setItem(key(name), JSON.stringify(value)); } catch {}
  }

  const prefs = { english: true, pinyin: true, sound: true, ...get('hexa-view', {}) };
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const faces = ['rose','lilac','peach','lilac','mint','sky','peach','mint','sky','rose'];
  const icons = {
    back: '<path d="M19 12H5m7-7-7 7 7 7"/>',
    book: '<path d="M12 6q-5-3-10-1v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14"/>',
    eye: '<path d="M1.5 12S5 4.5 12 4.5 22.5 12 22.5 12 19 19.5 12 19.5 1.5 12 1.5 12Z"/><circle cx="12" cy="12" r="3.2"/>',
    blind: '<path d="m3 3 18 18M9 5q8-2 13 7l-3 4m-3 3q-8 3-14-7 1-3 4-5m3 3a3.3 3.3 0 0 0 5 5"/>',
    volume: '<path d="M3 9h4l5-4v14l-5-4H3z"/>',
    sound: '<path d="M16 8q4 4 0 8m3-11q6 7 0 14"/>',
    mute: '<path d="m16 9 6 6m0-6-6 6"/>',
    pause: '<path stroke-width="3.5" d="M8.5 5.5v13m7-13v13"/>',
    resume: '<path fill="currentColor" d="M7 5v14l12-7z"/>',
    hint: '<path d="M9 17c0-3-4-3-4-8a7 7 0 1 1 14 0c0 5-4 5-4 8H9zm1 4h4m-2-4v-5m-2-2 2 2 2-2"/>',
    close: '<path d="m6 6 12 12M18 6 6 18"/>',
    logo: '<g stroke-width="1.2"><path d="m12 1 4.6 2.7v5.4L12 11.8 7.4 9.1V3.7Z" fill="#f9aa76" stroke="#cc7847"/><path d="m6.2 11 4.6 2.7v5.4l-4.6 2.7-4.6-2.7v-5.4Z" fill="#86d8ba" stroke="#58ab8c"/><path d="m17.8 11 4.6 2.7v5.4l-4.6 2.7-4.6-2.7v-5.4Z" fill="#c4aff5" stroke="#9983cf"/></g>',
    star: '<path d="M10.35 2.45Q12-.55 13.65 2.45L16 7.12 21.25 8Q24.5 8.6 22.18 11L18.47 14.8 19.25 20Q19.72 23.35 16.75 21.92L12 19.58 7.25 21.92Q4.28 23.35 4.75 20L5.53 14.8 1.82 11Q-.5 8.6 2.75 8L8 7.12Z" fill="url(#hxGold)" stroke="#eba42c" stroke-width=".52"/><path d="M2.8 9.6 8.4 8.45Q9 8.4 9.4 7.5L11.6 3.2" stroke="#fff6b3" stroke-width="1.05"/>',
    spark: '<path stroke="none" fill="currentColor" d="M10 2Q11 11 19 13Q11 14 10 23Q8 14 1 13Q8 11 10 2M19 0Q19.7 4.8 24 5Q19.7 5.3 19 10Q18.2 5.3 14 5Q18.2 4.8 19 0"/>'
  };

  function icon(el, name) {
    const audio = name === 'sound' || name === 'mute';
    el.setAttribute('aria-hidden', 'true');
    el.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">' +
      (audio ? icons.volume : '') + icons[name] + '</svg>';
  }

  function artwork() {
    // Shared, lightly bevelled tile and star artwork. The text stays selectable
    // by assistive technology and remains sharp at every device scale.
    document.body.insertAdjacentHTML('beforeend',
      '<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>' +
      '<linearGradient id="hxGold" x1="0" x2=".25" y1="0" y2="1"><stop stop-color="#fff18b"/><stop offset=".44" stop-color="#ffd13a"/><stop offset="1" stop-color="#f4a221"/></linearGradient>' +
      '<linearGradient id="hxLight" x1=".4" x2=".6" y1="0" y2="1"><stop stop-color="#fff" stop-opacity=".44"/><stop offset=".36" stop-color="#fff" stop-opacity=".1"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>' +
      '<path id="hxHex" d="M45.5 2.7Q50 0 54.5 2.7L94.5 25.8Q99 28.4 99 33.6V80Q99 85.2 94.5 87.8L54.5 110.9Q50 113.6 45.5 110.9L5.5 87.8Q1 85.2 1 80V33.6Q1 28.4 5.5 25.8Z"/></defs></svg>');
    document.querySelectorAll('.hx [data-icon]').forEach(i => icon(i, i.dataset.icon));
    const sample = document.querySelector('.hx-sample');
    ['學','中','文'].forEach((char, i) => sample.append(tileFace('span', { char }, ['peach','mint','lilac'][i])));
  }

  function tileFace(tag, tile, color) {
    const el = document.createElement(tag);
    el.className = 'hx-tile hx-' + color;
    el.innerHTML = '<svg class="hx-gem" aria-hidden="true" viewBox="0 0 100 121" preserveAspectRatio="none">' +
      '<use href="#hxHex" class="hx-depth" y="7.3"/><use href="#hxHex" class="hx-enamel"/>' +
      '<use href="#hxHex" fill="url(#hxLight)" stroke="white" stroke-opacity=".42" stroke-width="1"/>' +
      '<path d="m12 26 31-18" stroke="white" stroke-opacity=".58" stroke-width="1.7" stroke-linecap="round"/></svg>' +
      '<span class="hx-type"><span class="hx-reading"></span><span class="hx-character" lang="zh-Hant"></span></span>';
    el.querySelector('.hx-character').textContent = tile.char;
    el.querySelector('.hx-reading').textContent = tile.pinyin || '';
    return el;
  }

  let fetchID = 0, cards = [], words = [], scope, round;
  let locked = false, resultTimer, noticeTimer, hintTimer;
  const field = (card, name) => String(card[name] ?? '').trim() || 'Other';
  const cleanNumber = s => /^\d+$/.test(s) ? String(Number(s)) : s;
  const distinct = (rows, name) => [...new Set(rows.map(c => field(c, name)))].sort((a,b) => a.localeCompare(b, 'en', { numeric: true }));

  function choices(id, items, preferred) {
    const el = $(id);
    el.replaceChildren(...items.map(v => new Option(v.name, v.key)));
    if (items.some(v => v.key === preferred)) el.value = preferred;
    el.disabled = items.length === 0;
  }

  function fieldChoices(id, values, preferred) {
    choices(id, values.map(v => ({ key: v, name: cleanNumber(v) })), preferred);
  }

  const gameModes = {Rain: root.HanziRain, Tone: root.ToneHunter};
  let selectedGame = location.hash === '#hanzi-rain' ? 'Rain' : location.hash === '#tone-hunter' ? 'Tone' : 'Hexa';
  let lessonCards = [];
  function chooseGame(name) {
    selectedGame = name;
    for (const id of ['Hexa','Rain','Tone']) {
      $('pick'+id).setAttribute('aria-pressed',String(name===id));
      $(id.toLowerCase()+'Cover').hidden = name!==id;
    }
    $('rainSpeedField').hidden = name!=='Rain';
    setReady();
  }
  function setReady() {
    if (gameModes[selectedGame]) {
      gameModes[selectedGame].setup(lessonCards,scope);
      return;
    }
    const resume = round && !round.done && round.scope === scope;
    $('hexaStart').disabled = !words.length;
    $('hexaStart').textContent = resume ? 'Resume game' : 'Start game';
    $('hxReset').hidden = !resume;
    $('hxSetupNote').textContent = resume ?
      (round.total - round.model.remaining.length) + ' of ' + round.total + ' words found · ' + starsLabel(round.model.stars) :
      words.length ? words.length + (words.length === 1 ? ' word' : ' words') + ' · Earn 1 star per word. Hints cost 1 star.' :
      'No playable words. Choose a lesson with entries of 1–10 Hanzi.';
  }

  function selectLesson() {
    const deck = $('hxDeck').value, book = $('hxBook').value, lesson = $('hxLesson').value;
    lessonCards = cards.filter(c => field(c, 'book') === book && field(c, 'lesson') === lesson);
    words = prepare(lessonCards);
    scope = JSON.stringify([deck, book, lesson]);
    save('hexa-lesson', { deck, book, lesson });
    setReady();
  }

  function selectBook(lesson) {
    const filtered = cards.filter(c => field(c, 'book') === $('hxBook').value);
    fieldChoices('hxLesson', distinct(filtered, 'lesson'), lesson);
    selectLesson();
  }

  function pending() {
    cards = [];
    words = [];
    lessonCards = [];
    for (const id of ['hxBook','hxLesson']) choices(id, []);
    $('hexaStart').disabled = true;
    $('hxReset').hidden = true;
    $('hxSetupNote').textContent = 'Loading vocabulary…';
  }

  async function selectDeck(pref = {}) {
    const id = ++fetchID;
    pending();
    try {
      const data = await load($('hxDeck').value);
      if (id !== fetchID) return;
      cards = data;
      $('hxBookLabel').textContent=$('hxDeck').value===HSK.key?'Level':'Book';
      fieldChoices('hxBook', distinct(cards, 'book'), pref.book);
      selectBook(pref.lesson);
    } catch {
      if (id === fetchID) $('hxSetupNote').textContent = 'Could not load this deck. Reopen Games to try again.';
    }
  }

  async function enter(preferred = get('hexa-lesson', {})) {
    const id = ++fetchID;
    pending();
    choices('hxDeck', []);
    try {
      const decks = await list();
      if (id !== fetchID) return;
      choices('hxDeck', decks, preferred.deck);
      if (!decks.length) {
        $('hxSetupNote').textContent = 'Import a deck in My decks to play.';
        return;
      }
      await selectDeck(decks.some(d => d.key === preferred.deck) ? preferred : {});
    } catch {
      if (id === fetchID) $('hxSetupNote').textContent = 'Could not open your decks. Reopen Games to try again.';
    }
  }

  // Two equal strips make a loop. A paused strip remains scrollable by hand.
  let paused = reduced.matches, moving = 0, position = 0, previous = 0;
  let period = 0, touching = false, idleUntil = 0;
  const tickerEntries = new Map();

  function tick(now) {
    const box = $('hxRoll');
    if (now >= idleUntil && !touching && !paused && period) {
      position += Math.min(60, now - previous) * .037;
      if (position >= period) position %= period;
      box.scrollLeft = position;
    } else {
      position = box.scrollLeft;
    }
    previous = now;
    moving = requestAnimationFrame(tick);
  }

  function sizeTicker() {
    const track = $('hexaTicker');
    const first = track.firstElementChild;
    if (!first || !$('hxGame').open) return;
    const width = first.getBoundingClientRect().width;
    const loop = width > $('hxRoll').clientWidth + 1;
    period = loop ? width : 0;
    track.lastElementChild.hidden = !loop || paused;
    track.classList.toggle('hx-still', !loop);
    $('hxPause').hidden = !loop;
    if (!period) position = 0;
    else position %= period;
    $('hxRoll').scrollLeft = position;
    $('hxPause').setAttribute('aria-label', paused ? 'Scroll vocabulary' : 'Pause vocabulary');
    icon($('hxPause').firstElementChild, paused ? 'resume' : 'pause');
    cancelAnimationFrame(moving);
    if (!paused && loop && !round.done) moving = requestAnimationFrame(tick);
  }

  function renderTicker() {
    const el = $('hexaTicker');
    el.replaceChildren();
    tickerEntries.clear();
    const line = document.createElement('div');
    const remaining = round.model.remaining;
    // Show one playable word first, followed by the other lesson words.
    const lead = round.model.hint().map(i => round.model.slots[i].char).join('');
    const first = remaining.find(w => w.hanzi === lead);
    const order = first ? [first, ...remaining.filter(w => w !== first)] : remaining;
    for (const word of order) {
      const entry = document.createElement('span');
      entry.className = 'hx-entry';
      entry.innerHTML = '<span class="hx-vocab"><span lang="zh-Hant"></span><span class="hx-reading"></span></span><span class="hx-meaning"></span><i></i>';
      const vocab = entry.firstElementChild;
      vocab.firstElementChild.textContent = word.hanzi;
      vocab.lastElementChild.textContent = word.pinyin;
      if (word.meaning) {
        const gloss = entry.children[1];
        gloss.textContent = '(' + word.meaning + ')';
        gloss.title = word.meaning;
      }
      icon(entry.lastElementChild, 'spark');
      line.append(entry);
      tickerEntries.set(word, [entry]);
    }
    const copy = line.cloneNode(true);
    copy.setAttribute('aria-hidden', 'true');
    [...copy.children].forEach((entry, i) => tickerEntries.get(order[i]).push(entry));
    el.append(line, copy);
    position = 0;
    idleUntil = performance.now() + 1600;
    sizeTicker();
  }

  function removeWord(word) {
    const pair = tickerEntries.get(word);
    const rect = pair[0].getBoundingClientRect();
    if (rect.right < $('hxRoll').getBoundingClientRect().left) position -= rect.width;
    pair.forEach(entry => entry.remove());
    tickerEntries.delete(word);
    sizeTicker();
  }

  function displaySettings() {
    for (const opt of ['English','Pinyin','Sound']) {
      const flag = opt.toLowerCase(), on = prefs[flag];
      $('hxGame').classList.toggle('hx-no-' + flag, !on);
      const btn = $('hx' + opt);
      btn.setAttribute('aria-pressed', String(on));
      icon(btn.firstElementChild, flag === 'sound' ? on ? 'sound' : 'mute' : on ? 'eye' : 'blind');
    }
    if (!prefs.sound) stop();
    sizeTicker();
  }

  function updateHint() {
    const hint = $('hxHint');
    const balance = round.model.stars;
    hint.disabled = !balance || hintTimer != null || round.model.complete;
    hint.title = balance ? 'Highlight the next tile for 1 star' : 'Find a word to earn a star first';
  }

  function clearHint() {
    clearTimeout(hintTimer);
    hintTimer = null;
    $('hxGame').querySelector('.hx-lit')?.classList.remove('hx-lit');
    if (round) updateHint();
  }

  function showHint() {
    if (locked || round.done || hintTimer != null) return;
    const model = round.model, path = model.useHint();
    if (!path.length) return;
    if (model.selected.some((i, n) => path[n] !== i)) {
      model.clear();
      updateSelection();
    }
    const next = path[model.selected.length];
    const tile = next == null ? $('hxAccept') : round.buttons[next];
    tile.classList.add('hx-lit');
    $('hxLive').textContent = next == null ? 'Check this word.' : 'Next tile: ' + model.slots[next].char;
    hintTimer = setTimeout(clearHint, 2400);
    points();
  }

  function updateSelection(choice = false) {
    const { slots, selected } = round.model;
    round.buttons.forEach((button, index) => {
      if (button) button.setAttribute('aria-pressed', String(selected.includes(index)));
    });
    $('hxGuide').hidden = selected.length > 0;
    $('hxClear').hidden = !selected.length;
    $('hxSelected').textContent = selected.map(i => slots[i].char).join('');
    $('hxAccept').hidden = !choice;
    $('hxAccept').classList.remove('hx-lit');
    if (selected.length) $('hxLive').textContent = $('hxSelected').textContent + (choice ? ' · Check this word or continue.' : '');
  }

  function renderBoard() {
    const board = $('hexaBoard');
    const { slots } = round.model;
    let restore = false;
    slots.forEach((tile, i) => {
      const old = round.buttons[i];
      if (tile && old?.tile === tile) return;
      if (old === document.activeElement) restore = true;
      old?.remove();
      round.buttons[i] = null;
      if (!tile) return;
      const changed = old && tile.char !== old.tile.char;
      const color = changed ? faces[(i + round.total - round.model.remaining.length) % 10] : faces[i];
      const button = tileFace('button', tile, color);
      if (!reduced.matches) {
        button.classList.add('hx-fresh');
        const entered = () => button.classList.remove('hx-fresh');
        button.addEventListener('animationend', entered, { once: true });
        button.addEventListener('animationcancel', entered, { once: true });
      }
      button.type = 'button';
      button.tile = tile;
      button.dataset.slot = i;
      const row = i < 3 ? 0 : i < 7 ? 1 : 2;
      const col = [0.5,1.5,2.5,0,1,2,3,0.5,1.5,2.5][i];
      button.style.left = col * 25 + '%';
      button.style.top = row * 29.45 + '%';
      button.addEventListener('click', () => action(i));
      const after = round.buttons.slice(i + 1).find(Boolean);
      board.insertBefore(button, after || null);
      round.buttons[i] = button;
      if (restore) { button.focus({ preventScroll: true }); restore = false; }
    });
    if (restore) round.buttons.find(Boolean)?.focus({ preventScroll: true });
    updateSelection();
  }

  function starsLabel(n) {
    return n + (n === 1 ? ' star' : ' stars');
  }

  function points() {
    const { stars, remaining } = round.model;
    $('hxPoints').textContent = stars;
    $('hxRemaining').textContent = remaining.length;
    updateHint();
  }

  function say(word, requested) {
    play(word, () => {
      if (!requested || !$('hxGame').open) return;
      $('hxNotice').textContent = 'Mandarin audio unavailable on this device.';
      $('hxNotice').hidden = false;
      clearTimeout(noticeTimer);
      noticeTimer = setTimeout(() => { $('hxNotice').hidden = true; }, 2300);
    });
  }

  function finish() {
    round.done = true;
    const { total, model } = round;
    cancelAnimationFrame(moving);
    const name = 'hexa-results-v2:' + round.scope;
    const old = get(name, {});
    save(name, { played: (old.played || 0) + 1, stars: model.stars, total, hintsUsed: model.hintsUsed,
      mistakes: model.mistakes, best: Math.min(old.best ?? Infinity, model.mistakes), lastPlayed: Date.now() });
    $('hxGame').classList.add('hx-complete');
    const earned = root.Dragon?.game(...JSON.parse(round.scope), total);
    $('hxFinalStars').textContent = starsLabel(model.stars) +
      (earned ? ' · +' + earned + ' XP' : '');
    $('hxReport').textContent = total + (total === 1 ? ' word' : ' words') + ' · ' +
      model.hintsUsed + (model.hintsUsed === 1 ? ' hint' : ' hints') + ' · ' +
      (model.mistakes === 0 ? 'No mistakes' : model.mistakes + (model.mistakes === 1 ? ' mistake' : ' mistakes'));
    $('hexaFinish').hidden = false;
    $('hxAgain').focus({ preventScroll: true });
  }

  function settle() {
    clearTimeout(resultTimer);
    locked = false;
    $('hxMiss').hidden = $('hxReward').hidden = true;
    $('hexaBoard').classList.remove('hx-wrong', 'hx-right');
    renderBoard();
    if (round.model.complete) finish();
  }

  function reward(word) {
    points();
    removeWord(word);
    const badge = $('hxReward');
    badge.hidden = false;
    $('hxFound').textContent = word.hanzi;
    $('hxFound').style.setProperty('--letters', String(Math.max(3, Array.from(word.hanzi).length)));
    $('hxGloss').textContent = word.meaning;
    $('hxLive').textContent = word.hanzi + (prefs.english ? ' ' + word.meaning : '');
    $('hexaBoard').classList.add('hx-right');
    if (prefs.sound) say(word, false);
    $('hxReplay').onclick = () => {
      say(word, true);
      clearTimeout(resultTimer);
      resultTimer = setTimeout(settle, 2100);
    };
    resultTimer = setTimeout(settle, word.meaning.length > 24 && prefs.english ? 2050 : 1400);
  }

  function action(index) {
    if (locked || round.done) return;
    clearHint();
    const model = round.model;
    const result = index === 'check' ? model.confirm() : model.pick(index);
    if (result.type === 'match' || result.type === 'miss') {
      locked = true;
      if (index !== 'check') round.buttons[index].setAttribute('aria-pressed', 'true');
      if (result.type === 'match') reward(result.word);
      else {
        $('hexaBoard').classList.add('hx-wrong');
        $('hxMiss').hidden = false;
        $('hxLive').textContent = 'Try again';
        resultTimer = setTimeout(settle, 850);
      }
    } else updateSelection(result.type === 'choice');
  }

  function leave() {
    if (locked) settle();
    stop();
    clearHint();
    clearTimeout(noticeTimer);
    $('hxNotice').hidden = true;
    cancelAnimationFrame(moving);
    $('hxGame').close();
    setReady();
  }

  function start(rng = Math.random) {
    if (!words.length) return;
    stop();
    clearTimeout(resultTimer);
    clearHint();
    locked = false;
    const dialog = $('hxGame');
    const model = HexaModel.create(words, rng);
    round = { model, scope, total: words.length, buttons: Array(10).fill(null), done: false };
    $('hxName').textContent = $('hxDeck').selectedOptions[0].text;
    $('hxUnit').textContent = HSK.unit($('hxDeck').value,cleanNumber($('hxBook').value),cleanNumber($('hxLesson').value));
    $('hexaBoard').replaceChildren();
    $('hxReward').hidden = $('hxMiss').hidden = $('hexaFinish').hidden = true;
    $('hxGame').classList.remove('hx-complete');
    if (!dialog.open) dialog.showModal();
    displaySettings();
    points();
    renderBoard();
    renderTicker();
  }

  function init() {
    artwork();
    chooseGame(selectedGame);
    for (const name of ['Hexa','Rain','Tone']) $('pick'+name).onclick = () => chooseGame(name);
    $('toneGame').addEventListener('close',setReady);
    $('rainSpeed').onchange = setReady;
    $('rainGame').addEventListener('close',setReady);
    $('hxDeck').onchange = () => selectDeck();
    $('hxBook').onchange = () => selectBook();
    $('hxLesson').onchange = selectLesson;
    $('hxSetup').onsubmit = event => {
      event.preventDefault();
      if (gameModes[selectedGame]) return gameModes[selectedGame].start();
      if (round && !round.done && round.scope === scope) {
        $('hxGame').showModal();
        sizeTicker();
      } else start();
    };
    $('hxBack').onclick = $('hxReturn').onclick = leave;
    $('hxGame').oncancel = event => { event.preventDefault(); leave(); };
    $('hxAgain').onclick = () => start();
    $('hxReset').onclick = () => gameModes[selectedGame] ? gameModes[selectedGame].start(true) : start();
    $('hxHint').onclick = showHint;
    $('hxClear').onclick = () => {
      if (!locked) { clearHint(); round.model.clear(); updateSelection(); }
    };
    $('hxAccept').onclick = () => action('check');
    for (const pref of ['English','Pinyin','Sound']) {
      $('hx' + pref).onclick = () => {
        const prop = pref.toLowerCase();
        prefs[prop] = !prefs[prop];
        save('hexa-view', prefs);
        displaySettings();
      };
    }
    $('hxPause').onclick = () => { paused = !paused; sizeTicker(); };
    const box = $('hxRoll');
    box.onpointerdown = () => { touching = true; };
    box.onwheel = box.onkeydown = () => { idleUntil = performance.now() + 3500; };
    const release = () => {
      if (touching) { touching = false; idleUntil = performance.now() + 2600; }
    };
    window.addEventListener('pointerup', release);
    window.addEventListener('pointercancel', release);
    new ResizeObserver(sizeTicker).observe(box);
    document.fonts?.addEventListener('loadingdone', sizeTicker);
  }

  root.HanziHexa = { enter, start };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})(window);
