'use strict';
(function (root) {
  const engine = typeof module !== 'undefined' ? require('./engine.js') : root.Pinyin;

  // WebDecks includes public decks and this profile's imported or restored decks.
  // Reading the same routes as Study keeps the two sets of selectors independent.
  async function list() {
    const { decks } = await WebDecks.route('/api/decks');
    return decks.map(({key, name}) => ({key, name}));
  }

  async function load(key) {
    const { cards } = await WebDecks.route('/api/cards?deck=' + encodeURIComponent(key));
    return cards;
  }

  function readings(card, chars) {
    const original = card.variants?.[0]?.original;
    if (engine && Array.isArray(original) && original.length &&
        original.every(s => typeof s?.s === 'string' && Number.isInteger(s.t) && s.t >= 1 && s.t <= 5)) {
      const parts = original.map(({s, t}) => engine.accent(s, t));
      if (parts.length === chars.length) return parts;
      // In erhua, one syllable such as diǎnr can cover both 點 and 兒.
      if (parts.length + 1 === chars.length && /[兒儿]/u.test(chars.at(-1)) &&
          original.at(-1).s !== 'er' && parts.at(-1).endsWith('r')) {
        const last = parts.pop();
        return [...parts, last.slice(0, -1), 'r'];
      }
    }

    // Accept preformatted or explicitly separated syllables. Never split
    // continuous text by guessing where one syllable ends and another starts.
    const tokens = Array.isArray(card.syllables) ? card.syllables
      : String(card.pinyin || '').trim().split(/[\s'’]+/);
    if (tokens.length !== chars.length) return chars.map(() => '');
    return tokens.map(token => {
      const numeric = /^([a-züê]+)([1-5])$/i.exec(token);
      if (numeric && engine) return engine.accent(numeric[1], Number(numeric[2]));
      return typeof token === 'string' && /^[\p{Script=Latin}\p{M}]+$/u.test(token) ? token : '';
    });
  }

  function prepare(cards) {
    const words = [];
    for (const card of cards) {
      const hanzi = String(card?.hanzi || '').trim();
      if (!/^[\p{Unified_Ideograph}〇]{1,10}$/u.test(hanzi)) continue;
      const syllables = readings(card, Array.from(hanzi));
      words.push({
        id: card.id, uid: card.uid, book: card.book, lesson: card.lesson,
        hanzi, syllables, ...(card.simplified?{say:card.simplified,lang:'zh-CN'}:{}),
        pinyin: syllables.every(Boolean) ? syllables.join(' ') : String(card.pinyin || '').trim(),
        meaning: String(card.meaning || '').trim(), audio: card.audio || null
      });
    }
    return words;
  }

  let epoch = 0;
  let player, blobURL, speech;
  function releaseAudio() {
    if (player) {
      player.onplaying = player.onended = player.onerror = null;
      player.pause();
      player.removeAttribute('src');
      player.load();
      player = null;
    }
    if (blobURL) URL.revokeObjectURL(blobURL);
    blobURL = null;
  }

  function stop() {
    epoch++;
    releaseAudio();
    if (speech) {
      speech.onend = speech.onerror = null;
      speech = null;
      root.speechSynthesis.cancel();
    }
  }

  async function play(word, onUnavailable, hooks = {}) {
    stop();
    const current = epoch;
    if (word.audio) {
      try {
        let src = word.audio;
        if (typeof WebDecks !== 'undefined' && WebDecks.isLocalAudio(src)) {
          const blob = await WebDecks.audioBlob(src);
          if (current !== epoch) return;
          if (!blob) throw Error('Missing deck recording');
          src = blobURL = URL.createObjectURL(blob);
        }
        player = new Audio(src);
        player.onplaying = () => { if (current === epoch) hooks.start?.('Recording'); };
        player.onended = () => { if (current === epoch) { releaseAudio(); hooks.end?.(); } };
        await player.play();
        if (current === epoch && player && hooks.error) player.onerror = () => {
          if (current === epoch) { releaseAudio(); hooks.error(); }
        };
        return;
      } catch {
        if (current !== epoch) return;
        releaseAudio();
      }
    }

    // Device speech also makes decks with missing recordings playable.
    try {
      const utterance = new SpeechSynthesisUtterance(word.say || word.hanzi);
      utterance.lang = word.lang || 'zh-TW';
      const voices = root.speechSynthesis.getVoices();
      const voice = voices.find(v => v.lang===utterance.lang) || voices.find(v => /^zh[-_]TW/i.test(v.lang)) ||
                    voices.find(v => /^(?:zh[-_](?:CN|SG|Hans)|cmn|zh$)/i.test(v.lang));
      if (!voice && hooks.requireMandarin) { onUnavailable?.(); return; }
      if (voice) {
        utterance.voice = voice;
        utterance.lang = voice.lang;
      }
      utterance.onstart = () => { if (current === epoch) hooks.start?.('Mandarin voice'); };
      utterance.onend = () => { if (current === epoch) { speech = null; hooks.end?.(); } };
      utterance.onerror = () => {
        if (current !== epoch) return;
        speech = null;
        onUnavailable?.();
      };
      speech = utterance;
      root.speechSynthesis.speak(utterance);
    } catch {
      speech = null;
      onUnavailable?.();
    }
  }

  const api = { list, load, prepare, play, stop };
  if (typeof module !== 'undefined') module.exports = api;
  else root.HexaLessons = api;
})(globalThis);
