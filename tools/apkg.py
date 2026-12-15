import re, json, sqlite3, tempfile, zipfile, unicodedata as U, subprocess, hashlib, html, functools
from pathlib import Path
try: import zstandard as zstd
except ImportError: zstd=None

def decompress(b,limit=128*1024*1024):
 if not b.startswith(b'\x28\xb5\x2f\xfd'): return b
 if zstd:
  with zstd.ZstdDecompressor().stream_reader(b) as f: out=f.read(limit+1)
 else: out=subprocess.check_output(['zstd','-dq','-c'],input=b)
 if len(out)>limit: raise ValueError('Decompressed file too large')
 return out

def varint(b,p):
 n=0;s=0
 while p<len(b) and s<70:
  x=b[p];p+=1;n|=(x&127)<<s
  if x<128:return n,p
  s+=7
 raise ValueError('Invalid media metadata')
def proto(b):
 p=0
 while p<len(b):
  tag,p=varint(b,p);typ=tag&7
  if typ==2:
   n,p=varint(b,p);v=b[p:p+n];p+=n
  elif typ==0:v,p=varint(b,p)
  else:raise ValueError('Unsupported protobuf field')
  yield tag>>3,v

def text(s):return html.unescape(re.sub(r'<[^>]*>','',str(s).replace('<br>',' '))).strip()
def example_text(s):
 s=re.sub(r'<br\s*/?\s*>|</(?:div|p|li)>','\n',str(s),flags=re.I)
 s=html.unescape(re.sub(r'<[^>]*>','',s))
 return '\n'.join(line.strip() for line in s.splitlines() if line.strip())
# Standard Mandarin syllable inventory, including common interjections and erhua.
rows={'':'a ai an ang ao e ei en eng er o ou m n ng ê','b':'a ai an ang ao ei en eng i ian iao ie in ing o u','p':'a ai an ang ao ei en eng i ian iao ie in ing o ou u','m':'a ai an ang ao e ei en eng i ian iao ie in ing iu o ou u','f':'a an ang ei en eng o ou u','d':'a ai an ang ao e ei en eng i ia ian iao ie ing iu ong ou u uan ui un uo','t':'a ai an ang ao e ei eng i ian iao ie ing ong ou u uan ui un uo','n':'a ai an ang ao e ei en eng i ian iang iao ie in ing iu ong ou u uan uo ü üe','l':'a ai an ang ao e ei eng i ia ian iang iao ie in ing iu o ong ou u uan un uo ü üe','g':'a ai an ang ao e ei en eng ong ou u ua uai uan uang ui un uo','k':'a ai an ang ao e en eng ong ou u ua uai uan uang ui un uo','h':'a ai an ang ao e ei en eng ong ou u ua uai uan uang ui un uo','j':'i ia ian iang iao ie in ing iong iu u uan ue un','q':'i ia ian iang iao ie in ing iong iu u uan ue un','x':'i ia ian iang iao ie in ing iong iu u uan ue un','zh':'a ai an ang ao e ei en eng i ong ou u ua uai uan uang ui un uo','ch':'a ai an ang ao e en eng i ong ou u ua uai uan uang ui un uo','sh':'a ai an ang ao e ei en eng i ou u ua uai uan uang ui un uo','r':'an ang ao e en eng i ong ou u ua uan ui un uo','z':'a ai an ang ao e ei en eng i ong ou u uan ui un uo','c':'a ai an ang ao e en eng i ong ou u uan ui un uo','s':'a ai an ang ao e en eng i ong ou u uan ui un uo','y':'a an ang ao e i in ing o ong ou u uan ue un','w':'a ai an ang ei en eng o u'}
SYL={i+f for i,fs in rows.items() for f in fs.split()};SYL |= {s+'r' for s in SYL if s not in ('er','m','n','ng')};SYL.update(('3c','ktv','ok'))
TONE={'\u0304':1,'\u0301':2,'\u030c':3,'\u0300':4}
def chars(s):
 out=[]
 for c in U.normalize('NFD',s.lower().replace('u:','ü').replace('v','ü')):
  if c=='\u0308' and out:out[-1]=(out[-1][0].replace('u','ü'),out[-1][1]);continue
  if c in TONE and out:out[-1]=(out[-1][0],TONE[c]);continue
  if c=='\u0302' and out:out[-1]=('ê',out[-1][1]);continue
  out.append((c,0))
 return out

