// Optional isolated integration test. From the repository root with
// @electric-sql/pglite installed locally, run node tests/account-removal.db.cjs.
// All records and roles are in memory. No Supabase connection is made.
const {PGlite}=require('@electric-sql/pglite');
const assert=require('node:assert/strict');
const fs=require('node:fs');
(async()=>{
const db=new PGlite();
const query=async sql=>(await db.query(sql)).rows;
const one=async sql=>Object.values((await query(sql))[0])[0];
const exec=sql=>db.exec(sql);
const a="99999999-9999-4999-8999-999999999991", b="99999999-9999-4999-8999-999999999992";
const sid="aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const now=Math.floor(Date.now()/1000);
await exec(`create role anon; create role authenticated; create schema auth; create schema storage;
create table auth.users(id uuid primary key,email text);
create table auth.sessions(id uuid primary key,user_id uuid references auth.users(id) on delete cascade,created_at timestamptz default now(),not_after timestamptz);
create function auth.jwt() returns jsonb stable language sql as $$select current_setting('mock.claims')::jsonb$$;
create function auth.uid() returns uuid stable language sql as $$select (auth.jwt()->>'sub')::uuid$$;
create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint);
create table storage.objects(bucket_id text, name text);
create function storage.foldername(text) returns text[] language sql as $$select string_to_array($1,'/')$$;
alter table storage.objects enable row level security;
grant usage on schema storage,auth to authenticated;
grant select,insert,delete,update on storage.objects to authenticated;
insert into auth.users values ('${a}','a@example.org'),('${b}','b@example.org');
insert into auth.sessions(id,user_id) values ('${sid}','${a}');`);
for(const name of ['SUPABASE.sql','STORAGE-v1.0.sql','ACCOUNT-DELETION-v1.5.2.sql','ACCOUNT-DELETION-v1.5.2.sql']){
 await exec(fs.readFileSync(name,'utf8'));console.log(name,'installed')
}
await exec(`insert into pinyin_lab.pl_users(user_id,email) select id,email from auth.users;
insert into pinyin_lab.pl_progress select id,'key','card',1,'{}'::jsonb from auth.users;
insert into storage.objects values ('pinyin-lab-private','${b}/a.json'),('pinyin-lab-audio','${a}/public.mp3');
insert into storage.objects select 'pinyin-lab-private','${a}/deck/part-'||i||'.json' from generate_series(1,105) i;`);
const claims=async (id,ts=now,method='password')=>exec(`set mock.claims='${JSON.stringify({sub:id,session_id:sid,amr:[{method,timestamp:ts}]})}'`);
const remove='select pinyin_lab.pl_delete_my_account()';
const files='select pinyin_lab.pl_removal_files()';
await exec('set role anon');await assert.rejects(one(remove),/permission denied/);
await exec('set role authenticated');await claims(a,now-700);await assert.rejects(one(remove),/verify/);
await claims(a,now,'otp');await assert.rejects(one(files),/verify/);
await claims(b);await assert.rejects(one(remove),/verify/);
await claims(a);await assert.rejects(one('select pinyin_lab.pl_removal_caller()'),/permission denied/);
await assert.rejects(one(remove),/backups remain/);
assert.equal(await one('select count(*)::int from pinyin_lab.pl_progress'),1);
for (const count of [100,5]){
 const paths=await one(files);
 assert.equal(paths.length,count);assert(paths.every(x=>x.startsWith(a+'/')));
 await db.query("delete from storage.objects where bucket_id='pinyin-lab-private' and name=any($1)",[paths]);
}
assert.deepEqual(await one(files),[]);
await exec("reset role; create table guard(user_id uuid references auth.users); insert into guard values('"+a+"'); set role authenticated;");
await assert.rejects(one(remove),/foreign key/);
assert.equal(await one('select count(*)::int from pinyin_lab.pl_progress'),1);
await exec('reset role; drop table guard; set role authenticated');
assert.equal(await one(remove),true);
await assert.rejects(one(remove),/verify/);
await assert.rejects(exec(`insert into storage.objects values ('pinyin-lab-private','${a}/late.json')`),/row-level/);
await exec('reset role');
for(const [table,col] of [['auth.users','id'],['pinyin_lab.pl_progress','user_id'],['pinyin_lab.pl_users','user_id']]){
 assert.deepEqual(await query('select '+col+' as uid from '+table),[{uid:b}]);
}
assert.equal(await one('select count(*)::int from storage.objects'),2);
assert.equal(await one('select count(*)::int from auth.sessions'),0);
console.log('PASS auth and profile deletion, revoked/stale/mismatched sessions, rollback, 105 backups, unrelated data and late upload isolation');
await db.close()
})().catch(e=>{console.error(e.message,e.detail,e.stack?.slice(0,360));process.exitCode=1})
