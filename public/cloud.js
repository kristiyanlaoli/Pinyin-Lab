'use strict';
const Cloud=(()=>{
 if(/(?:^#|&)access_token=/.test(location.hash)){history.replaceState(null,'',location.pathname+location.search);}
 const CONFIG='pl-cloud-config-v1',AUTH='pl-cloud-auth-v1';let config=Identity.config,auth=Identity.session,running=false,registered=false;
 const status=m=>{$('cloudStatus').textContent=m;$('profileHint').textContent=auth?'Cloud · '+(running?'syncing':m.startsWith('Synced')?'synced':'local cache'):'Local workspace';};
 function validate(url,key){url=url.trim().replace(/\/$/,'');key=key.trim();if(!/^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(url))throw Error('Use the HTTPS project URL from Supabase.');let ok=/^sb_publishable_[A-Za-z0-9_-]+$/.test(key);if(!ok){try{ok=JSON.parse(atob(key.split('.')[1].replace(/-/g,'+').replace(/_/g,'/'))).role==='anon'}catch{}}if(!ok)throw Error('Use a publishable or legacy anon key, never a service role or secret key.');return {url,key};}
 function putSession(a){if(!a?.access_token||!a.refresh_token||!a.user?.id)throw Error('No authenticated session returned. Confirm your email first.');auth={access_token:a.access_token,refresh_token:a.refresh_token,user:{id:a.user.id,email:a.user.email},expires_at:a.expires_at||Math.floor(Date.now()/1000)+(a.expires_in||3600),project:config.url};localStorage.setItem(AUTH,JSON.stringify(auth));}
 async function api(path,{method='GET',body,token,headers={}}={}){if(!config)throw Error('Configure your Supabase connection first.');const r=await fetch(config.url+path,{method,headers:{apikey:config.key,...(path.startsWith('/rest/v1/')?{[method==='GET'||method==='HEAD'?'Accept-Profile':'Content-Profile']:'pinyin_lab'}:{}),...(token?{Authorization:'Bearer '+token}:{}),...(body!==undefined?{'Content-Type':'application/json'}:{}),...headers},...(body!==undefined?{body:JSON.stringify(body)}:{}),cache:'no-store',signal:AbortSignal.timeout(30000)});const raw=await r.text();let d;try{d=raw?JSON.parse(raw):null}catch{d=null;}if(!r.ok)throw Error(d?.msg||d?.message||d?.error_description||d?.error||`Supabase HTTP ${r.status}`);return d;}
 async function token(){if(!auth)throw Error('Sign in first.');const stored=JSON.parse(localStorage.getItem(AUTH)||'null');if(!stored||stored.user?.id!==auth.user.id||stored.project!==config.url)throw Error('Account changed in another tab. Reload.');auth=stored;if(auth.expires_at>Date.now()/1000+60)return auth.access_token;const a=await api('/auth/v1/token?grant_type=refresh_token',{method:'POST',body:{refresh_token:auth.refresh_token}});if(a.user?.id!==auth.user.id)throw Error('Session identity mismatch.');putSession(a);return auth.access_token;}
 const encodeState=c=>({row_key:'card:'+JSON.stringify([c.deck,c.uid]),kind:'card',stamp:Number(c.lastReview),payload:c});
 function encodeReview(e){const id=typeof e.eventId==='number'?'legacy:'+Identity.device()+':'+e.eventId:String(e.eventId);return {row_key:'review:'+id,kind:'review',stamp:Number(e.at),payload:{...e,eventId:id}};}
 function canRun(){return !$('removalDialog').open&&!running&&!starting&&!saving&&!document.body.classList.contains('studying');}
 async function sync({migrate=false}={}){if(!auth||!canRun())return false;running=true;$('cloudSync').disabled=$('cloudMigrate').disabled=$('cloudLogout').disabled=true;status(migrate?'Copying guest progress…':'Syncing progress…');try{const jwt=await token();const user=await api('/auth/v1/user',{token:jwt});if(user.id!==auth.user.id)throw Error('Session identity mismatch.');let registryWarning='';if(!registered){try{await api('/rest/v1/rpc/pl_register_user',{method:'POST',token:jwt,body:{}});registered=true;}catch(e){registryWarning=' · Account list not updated: '+e.message;}}if(migrate){const g=await Progress.snapshot('');await Progress.merge({cards:g.cards,reviews:g.reviews.map(e=>encodeReview(e).payload)});}
 const local=await Progress.snapshot();const rows=[...local.cards.map(encodeState),...local.reviews.map(encodeReview)];for(let i=0;i<rows.length;i+=200)await api('/rest/v1/rpc/pl_merge_progress',{method:'POST',token:jwt,body:{items:rows.slice(i,i+200)}});
 const remote={cards:[],reviews:[]};let last=null;while(true){const q=new URLSearchParams({select:'row_key,kind,payload',order:'row_key.asc',limit:'500'});if(last!==null)q.set('row_key','gt.'+last);const page=await api('/rest/v1/pl_progress?'+q,{token:jwt});if(!Array.isArray(page))throw Error('Invalid cloud response.');for(const r of page){if(r.kind==='card')remote.cards.push(r.payload);else if(r.kind==='review')remote.reviews.push(r.payload);}if(!page.length)break;last=page.at(-1).row_key;}
 await Progress.merge(remote);await refreshProgress();status('Synced · '+new Date().toLocaleTimeString()+registryWarning);return true;}catch(e){status('Sync failed: '+e.message+' · Local data kept.');return false;}finally{running=false;$('cloudSync').disabled=$('cloudMigrate').disabled=$('cloudLogout').disabled=false;status($('cloudStatus').textContent);}}
 async function authenticate(register){if(running)return;try{if(!$('cloudLogin').reportValidity())return;if(!config)throw Error('Save your Supabase connection first.');running=true;const email=$('cloudEmail').value.trim(),password=$('cloudPassword').value;status(register?'Creating account…':'Signing in…');const a=await api(register?'/auth/v1/signup?'+new URLSearchParams({redirect_to:location.origin+location.pathname}):'/auth/v1/token?grant_type=password',{method:'POST',body:{email,password}});$('cloudPassword').value='';if(register&&!a.access_token){status('Check your email, confirm your account, then sign in here.');return;}putSession(a);location.reload();}catch(e){status(e.message);}finally{running=false;}}
 $('cloudUrl').value=config?.url||'';$('cloudKey').value=config?.key||'';$('cloudSetup').open=!config;$('cloudLogin').hidden=!!auth;$('cloudActions').hidden=!auth;$('cloudSetup').hidden=!!auth||!!window.PL_SITE?.url;$('profileLabel').textContent=auth?'Account':'Guest';$('cloudSummary').textContent=auth?auth.user.email+' · separate local profile':'Guest mode · no cloud upload';
 $('cloudConfigure').onclick=()=>{try{if(auth)throw Error('Sign out first.');config=validate($('cloudUrl').value,$('cloudKey').value);localStorage.setItem(CONFIG,JSON.stringify(config));status('Connection saved. Sign in or create an account.');}catch(e){status(e.message);}};
 $('cloudLogin').onsubmit=e=>{e.preventDefault();authenticate(false);};$('cloudRegister').onclick=()=>authenticate(true);$('cloudSync').onclick=()=>sync();$('cloudMigrate').onclick=()=>{if(confirm('Copy this browser’s guest review history and progress to this account? Guest data is kept. Newer card states win if they overlap.'))sync({migrate:true});};
 $('cloudLogout').onclick=async()=>{if(!canRun())return;const ok=await sync();if(!ok&&!confirm('Cloud sync failed. Sign out anyway? Unsynced progress stays in this browser’s account cache.'))return;try{await api('/auth/v1/logout?scope=local',{method:'POST',token:auth.access_token});}catch{}localStorage.removeItem(AUTH);location.reload();};
 window.addEventListener('storage',e=>{if(e.key===AUTH){try{const a=JSON.parse(e.newValue||'null');if(a?.user?.id!==auth?.user?.id||a?.project!==auth?.project)location.reload();}catch{location.reload();}}});
 if(auth){status('Account cache ready. Syncing when online.');setTimeout(()=>sync(),1500);setInterval(()=>sync(),60000);window.addEventListener('online',()=>sync());}
 // Verify directly with Supabase Auth. Never persist the temporary credentials.
 async function verifyRemoval(password) {
   if (!auth?.user?.email || !password || running || !config) throw Error('Sign in first.');
   validate(config.url,config.key);
   const fresh=await api('/auth/v1/token?grant_type=password',{
     method:'POST',body:{email:auth.user.email,password}
   });
   if (!fresh?.access_token || fresh.user?.id !== auth.user.id) {
     if (fresh?.access_token) void releaseVerification(fresh.access_token);
     throw Error('Verification failed.');
   }
   return {url:config.url,key:config.key,jwt:fresh.access_token,uid:auth.user.id};
 }
 function removalRpc(name,jwt) {
   if (!jwt || !['pl_removal_files','pl_delete_my_account'].includes(name)) throw Error('Verification required.');
   return api('/rest/v1/rpc/'+name,{method:'POST',body:{},token:jwt});
 }
 async function releaseVerification(jwt) {
   try { await api('/auth/v1/logout?scope=local',{method:'POST',token:jwt}); } catch {}
 }
 return {busy:()=>running,sync,verifyRemoval,removalRpc,releaseVerification,storageToken:async()=>{if(!auth||!canRun())throw Error('Wait for sync to finish and sign in before managing backups.');const jwt=await token();return {url:config.url,key:config.key,jwt,uid:auth.user.id};}};
})();