def accent_index(s):
 for v in ['a','e','ou']:
  if v in s:return s.index(v)
 return max((i for i,v in enumerate(s) if v in 'aeiouüê'),default=0 if s in ('m','n','ng') else -1)

def parse(pinyin,hanzi=''):
 s=text(pinyin).lower().replace('’',"'").replace('3c','§').replace('ktv','¤'); parts=re.findall(r"[a-züêāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜńňǹḿ\u0300-\u036f0-5:§¤]+",s)
 if not parts:return None
 # Dynamic programming on each contiguous chunk; preserve supplied boundaries and tone placement.
 possibilities=[(0,[])]
 for part in parts:
  a=chars(part);n=len(a)
  @functools.lru_cache(None)
  def walk(i):
   if i==n:return {0:(0,[])}
   best={}
   if a[i][0] in ('§','¤'): choices=[(i+1,{'§':'3c','¤':'ktv'}[a[i][0]],5,0)]
   else:
    choices=[]
    for j in range(i+1,min(n,i+8)+1):
     b=''.join(c for c,_ in a[i:j]); num=0
     if b[-1:] in '012345' and len(b)>1:num=int(b[-1]) or 5;b=b[:-1]
     if b not in SYL:continue
     marks=[(k,t) for k,(_,t) in enumerate(a[i:j]) if t]
     if len(marks)>1 or (marks and num and marks[0][1]!=num):continue
     if marks and marks[0][0]!=accent_index(b):continue
     # A number immediately after a syllable must belong to it.
     if j<n and a[j][0] in '012345':continue
     t=num or (marks[0][1] if marks else 5)
     penalty=(12 if b in ('m','n','ng') else 0)+(1 if t==5 else 0)
     choices.append((j,b,t,penalty))
   for j,b,t,penalty in choices:
    for count,(score,tail) in walk(j).items():
     v=(score+penalty,[{'s':b,'t':t}]+tail);k=count+1
     if k not in best or v[0]<best[k][0]:best[k]=v
   return best
  opts=walk(0)
  if not opts:return None
  merged={}
  for score,seq in possibilities:
   for q,tail in opts.values():
    k=len(seq)+len(tail);v=(score+q,seq+tail)
    if k not in merged or v[0]<merged[k][0]:merged[k]=v
  possibilities=list(merged.values())
 target=len(re.findall(r'[\u3400-\u9fff]',hanzi))+sum(x in hanzi.lower() for x in ('3c','ktv','ok'))
 def rank(v):
  score,seq=v; actual=len(seq)+sum(x['s'].endswith('r') and x['s']!='er' for x in seq)
  return (abs(actual-target) if target else 0,score,len(seq))
 return min(possibilities,key=rank)[1]

def sandhi(seq,hanzi):
 out=[dict(x) for x in seq];h=re.findall(r'[\u3400-\u9fff]',hanzi)
 # Apply only isolated two-third-tone runs; longer runs are prosodically ambiguous.
 i=0
 while i<len(seq):
  j=i
  while j<len(seq) and seq[j]['t']==3:j+=1
  if j-i==2:out[i]['t']=2
  i=max(i+1,j)
 if len(h)==len(seq):
  for i in range(len(seq)-1):
   a,b=seq[i:i+2]
   if h[i]=='不' and a['s']=='bu' and a['t']==4 and b['t']==4:out[i]['t']=2
   if h[i]=='一' and a['s']=='yi' and a['t']==1 and b['t'] in (1,2,3,4) and (i==0 or h[i-1]!='第'):out[i]['t']=2 if b['t']==4 else 4
 return out

def variants(p,h,v=''):
 pairs=[]
 if v:
  try:pairs=[(x['Pinyin'],x.get('Traditional',h)) for x in json.loads(v) if x.get('Pinyin')]
  except (ValueError,TypeError,KeyError):pass
 if not pairs:
  for p1 in re.split(r'[/／;；]',p):
   opts=[p1]
   while any(re.search(r'\([^()]*\)',x) for x in opts):
    tmp=[]
    for x in opts:
     m=re.search(r'\(([^()]*)\)',x)
     tmp.extend([x[:m.start()]+y+x[m.end():] for y in ('',m[1])] if m else [x])
    opts=tmp[:32]
   pairs.extend((x,h) for x in opts)
 result=[]
 for p1,h1 in pairs:
  q=parse(p1,h1)
  if q:
   spoken=sandhi(q,h1); orig=[dict(x) for x in q]; hz=re.findall(r'[\u3400-\u9fff]',h1)
   if len(hz)==len(q):
    for i in range(len(q)-1):
     if hz[i]=='一' and q[i]['s']=='yi' and q[i]['t'] in (2,4) and q[i]['t']==(2 if q[i+1]['t']==4 else 4) and q[i+1]['t']!=5:orig[i]['t']=1
     if hz[i]=='不' and q[i]['s']=='bu' and q[i]['t']==2 and q[i+1]['t']==4:orig[i]['t']=4
   a={'original':orig,'spoken':spoken}
   if a not in result:result.append(a)
 return result

