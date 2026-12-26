import fs from 'node:fs'
import {join,relative,sep,resolve,isAbsolute} from 'node:path'
import {randomUUID,createHash} from 'node:crypto'
import {spawnSync} from 'node:child_process'
export const root=resolve(import.meta.dirname,'../..')
export const component=relative(root,import.meta.dirname).split(sep).join('/')+'/'
export const hash=b=>createHash('sha256').update(b).digest('hex')
export function requireOk(value,message){if(!value)throw Error(message);return value}
export function safe(...parts){
 const target=resolve(root,...parts), rel=relative(root,target)
 requireOk(!isAbsolute(rel)&&!rel.startsWith('..'),'outside workspace')
 let p=root
 for(const name of rel.split(sep)){
  requireOk(!name.includes(':'),'stream')
  p=join(p,name)
  const st=fs.lstatSync(p,{throwIfNoEntry:false})
  if(st)requireOk(!st.isSymbolicLink()&&(st.isDirectory()||st.isFile()&&st.nlink===1),'link or special file')
 }
 return target
}
export const read=file=>fs.readFileSync(safe(file),'utf8')
export const json=file=>JSON.parse(read(file).replace(/^\uFEFF/,''))
export const exists=file=>fs.existsSync(safe(file))
export function atomic(file,data){
 file=safe(file)
 fs.mkdirSync(safe(file,'..'),{recursive:true})
 const tmp=file+'.'+randomUUID()
 fs.writeFileSync(tmp,typeof data==='string'?data:JSON.stringify(data,null,2),{flag:'wx'})
 fs.renameSync(tmp,file)
}
export function run(command,args,cwd=root,timeout=20000){
 const r=spawnSync(command,args,{cwd,timeout,windowsHide:true,encoding:'utf8',maxBuffer:262144})
 requireOk(r.status===0,'Command failed or timed out: '+command)
 return r.stdout.trim()
}
export function checkId(id){
 requireOk(typeof id==='string'&&/^[a-z][a-z0-9-]{2,30}$/.test(id)&&!/^(con|prn|aux|nul|com\d|lpt\d)$/.test(id),'project ID')
}
export const registry='runtime/registry',tools=registry+'/local-tools.json'
export function knowledge(code,term){
 const item=json(registry+'/modules.json').files.find(i=>i.module===code)
 requireOk(/^K\d\d$/.test(code)&&item&&item.file.startsWith('0')&&item.file.split('/').length===2&&item.file.includes('/'+code+'_'),'concept')
 const text=read(item.file)
 requireOk(hash(text)===item.sha256.toLowerCase(),'stale concept, run Foundation index')
 const lines=text.split(/\r?\n/)
 const pos=term?lines.findIndex(l=>l.toLowerCase().includes(term.toLowerCase())):0
 requireOk(pos>=0,'concept term not found')
 return {file:item.file,sha:item.sha256,line:pos+1,summary:lines[pos].slice(0,160)}
}
