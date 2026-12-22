'use strict';
window.ToneHunter = (() => {
  const el=id=>document.getElementById(id);
  const dialog=el('toneGame'), answers=el('toneAnswers'), player=el('toneAudioStatus');
  const names=['','Level','Rising','Dipping','Falling','Neutral'];
  const contours=['','M4 6H36','M5 22Q20 21 35 5','M4 15Q15 39 36 5','M5 5 35 23','M18 14h4'];
  const range=[[],[264,264,264],[173,185,263],[158,117,212],[273,197,122],[185,179,174]];
  let lesson,round,context,playing=[],audioEpoch=0,timeout,heard=false;
  function canResume(){
    return round && !round.model.done && round.scope===lesson.scope;
  }
  function setup(cards,scope){
    const words=ToneModel.prepare(cards);
    lesson={words,scope};
    const resume=canResume();
    el('hexaStart').disabled=!words.length;
    el('hexaStart').textContent=resume?'Resume game':'Start game';
    el('hxReset').hidden=!resume;
    const skipped=cards.length-words.length;
    el('hxSetupNote').textContent=resume?
      round.model.hits+' / '+words.length+' cleared · Round '+round.model.pass:
      !words.length?'Select a lesson with unambiguous tone patterns.':
      words.length+(words.length===1?' word':' words')+' · 4 choices · Retry missed words.'+
      (skipped?' Skipped '+skipped+' unsuitable '+(skipped===1?'entry.':'entries.'):'');
  }

  function toneMark(n) {
    const mark=document.createElement('span');
    mark.className='th-note';
    mark.setAttribute('aria-hidden','true');
    mark.innerHTML='<svg viewBox="0 0 40 30"><path d="'+contours[n]+'"/></svg>';
    mark.append(document.createTextNode(n));
    return mark;
  }
  function buildArt(){
    for(const wave of document.querySelectorAll('.th-wave')){
      [7,15,10,25,41,21,12,32,52,34,16,24,11].forEach((h,i)=>{
        const bar=document.createElement('i');
        bar.style.height=h+'%';
        bar.style.animationDelay=(-.12*i)+'s';
        wave.append(bar);
      });
    }
    for(let t=1;t<=5;t++){
      const item=document.createElement('div');
      item.append(toneMark(t),document.createTextNode(names[t]));
      el('toneLegend').append(item);
    }
  }

  // A new question, a replay and leaving the dialog invalidate any pending sound.
  function stop(){
    audioEpoch++;
    clearTimeout(timeout);
    HexaLessons.stop();
    for(const osc of playing){osc.onended=null;osc.stop();osc.disconnect();}
    playing=[];
    dialog.classList.remove('th-playing');
  }
  function soundStart(label){
    clearTimeout(timeout);
    player.textContent=label;
    dialog.classList.add('th-playing');
    heard=true;
    if(!round.model.selected)for(const b of answers.children)b.disabled=false;
  }
  function soundEnd(){
    dialog.classList.remove('th-playing');
  }
  function unlock(){
    try {
      if(!context || context.state==='closed')context=new (window.AudioContext||window.webkitAudioContext)();
      if(context.state==='suspended')context.resume().catch(()=>{});
    }catch{}
  }
  // The guide uses pitch contours only, never an inferred pronunciation.
  async function guide(){
    if(!dialog.open || !round.model.current)return;
    stop();
    const epoch=audioEpoch;
    player.textContent='Loading tones…';
    try{
      unlock();
      if(!context)throw Error('No audio device');
      if(context.state!=='running'){
        await Promise.race([context.resume(),new Promise(resolve=>setTimeout(resolve,850))]);
      }
      if(audioEpoch!==epoch)return;
      if(context.state!=='running')throw Error('Audio blocked');
      let at=context.currentTime+.03;
      for(const tone of round.model.current.tones){
        const osc=context.createOscillator(),gain=context.createGain();
        const [a,b,c]=range[tone],duration=tone==='5'?.18:.43;
        osc.type='triangle';
        osc.frequency.setValueAtTime(a,at);
        osc.frequency.exponentialRampToValueAtTime(b,at+duration*.45);
        osc.frequency.exponentialRampToValueAtTime(c,at+duration);
        gain.gain.setValueAtTime(0,at);
        gain.gain.linearRampToValueAtTime(tone==='5'?.10:.19,at+.025);
        gain.gain.setValueAtTime(tone==='5'?.08:.16,at+duration-.05);
        gain.gain.linearRampToValueAtTime(0,at+duration);
        osc.connect(gain).connect(context.destination);
        osc.start(at);
        osc.stop(at+duration+.01);
        playing.push(osc);
        at+=duration+.105;
      }
      playing.at(-1).onended=()=>{if(epoch===audioEpoch){playing=[];soundEnd();}};
      soundStart('Pitch guide · tones only');
    }catch{
      if(epoch!==audioEpoch)return;
      stop();
      player.textContent='Audio unavailable. Tap Replay to retry.';
    }
  }
  function listen(){
    if(!dialog.open || !round.model.current)return;
    stop();
    unlock();
    const epoch=audioEpoch;
    player.textContent='Loading audio…';
    const fallback=()=>{if(epoch===audioEpoch)guide();};
    timeout=setTimeout(fallback,5000);
    HexaLessons.play(round.model.current,fallback,{
      requireMandarin:true,
      start:label=>{if(epoch===audioEpoch)soundStart(label);},
      end:()=>{if(epoch===audioEpoch)soundEnd();},
      error:fallback
    }).catch(fallback);
  }

  function meter(){
    const g=round.model;
    el('toneStars').textContent=g.hits;
    el('toneRound').textContent=g.pass===1?'Lesson':'Retry '+(g.pass-1);
    el('toneProgress').max=g.count;
    el('toneProgress').value=g.index+(g.selected?1:0);
    el('toneCount').textContent=Math.min(g.index+1,g.count)+' / '+g.count;
  }
  function feedback(){
    const g=round.model,w=g.current,right=g.selected===w.tones;
    for(const b of answers.children){
      b.disabled=true;
      const value=b.dataset.tones;
      if(value===w.tones)b.classList.add('th-right');
      if(value===g.selected && !right)b.classList.add('th-wrong');
    }
    el('toneReading').textContent=w.reading;
    el('toneFeedback').hidden=false;
    el('toneLegend').hidden=true;
    el('toneVerdict').textContent=(right?'Correct!':'Correct tones')+' · '+w.tones.split('').join(' – ');
    el('toneVerdict').className=right?'th-good':'th-bad';
    el('toneSource').textContent=w.dictionary===w.tones?'':'Dictionary form · '+w.source;
    el('toneMeaning').textContent=w.meaning;
    el('toneNext').textContent=g.index+1===g.count?'Results →':'Next →';
    meter();
    el('toneNext').focus({preventScroll:true});
    if(el('toneNext').getBoundingClientRect().bottom>window.innerHeight)
      el('toneNext').scrollIntoView({block:'nearest'});
  }
  function question(){
    const g=round.model,w=g.current;
    el('tonePlay').hidden=false;
    el('toneSummary').hidden=true;
    el('toneLegend').hidden=false;
    el('toneFeedback').hidden=true;
    el('toneHanzi').textContent=w.hanzi;
    el('toneHanzi').style.setProperty('--letters',Math.max(4,Array.from(w.hanzi).length));
    el('toneReading').textContent=w.plain;
    answers.replaceChildren();
    heard=false;
    for(const pattern of g.options){
      const button=document.createElement('button');
      button.type='button';
      button.dataset.tones=pattern;
      button.disabled=true;
      button.setAttribute('aria-label',pattern.split('').map(t=>'Tone '+t+' '+names[t]).join(', '));
      button.style.setProperty('--length',pattern.length);
      for(const t of pattern)button.append(toneMark(t));
      button.onclick=()=>{
        if(!heard || !g.answer(pattern))return;
        feedback();
      };
      answers.append(button);
    }
    meter();
    dialog.scrollTop=0;
    if(g.selected)feedback();
    else el('toneReplay').focus({preventScroll:true});
    listen();
  }
  function results(){
    stop();
    const g=round.model;
    const won=g.done;
    const xp=won?Dragon.game(...JSON.parse(round.scope),g.total,Date.now(),'tone'):0;
    meter();
    el('tonePlay').hidden=true;
    el('toneSummary').hidden=false;
    el('toneResult').textContent=won?'Lesson complete!':'One more listen';
    el('toneStats').textContent=(g.count-g.misses.length)+' / '+g.count+' correct this round'+
      (xp?' · +'+xp+' XP':won?' · '+g.total+' words cleared':'');
    const list=el('toneReview');
    list.replaceChildren();
    for(const w of g.misses){
      const row=document.createElement('div');
      const title=document.createElement('b'),reading=document.createElement('span');
      title.textContent=w.hanzi;
      reading.textContent=w.reading+'  ·  '+w.tones.split('').join('–');
      row.append(title,reading);
      list.append(row);
    }
    el('toneAgain').textContent=won?'Play again':'Retry missed words ('+g.misses.length+')';
    el('toneAgain').focus({preventScroll:true});
    dialog.scrollTop=0;
  }
  function start(restart=false){
    if(!lesson?.words.length)return;
    if(restart || !canResume())round={scope:lesson.scope,model:ToneModel.create(lesson.words)};
    const [,book,unit]=JSON.parse(round.scope);
    el('toneUnit').textContent='Book '+book+' · Lesson '+unit;
    if(!dialog.open)dialog.showModal();
    if(round.model.current)question();else results();
  }
  function leave(){stop();dialog.close();}
  el('toneBack').onclick=el('toneExit').onclick=leave;
  dialog.oncancel=e=>{e.preventDefault();leave();};
  el('toneReplay').onclick=listen;
  el('toneGuide').onclick=guide;
  el('toneNext').onclick=()=>{
    if(!round.model.selected)return;
    round.model.next();
    if(round.model.current)question();else results();
  };
  el('toneAgain').onclick=()=>{
    if(round.model.done)start(true);
    else{round.model.retry();question();}
  };
  document.addEventListener('visibilitychange',()=>{
    if(dialog.open && document.hidden){stop();player.textContent='Tap Replay to listen again.';}
  });
  buildArt();
  return {setup,start};
})();
