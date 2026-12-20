'use strict';
// The companion stays on Home. A stage earned in a session is presented once on return.
window.Companion = (() => {
  const node = id => document.getElementById(id);
  const number = n => n.toLocaleString('en-US');
  let lastImage, noteTimer;
  const label = s => s.charAt(0).toUpperCase() + s.slice(1);
  function goal(p) {
    if (p.stage === 6) return number(p.xp) + ' XP';
    return number(p.xp) + ' / ' + number(p.nextXP) + ' XP';
  }
  function details(p,count) {
    if (!p.nextMastery) return '';
    const need = Math.ceil(count * p.nextMastery / 100);
    return p.mastered < need ? number(p.mastered) + ' / ' + number(need) + ' mastered' : '';
  }

  function refresh() {
    const days = Dragon.streak();
    node('streakValue').textContent = days + (days === 1 ? ' day' : ' days');
    if (progressBusy) return;
    Dragon.register(deckList.map(d => d.key));
    const host = node('companion');
    host.hidden = !activeDeck || !progressData;
    if (host.hidden) return;
    const {key,count} = activeDeck;
    const p = Dragon.status(key,count,progressData);
    const imgKey = [key,p.stage,p.element,p.mood,Math.floor(p.ratio*4)].join(':');
    if (imgKey !== lastImage) {
      node('petArt').innerHTML = DragonArt.render(p);
      lastImage = imgKey;
      clearTimeout(noteTimer);
      host.classList.remove('new-stage');
      node('petEvent').textContent = '';
    }
    node('petStage').textContent = p.name;
    node('petFill').style.width = Math.min(100,100*p.ratio) + '%';
    node('petXP').textContent = p.stage < 6 && p.xp >= p.nextXP && details(p,count) ? details(p,count) : goal(p);
    node('petArt').title = p.name + (p.stage ? ' · ' + label(p.mood) : '') + ' · Dragon Gallery';
    if (p.evolved && !document.body.classList.contains('studying') && !node('overviewPage').hidden) {
      Dragon.seen(key);
      host.classList.add('new-stage');
      node('petEvent').textContent = p.stage === 1 ? 'Xiǎolóng hatched!' : 'New stage · ' + p.name;
      noteTimer = setTimeout(() => {
        host.classList.remove('new-stage');
        node('petEvent').textContent = '';
      },3600);
    }
  }

  function line(tag, text) {
    const el = document.createElement(tag);
    el.textContent = text;
    return el;
  }
  async function gallery() {
    const dialog = node('dragonGallery'), list = node('dragonList');
    list.replaceChildren(line('p','Loading decks…'));
    dialog.showModal();
    const items = await Promise.all(deckList.map(async deck => {
      const row = document.createElement('article');
      const body = document.createElement('div');
      const portrait = document.createElement('div');
      body.append(line('h3',deck.name));
      row.append(portrait,body);
      try {
        const data = await Progress.read(deck.key);
        const p = Dragon.status(deck.key,deck.count,data);
        portrait.innerHTML = DragonArt.render(p);
        body.append(line('strong',p.name + (p.stage ? ' · ' + label(p.element) + ' · ' + label(p.mood) : '')));
        const meter = line('div','');
        meter.className = 'pet-bar';
        const fill = document.createElement('span');
        fill.style.width = Math.min(100,p.ratio*100) + '%';
        meter.append(fill);
        body.append(meter,line('p',goal(p) + (p.stage < 6 ? ' toward ' + Dragon.names[p.stage+1] : '')));
        if (details(p,deck.count)) body.append(line('p',details(p,deck.count)));
      } catch { body.append(line('p','Progress unavailable')); }
      return row;
    }));
    list.replaceChildren(...items);
  }
  node('showGallery').onclick = node('petArt').onclick = gallery;
  node('closeGallery').onclick = () => node('dragonGallery').close();
  node('dragonGallery').onclick = e => {
    if (e.target === e.currentTarget && !e.currentTarget.matches(':hover')) e.currentTarget.close();
  };
  return {refresh};
})();
