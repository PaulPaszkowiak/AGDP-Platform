import {safe,hash,json,read,atomic,exists,requireOk,knowledge,registry,component} from './common.mjs'
const folder=registry+'/workspace-releases'
const ledger=registry+'/workspace-observations.json'
export const version='0.3.0'

export function base(){
 const components=Object.fromEntries(['skills.json','workspace.mjs','index.mjs','common.mjs','evolution.mjs','New-Workspace.ps1'].map(n=>[n,hash(read(component+n))]))
 return {schema:1,version,components,aliases:{}}
}
export const digest=value=>hash(JSON.stringify(value))
export function release(pin){
 const initial=base()
 if(pin===digest(initial))return initial
 requireOk(/^[a-f0-9]{64}$/.test(pin),'pin')
 const record=json(safe(folder,pin+'.json'))
 requireOk(digest(record)===pin&&record.parent&&record.schema===1&&digest(record.components)===digest(initial.components),'version or hash mismatch')
 return record
}
export function lookup(bundle,query,part=0){
 const match=bundle.aliases[query]
 if(!Object.hasOwn(bundle.aliases,query))return null
 requireOk(Number.isInteger(part)&&part>=0&&part<3,'alias part')
 const ref=knowledge(match.code,match.anchors[part])
 requireOk(ref.sha===match.sha,'review stale shared reference')
 return {...ref,quality:'reviewed-alias'}
}
// Only opaque project/query fingerprints and numeric costs leave a project.
export function observe(project,kind,query,bytes,ms){
 const data=exists(ledger)?json(ledger):{recent:[],candidates:{},calls:0}
 const key=hash(kind+'/'+query.toLowerCase())
 data.recent.push({key,project:hash(project),bytes,ms,at:Date.now()})
 data.recent=data.recent.slice(-20)
 data.calls++
 const rows=data.recent.filter(e=>e.key===key)
 if(!data.candidates[key]?.record&&rows.length>=(kind==='error'?2:3)){
  const old=data.candidates[key]
  data.candidates[key]={kind,count:rows.length,projects:new Set(rows.map(r=>r.project)).size,
   baselineBytes:rows.map(r=>r.bytes),first:old?.first??Date.now(),state:old?.state??'proposed'}
 }
 atomic(ledger,data)
}
export function pilot(pin,project,query){
 requireOk(/^[a-f0-9]{64}$/.test(pin),'pilot pin')
 const path=safe(folder,pin+'.json.pilot')
 const gate=json(path)
 requireOk(gate.passed||gate.project===hash(project),'pilot required')
 if(query===gate.alias&&!gate.passed)atomic(path,{...gate,passed:true})
}
export function review(){
 const data=exists(ledger)?json(ledger):{candidates:{},calls:0}
 const open=Object.entries(data.candidates).filter(([,v])=>v.state==='proposed')
 return {reviewDue:open.length>0&&(data.calls>=10||open.some(([,v])=>Date.now()-v.first>=604800000)),candidates:open.slice(-5)}
}
// L1 is deliberately limited to short, reviewed navigation aliases. No project
// content, executable payloads, roles, policy, budget or credential changes.
export function propose(current,request,apply,project){
 const allowed=['alias','code','anchors','costBytes','expectedUses','change','route']
 requireOk(Object.keys(request).every(k=>allowed.includes(k))&&request.change==='lookup','only lookup alias')
 const {alias,code,anchors,costBytes,expectedUses,route='lookup'}=request
 const skills=json(component+'skills.json')
 requireOk(['feature','fix','ui','lookup'].includes(route)&&!Object.hasOwn(skills.routes,alias)&&!Object.hasOwn(skills.modes,alias),'route scope')
 requireOk(/^[a-z]{3,24}$/.test(alias)&&!Object.hasOwn(current.aliases,alias)&&/^K\d{2}$/.test(code),'alias')
 const key=hash('search/'+alias),data=json(ledger),candidate=data.candidates[key]
 requireOk(candidate?.state==='proposed'&&candidate.count>=3,'missing candidate')
 requireOk(Number.isSafeInteger(costBytes)&&costBytes>=0&&Number.isSafeInteger(expectedUses)&&expectedUses>0&&expectedUses<=candidate.count,'cost')
 const ref=knowledge(code),source=read(ref.file),lines=source.split(/\r?\n/)
 requireOk(Array.isArray(anchors)&&anchors.length===3&&new Set(anchors).size===3,'three anchors')
 const results=anchors.map(term=>{
  requireOk(typeof term==='string'&&term.length>=3&&term.length<=40,'term')
  const rows=lines.flatMap((line,i)=>line.includes(term)?[i+1]:[])
  requireOk(rows.length===1,'ambiguous or missing evidence')
  return rows[0]
 })
 requireOk(new Set(results).size===3,'distinct tasks')
 const next={...current,parent:digest(current),version:'0.3.'+(Number(current.version.split('.')[2])+1),
  aliases:{...current.aliases,[alias]:{code,sha:ref.sha,anchors,route}}}
 const tests=results.map((line,i)=>{
  const hit=lookup(next,alias,i)
  requireOk(hit.file===ref.file&&hit.line===line&&hit.summary.includes(anchors[i]),'wrong result')
  return {line,before:Buffer.byteLength(source),after:Buffer.byteLength(JSON.stringify(hit))}
 })
 const total=k=>tests.reduce((v,t)=>v+t[k],0)
 const saved=1-total('after')/total('before')
 const net=(total('before')-total('after'))/3*expectedUses-costBytes
 const record={key,tests,unit:'UTF8 bytes vs reading full concept, not provider tokens',saved,net,costBytes,expectedUses,
  pilot:hash(project),pin:digest(next),rollback:next.parent,version:next.version,change:'add alias '+alias+' to '+code+' and route '+route,scope:'local only'}
 requireOk(saved>=0.15&&net>0,'benchmark rejected')
 if(apply){
  requireOk(apply===digest(record),'review the exact plan first')
  const file=safe(folder,record.pin+'.json')
  if(exists(file))requireOk(digest(json(file))===record.pin,'release conflict')
  atomic(file,next)
  atomic(file+'.pilot',{project:hash(project),alias,passed:false})
  data.candidates[key]={...candidate,state:'reviewed',record}
  atomic(ledger,data)
 }
 return {...record,review:digest(record),applied:Boolean(apply)}
}
