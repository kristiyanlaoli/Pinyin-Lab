'use strict';
window.DragonArt=(()=>{
  let seq=0;
  const colors={wood:'#34a688',fire:'#e94d39',water:'#5398e1',earth:'#d8982d',metal:'#bfbdc9'};
  const filters={wood:'hue-rotate(138deg) saturate(.72)',water:'hue-rotate(203deg) saturate(.68)',fire:'none',earth:'hue-rotate(30deg)',metal:'grayscale(1) brightness(1.32)'};
  function render({stage,ratio,element,mood}){
    const key='egg'+(++seq), color=colors[element];
    const shell='<svg aria-hidden="true" viewBox="0 0 180 180">';
    if(stage>0){
      const size=[0,.72,.8,.87,.92,.96,1][stage];
      const moodMark={happy:'✦',normal:'',sleepy:'Zz',lonely:'…',sad:'☂'}[mood];
      return '<span class="dragon-figure stage-'+stage+'" style="--aura:'+color+'"><img alt="" src="xiaolong.webp" style="filter:'+filters[element]+';width:'+size*100+'%"><b>'+moodMark+'</b></span>';
    }
    const cracks=['M96 17 91 39 104 50 92 67','M92 67 115 82 103 96 114 108','M92 67 67 81 73 98 51 110 47 128'];
    return shell+
      '<defs><radialGradient id="'+key+'" cx="32%" cy="29%" r="73%"><stop stop-color="#fff"/><stop offset=".36" stop-color="#fffef3"/><stop offset=".65" stop-color="#ffefd6"/><stop offset=".88" stop-color="#e7c99b"/><stop offset="1" stop-color="#ffedb5"/></radialGradient></defs>'+
      '<ellipse cx="90" cy="154" rx="58" ry="9" fill="#872916" opacity=".12"/>'+
      '<g stroke="#d79748" stroke-width="1.6" fill="#ffe6ae"><path d="M14 134q19-12 32 1l81 2q22-17 39-10c-12 3-11 18-29 28-26 13-79 9-100-1-14-8-13-18-23-20Z"/></g>'+
      '<path fill="url(#'+key+')" stroke="#d2a065" stroke-width="1.8" d="M90 16C60 16 35 73 35 100a55 53 0 0 0 110 0C145 73 120 16 90 16Z"/>'+
      '<g fill="none" stroke="#fff" stroke-width="8" stroke-linecap="round"><path d="M58 73q5-15 17-28"/></g>'+
      '<g fill="#dbad5b"><path d="M78 107q10-2 12-15 2 13 12 15-10 3-12 14-2-11-12-14"/><circle cx="63" cy="91" r="3"/><circle cx="115" cy="65" r="4"/><circle cx="109" cy="84" r="2"/><circle cx="81" cy="130" r="2"/></g>'+
      '<g fill="none" stroke-linejoin="round" stroke-linecap="round" stroke="'+color+'" stroke-width="3" style="filter:drop-shadow(0 0 4px '+color+')">'+cracks.slice(0,Math.floor(4*ratio)).map(d=>'<path d="'+d+'"/>').join('')+'</g>'+
      '<g fill="#fff1c8" stroke="#dfac69" stroke-width="1.4"><path d="M9 153q25 2 20-10c-9-17 21-23 25-6 12-5 19 4 16 11q22-3 34 9H26q-12 0-17-4Z"/><path d="M84 160q8-13 33-10c-8-15 8-23 18-14 10-17 32-5 23 8-2 5 10 6 18 6q-8 10-23 10Z"/></g>'+
      '<path d="M37 147c-13-14 19-17 11-5m87 5c-1-12 16-12 14-4" fill="none" stroke="#d99c53" stroke-width="1.5"/>'+
      '<path d="M28 38q1 10 9 12-8 2-9 13-2-11-10-13 8-2 10-12m115 10q2 7 8 9-6 2-8 9-2-7-8-9 6-2 8-9" fill="#e8a430"/></svg>';
  }
  return {render};
})();
