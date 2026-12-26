import {DatabaseSync} from 'node:sqlite'
import fs from 'node:fs'
import {safe,hash,read,requireOk} from './common.mjs'

// Only public navigation data goes into the local FTS cache, never raw lines.
const skip=/^(?:bin|obj|assets|logs|secrets|credentials|backups|saves|exports|private|node_modules)$/i
const sensitive=/password|credential|secret|token|private.?key|api.?key|connectionstring|gh[pousr]_|github_pat_|AKIA|@|[A-Za-z0-9+/=_-]{36}/i
export function files(dir){
 const rows=[]
 function visit(sub,depth){
  requireOk(depth<16,'module depth')
  for(const name of fs.readdirSync(safe(dir,sub)).sort()){
   if(!/^[\p{L}\d_][-.\p{L}\d_ ]{0,99}$/u.test(name)||skip.test(name)||sensitive.test(name))continue
   const rel=sub?sub+'/'+name:name
   if(!sub&&!/^(Client|Shared|Server|Docs|Tests|INDEX\.md|[\w-]+\.csproj|GameSpec\.json|AGENTS\.md|global\.json|packages\.lock\.json|NuGet\.Config|Directory\.(Build|Packages)\.props)$/.test(name))continue
   const file=safe(dir,rel),st=fs.statSync(file)
   if(st.isDirectory()){visit(rel,depth+1);continue}
   if(!/\.(cs|md|csproj|props|ps1)$/i.test(name)&&!['global.json','packages.lock.json','Docs/Dependencies.json','NuGet.Config','GameSpec.json','AGENTS.md'].includes(rel))continue
   requireOk(st.size<=2_000_000&&rows.length<4000,'index scope exceeded')
   rows.push({rel,sha:hash(read(file)),size:st.size})
  }
 }
 visit('',0)
 return rows
}
function references(text){
 return [...text.matchAll(/<(?:PackageReference|ProjectReference|PackageVersion)\b[^>]*\bInclude="([\w./\\-]+)"/g)]
  .map(m=>m[1]).filter(x=>!sensitive.test(x)&&x.length<100)
}
function records(text){
 const result=[]
 text.split(/\r?\n/).forEach((line,i)=>{
  if(sensitive.test(line))return
  const clean=line.replace(/"[^"]*"|'[^']*'|\/\/.*/g,'')
  const syms=[...clean.matchAll(/\b(?:class|record|struct|interface|enum)\s+(\w+)|\b(?:void|string|bool|int|double|float|Task|[\w<>]+)\s+(\w+)\s*\(/g)].map(m=>m[1]||m[2])
  const terms=clean.match(/[\p{L}_][\p{L}\p{N}_]{1,39}/gu)||[]
  if(terms.length)result.push([i+1,syms.join(' '),terms.slice(0,60).join(' ')])
 })
 return result
}
function open(path){
 const db=new DatabaseSync(path)
 try{
  db.exec('CREATE TABLE IF NOT EXISTS files(path TEXT PRIMARY KEY, sha TEXT, size INTEGER, deps TEXT); CREATE VIRTUAL TABLE IF NOT EXISTS terms USING fts5(path UNINDEXED,line UNINDEXED,symbol,words);')
  requireOk(db.prepare('pragma quick_check').get().quick_check==='ok','bad cache')
  return db
 }catch(e){db.close();throw e}
}
export function search(dir,q='',limit=5){
 const cache=safe(dir,'.cache')
 fs.mkdirSync(cache,{recursive:true})
 const path=safe(cache,'workspace-v2.sqlite')
 for(const suffix of ['-journal','-wal','-shm'])safe(path+suffix)
 const rows=files(dir),revision=hash(JSON.stringify(rows))
 let db,rebuild=false
 try{db=open(path)}catch(e){
  if(![11,26].includes(e.errcode)&&e.message!=='bad cache')throw e
  fs.renameSync(path,path+'.corrupt-'+Date.now());db=open(path);rebuild=true
 }
 try{
  db.exec('BEGIN IMMEDIATE')
  const prior=new Map(db.prepare('SELECT * FROM files').all().map(r=>[r.path,r.sha]))
  const changed=rows.filter(r=>prior.get(r.rel)!==r.sha)
  const active=new Set(rows.map(r=>r.rel))
  const removed=[...prior.keys()].filter(f=>!active.has(f))
  const insert=db.prepare('INSERT INTO terms VALUES(?,?,?,?)')
  for(const name of [...removed,...changed.map(r=>r.rel)]){
   db.prepare('DELETE FROM terms WHERE path=?').run(name)
   db.prepare('DELETE FROM files WHERE path=?').run(name)
  }
  for(const r of changed){
   const text=read(safe(dir,r.rel))
   requireOk(hash(text)===r.sha,'changed during index')
   const deps=/\.(props|csproj)$/.test(r.rel)?references(text):[]
   db.prepare('INSERT INTO files VALUES(?,?,?,?)').run(r.rel,r.sha,r.size,JSON.stringify(deps))
   if(/\.(json|Config)$/.test(r.rel))continue
   for(const line of records(text))insert.run(r.rel,...line)
  }
  db.exec('COMMIT')
  const hits=[]
  if(q){
   requireOk(/^[\p{L}\d_ -]{2,48}$/u.test(q)&&!sensitive.test(q)&&/[\p{L}\d]/u.test(q),'query')
   const found=db.prepare('SELECT path,line,symbol,words FROM terms WHERE terms MATCH ? ORDER BY rank LIMIT 100').all('"'+q+'"')
   for(const r of found.sort((a,b)=>Number(b.symbol.split(' ').includes(q))-Number(a.symbol.split(' ').includes(q)))){
    const row=rows.find(x=>x.rel===r.path)
    if(!row||hits.some(h=>h.file===row.rel&&h.line===r.line))continue
    const text=read(safe(dir,row.rel))
    requireOk(hash(text)===row.sha,'stale hit')
    const entry=records(text).find(x=>x[0]===r.line)
    if(!entry)continue
    hits.push({file:row.rel,line:r.line,sha:row.sha,quality:entry[1].split(' ').includes(q)?'symbol':'fts',terms:entry[2].slice(0,100)})
    if(hits.length>=limit)break
   }
  }
  const dependencies=db.prepare("SELECT path,deps FROM files WHERE deps!='[]' ORDER BY path LIMIT 5").all().map(row=>({file:row.path,refs:JSON.parse(row.deps).slice(0,5)}))
  return {revision,rebuild,dependencies,changed:changed.length,removed:removed.length,hits}
 }finally{db.close()}
}
