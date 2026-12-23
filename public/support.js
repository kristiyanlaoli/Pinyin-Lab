'use strict';
(function(root){
  const hosts = {trakteer:'trakteer.id', kofi:'ko-fi.com'};
  function profile(provider, value) {
    if (!Object.hasOwn(hosts,provider) || typeof value!=='string') return '';
    const raw=value.trim();
    if (!/^https:\/\/[a-z0-9.-]+\/[a-z0-9_.-]+(?:\/tip)?\/?$/i.test(raw)) return '';
    let url;
    try {url=new URL(raw);} catch {return '';}
    if (url.hostname.replace(/^www\./,'')!==hosts[provider]) return '';
    const [,handle,action]=url.pathname.split('/');
    if (!handle || !/[a-z0-9]/i.test(handle) || (action && (provider!=='trakteer' || action!=='tip'))) return '';
    if (/^(?:login|register|signup|explore|dashboard|faq|terms|privacy|settings|support|about|search|feed|home|redirect|contact|discover)$/i.test(handle)) return '';
    return url.href;
  }
  if (typeof module==='object' && module.exports){module.exports={profile};return;}
  root.SupportLinks={profile};

  const dialog=document.getElementById('supportDialog');
  if (!dialog) return;
  const preview=dialog.hasAttribute('data-preview');
  const config={...root.PINYIN_SUPPORT,...root.PL_SITE?.support};
  const demo=preview && !Object.keys(hosts).some(key=>profile(key,config[key]));
  let live=0;
  for(const row of dialog.querySelectorAll('[data-provider]')){
    const provider=row.dataset.provider, url=profile(provider,config[provider]);
    if(url){
      row.href=url;
      row.target='_blank';
      row.rel='noopener noreferrer';
      row.referrerPolicy='no-referrer';
      row.querySelector('small').textContent=url.split('/')[3].replace(/^@/,'')+' · '+row.dataset.region;
      live++;
    }else if(demo){
      row.setAttribute('aria-disabled','true');
      row.querySelector('small').textContent=row.dataset.region+' · Not connected';
      row.querySelector('.support-arrow').setAttribute('hidden','');
    }else{
      row.hidden=true;
    }
  }
  if (!live && !preview) return;

  const triggers = document.querySelectorAll('[data-support]');
  const close=()=>dialog.close();
  function open(){
    if (dialog.open || document.body.classList.contains('studying') || document.querySelector('dialog[open]'))return;
    dialog.showModal();
    dialog.scrollTop=0;
  }
  for(const trigger of triggers){
    trigger.hidden=false;
    trigger.onclick=open;
  }
  document.getElementById('supportClose').onclick=close;
  dialog.addEventListener('click',e=>{
    if(e.target!==dialog)return;
    const r=dialog.getBoundingClientRect();
    if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)close();
  });
  if(demo) {
    const setup=document.getElementById('supportSetup');
    const link=document.createElement('a');
    link.href='unduh/';
    link.textContent='Set up donation links';
    setup.append('Preview only · ',link);
    setup.hidden=false;
  }
  // Only a deliberate, direct preview link should open the dialog on arrival.
  if(preview && location.hash==='#support') {
    history.replaceState(null,'',location.pathname+location.search);
    open();
  }
})(globalThis);
