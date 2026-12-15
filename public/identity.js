'use strict';
// Profile is fixed for the lifetime of a page. Switching accounts reloads it.
const Identity=(()=>{
 const get=(k)=>{try{return JSON.parse(localStorage.getItem(k)||'null')}catch{return null}};
 const fixed=window.PL_SITE?.url&&window.PL_SITE?.key?{url:window.PL_SITE.url,key:window.PL_SITE.key}:null;
 const config=fixed||get('pl-cloud-config-v1'), session=get('pl-cloud-auth-v1');
 if(fixed){try{localStorage.setItem('pl-cloud-config-v1',JSON.stringify(fixed))}catch{}}
 const valid=!!(config&&session?.user?.id&&session.project===config.url&&/^[0-9a-f-]{36}$/i.test(session.user.id));
 const profile=valid?config.url.replace(/^https:\/\//,'').replace(/[^a-z0-9.-]/gi,'')+':'+session.user.id:'';
 const uuid=()=>crypto.randomUUID?crypto.randomUUID():Array.from(crypto.getRandomValues(new Uint8Array(16)),x=>x.toString(16).padStart(2,'0')).join('');
 function device(){let id=localStorage.getItem('pl-device-v1');if(!id){id=uuid();localStorage.setItem('pl-device-v1',id)}return id}
 return {config,session:valid?session:null,profile,device,dbName:(p=profile)=>'pinyin-lab-progress'+(p?':'+p:''),key:k=>k+(profile?':'+profile:'')};
})();