class Package:
 def __init__(self,path):
  self.path=Path(path);self.z=zipfile.ZipFile(path);z=self.z
  self.media={}
  if 'media' in z.namelist():
   b=decompress(z.read('media'))
   if b.lstrip().startswith(b'{'):self.media={v:(k,None) for k,v in json.loads(b).items()}
   else:
    for i,(_,entry) in enumerate(proto(b)):
     e=dict(proto(entry));self.media[e[1].decode()]=(str(i),e.get(3))
  db=next((n for n in ['collection.anki21b','collection.anki21','collection.anki2'] if n in z.namelist()),None)
  if not db:raise ValueError('No Anki database')
  with tempfile.TemporaryDirectory() as d:
   p=Path(d)/'collection.db';p.write_bytes(decompress(z.read(db)));c=sqlite3.connect(p);c.execute('PRAGMA query_only=ON')
   tables={r[0] for r in c.execute('select name from sqlite_master where type="table"')};self.models={}
   if 'fields' in tables:
    for mid,ord,name in c.execute('select ntid,ord,name from fields order by ntid,ord'):self.models.setdefault(str(mid),[]).append(name)
   else:
    for mid,m in json.loads(c.execute('select models from col').fetchone()[0]).items():self.models[str(mid)]=[f['name'] for f in sorted(m['flds'],key=lambda f:f['ord'])]
   self.notes=[(str(n),str(mid),f.split('\x1f')) for n,mid,f in c.execute('select id,mid,flds from notes where id in (select nid from cards) order by id')];c.close()
 def close(self):self.z.close()
 def audio(self,key):
  name,sha=self.media[key];b=decompress(self.z.read(name),32*1024*1024)
  if sha and hashlib.sha1(b).digest()!=sha:raise ValueError('Audio checksum mismatch')
  return b
 def inspect(self):
  result=[]
  for mid,fields in self.models.items():
   notes=[f for _,m,f in self.notes if m==mid]
   if not notes:continue
   def pick(names):return next((i for name in names for i,x in enumerate(fields) if x.lower()==name.lower()),-1)
   mapping={k:pick(v) for k,v in {'hanzi':['Traditional','Hanzi','Chinese','Simplified','Front'],'pinyin':['Pinyin','Pinyin.1','Reading','Pronunciation','Back'],'audio':['Audio','Sound'],'meaning':['Meaning','Definition','Translation'],'examples':['Examples','Example','Example Sentences','Example Sentence','SentenceTraditional','Sentence','Sentences','SentenceSimplified'],'variants':['Variants'],'id':['ID']}.items()}
   result.append({'mid':mid,'fields':fields,'count':len(notes),'mapping':mapping,'sample':[text(x)[:180] for x in notes[0]]})
  return result
 def convert(self,mappings):
  cards=[];invalid=[];noaudio=0
  for nid,mid,f in self.notes:
   if mid not in mappings:continue
   m=mappings[mid]
   def field(k):
    i=int(m.get(k,-1));return f[i] if 0<=i<len(f) else ''
   h=text(field('hanzi'));p=text(field('pinyin'));ident=text(field('id')) or nid;vs=variants(p,h,field('variants')) if h and p else []
   if not vs:invalid.append({'id':ident,'hanzi':h,'pinyin':p});continue
   match=re.search(r'\[sound:([^\]]+)\]',field('audio') or ' '.join(f));a=match[1] if match and match[1] in self.media else None
   noaudio+=not a;bl=re.match(r'B(\d+)L(\d+)',ident)
   cards.append({'id':ident,'uid':nid,'hanzi':h,'pinyin':p,'meaning':text(field('meaning')),'examples':example_text(field('examples')),'variants':vs,'audio':a,'book':bl[1] if bl else 'Other','lesson':bl[2] if bl else 'Other'})
  cards.sort(key=lambda c:(c['book'],c['lesson'],c['id'],c['uid']))
  return {'cards':cards,'invalid':invalid,'noaudio':noaudio}
