import json, os, re, shutil, sys, threading, uuid, webbrowser, mimetypes
from pathlib import Path
from http.server import ThreadingHTTPServer, BaseHTTPRequestHandler
from urllib.parse import urlsplit,parse_qs
from apkg import Package
ROOT=Path(__file__).resolve().parent; STORE=ROOT/'local_decks';STORE.mkdir(exist_ok=True)
DEFAULT=ROOT/'modernchinese-20260914160730.apkg'; packages={}; pending={}; catalog={}; lock=threading.RLock()
def register(key,path,name,data=None):
 p=Package(path)
 if data is None:data=p.convert({x['mid']:x['mapping'] for x in p.inspect()})
 packages[key]=p; catalog[key]={'name':name,**data};return data
if DEFAULT.exists():
 register('default',DEFAULT,'Modern Chinese',json.loads((ROOT/'default.json').read_text(encoding='utf-8')))
for d in STORE.iterdir():
 if d.is_dir() and (d/'deck.json').exists() and (d/'source.apkg').exists():
  try:
   obj=json.loads((d/'deck.json').read_text(encoding='utf-8')); register(d.name,d/'source.apkg',obj.pop('name'),obj)
  except Exception as e:print('Could not load',d,e)
class Handler(BaseHTTPRequestHandler):
 def send(self,data,typ='application/json',status=200):
  if not isinstance(data,bytes):data=json.dumps(data,ensure_ascii=False).encode()
  self.send_response(status);self.send_header('Content-Type',typ);self.send_header('Content-Length',str(len(data)));self.send_header('Cache-Control','no-store');self.send_header('X-Content-Type-Options','nosniff');self.end_headers();self.wfile.write(data)
 def do_GET(self):
  if self.headers.get('Host') not in ('127.0.0.1:8765','localhost:8765'):return self.send({'error':'Invalid host'},status=403)
  u=urlsplit(self.path);q=parse_qs(u.query)
  try:
   if u.path in ('/','/engine.js','/deck.js','/fsrs.js','/progress.js','/identity.js','/cloud.js','/session.js','/modes.js','/analytics.js','/workspace.js','/workspace.css'):
    p=ROOT/('index.html' if u.path=='/' else u.path[1:]);return self.send(p.read_bytes(),'text/html; charset=utf-8' if u.path=='/' else 'text/css; charset=utf-8' if u.path.endswith('.css') else 'text/javascript; charset=utf-8')
   if u.path=='/api/decks':return self.send({'defaultAvailable':'default' in catalog,'decks':[{'key':k,'name':v['name'],'count':len(v['cards']),'invalid':len(v['invalid']),'noaudio':v['noaudio']} for k,v in catalog.items()]})
   if u.path=='/api/cards':
    k=q['deck'][0];v=catalog[k];return self.send({**v,'cards':[{**c,'audio':'/api/audio?deck='+k+'&id='+c['uid'] if c['audio'] else None} for c in v['cards']]})
   if u.path=='/api/audio':
    k=q['deck'][0];uid=q['id'][0]
    with lock:
     c=next(c for c in catalog[k]['cards'] if c['uid']==uid);b=packages[k].audio(c['audio'])
    return self.send(b,mimetypes.guess_type(c['audio'])[0] or 'audio/mpeg')
   self.send({'error':'Not found'},status=404)
  except Exception as e:self.send({'error':str(e)},status=400)
 def do_POST(self):
  # Local-only origin guard; no CORS or access from other hosts.
  if self.headers.get('Origin') not in (None,'http://127.0.0.1:8765','http://localhost:8765') or self.headers.get('Host') not in ('127.0.0.1:8765','localhost:8765'):
   return self.send({'error':'Invalid origin'},status=403)
  try:
   n=int(self.headers.get('Content-Length','0'))
   if n<0 or n>600*1024*1024:raise ValueError('File exceeds 600 MB')
   if self.path=='/api/inspect':
    key=uuid.uuid4().hex;d=STORE/key;d.mkdir();path=d/'source.apkg'
    try:
     with path.open('wb') as f:
      left=n
      while left:
       b=self.rfile.read(min(left,1024*1024));
       if not b:raise ValueError('Incomplete upload')
       f.write(b);left-=len(b)
     p=Package(path);pending[key]=p;return self.send({'key':key,'models':p.inspect()})
    except Exception:
     shutil.rmtree(d,ignore_errors=True);raise
   obj=json.loads(self.rfile.read(n));key=obj['key']
   if not re.fullmatch(r'[a-f0-9]{32}',key):raise ValueError('Invalid deck key')
   if self.path=='/api/preview':
    p=pending[key];data=p.convert(obj['mappings']);return self.send({'count':len(data['cards']),'noaudio':data['noaudio'],'invalid':data['invalid'],'sample':data['cards'][:3]})
   if self.path=='/api/import':
    p=pending[key];data=p.convert(obj['mappings']);name=str(obj['name']).strip()[:100] or 'Imported deck'
    if not data['cards']:raise ValueError('No valid cards')
    (STORE/key/'deck.json').write_text(json.dumps({'name':name,**data},ensure_ascii=False),encoding='utf-8');packages[key]=pending.pop(key);catalog[key]={'name':name,**data};return self.send({'count':len(data['cards'])})
   if self.path=='/api/delete':
    with lock:
     if key in packages:packages.pop(key).close();catalog.pop(key,None)
     if key in pending:pending.pop(key).close()
     shutil.rmtree(STORE/key,ignore_errors=True)
    return self.send({'ok':True})
   self.send({'error':'Not found'},status=404)
  except Exception as e:self.send({'error':str(e)},status=400)
if __name__=='__main__':
 server=ThreadingHTTPServer(('127.0.0.1',8765),Handler);print('Pinyin Lab: http://127.0.0.1:8765',flush=True)
 if '--no-browser' not in sys.argv:threading.Timer(.4,lambda:webbrowser.open('http://127.0.0.1:8765')).start()
 try:server.serve_forever()
 except KeyboardInterrupt:pass
