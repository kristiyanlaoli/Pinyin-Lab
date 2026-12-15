"""Static browser contract with storage/API mocked; not a live deployment test."""
from playwright.sync_api import sync_playwright
from pathlib import Path
import json,re
root=Path(__file__).resolve().parents[1]/'public';data=json.loads((root/'default.json').read_text());card=data['cards'][0]
portable={'format':'pinyin-lab-deck-v1','key':'1'*32,'name':'Test portable deck','cards':[{**card,'audio':None}]}
html=(root/'index.html').read_text().replace('<link rel="stylesheet" href="workspace.css">','<style>'+(root/'workspace.css').read_text()+'</style>')
for f in root.glob('*.js'):
 s=f.read_text()
 if f.name=='web-decks.js':
  a=s.index(' async function op(');z=s.index('\n async function defaultDeck',a);s=s[:a]+''' async function op(method,arg){if(method==='getAll')return [...__localDecks.values()];if(method==='get')return __localDecks.get(arg);if(method==='put'){__localDecks.set(arg.key,arg);return arg.key}if(method==='delete')__localDecks.delete(arg);}'''+s[z:]
 if f.name=='progress.js':s='''let logs=[],states=[];const Progress={read:async()=>({states:new Map(states.map(s=>[s.uid,s])),usage:{new:0,review:0},mistakes:StudyModes.history(logs),logs}),recordPractice:async(d,u,m,a)=>{logs.push({deck:d,uid:u,mode:m,...a})},snapshot:async()=>({cards:states,reviews:logs}),merge:async()=>{}};'''
 html=html.replace(f'<script src="{f.name}"></script>','<script>'+s+'</script>')
init='''<script>window.__localDecks=new Map();window.__store=new Map();Object.defineProperty(window,'localStorage',{value:{getItem:k=>__store.get(k)??null,setItem:(k,v)=>__store.set(k,String(v)),removeItem:k=>__store.delete(k)}});window.fetch=async()=>({ok:true,json:async()=>await apiBridge()});</script>'''
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox','--disable-dev-shm-usage']);page=b.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)));page.on('dialog',lambda d:d.accept());page.expose_function('apiBridge',lambda:data);page.set_content(html.replace('<head>','<head>'+init));page.wait_for_function("!document.querySelector('#start').disabled",timeout=10000);assert page.evaluate('fullDeck.length')==4064;print('Default static deck loaded',flush=True)
 page.evaluate("Workspace.go('decks')");page.click('#toggleImport');page.locator('#apkgFile').set_input_files({'name':'demo.pldeck','mimeType':'application/json','buffer':json.dumps(portable).encode()});page.click('#inspect');page.wait_for_function("!document.querySelector('#preview').hidden");page.click('#preview');page.wait_for_function("!document.querySelector('#importConfirm').disabled");page.click('#importConfirm');page.wait_for_function("activeDeck?.key==='"+'1'*32+"'&&!progressBusy");assert page.evaluate('fullDeck.length')==1;print('Portable deck import passed (mock storage)',flush=True)
 assert page.evaluate("CloudDecks.chunks(fullDeck).length") == 1
 page.evaluate("Workspace.go('overview');document.querySelector('#mode').value='free';document.querySelector('#mode').dispatchEvent(new Event('change'))");page.click('#start');page.wait_for_function("document.body.classList.contains('studying')");page.evaluate("tokens=card.variants[0].original.map(x=>({...x}));raw='';check()")
 assert not errors,errors;print('Start and check passed; no uncaught page errors',flush=True);b.close()
