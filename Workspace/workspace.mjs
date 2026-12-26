import fs from 'node:fs'
import {performance} from 'node:perf_hooks'
import {safe,hash,json,read,atomic,exists,requireOk,knowledge,registry,tools,checkId,run,root,component} from './common.mjs'
import {files,search} from './index.mjs'
import {base,digest,lookup,observe,propose,release,review,pilot} from './evolution.mjs'
const [cmd,id,arg,option,approval]=process.argv.slice(2)
const started=performance.now()
const entry=component+'workspace.mjs'
const catalog=json(component+'skills.json')
const now=()=>new Date().toISOString()
const initial=digest(base())
function validate(){
 const state=json('runtime/BOOTSTRAP_STATE.json')
 requireOk(state.workspacePath===root&&/^runtime\/checkpoints\/[\w-]+\.json$/.test(state.currentCheckpoint)&&
 hash(read(state.currentCheckpoint))===hash(read('runtime/BOOTSTRAP_STATE.json')),'checkpoint drift')
 return state
}
function registered(id){
 const list=json(registry+'/projects.json').filter(p=>p.projectId===id)
 requireOk(list.length===1&&list[0].spec==='runtime/projects/'+id+'/GameSpec.json','registry')
 const spec=json(list[0].spec)
 requireOk(spec.projectId===id&&spec.template==='0.2.0-candidate'&&spec.visibility==='local'&&spec.budgetEUR===0,'incompatible template')
 return spec
}
function hooks(id,online){
 const call='node '+entry+' '
 return {
  'AGENTS.md':'\n\n<!-- AGDP workspace 1 -->\nFrom the AGDP root read AGENTS.md first. Run '+call+'resume '+id+
   ' before work. Use '+call+'context '+id+' feature Step for a scoped task. See '+component+'README.md. Use context before edits, finish after tests. Follow K03, K04, K05, K08, K15 and K17–22 on demand. Follow the pinned platform. Never share game content. Stop on pause, drift or missing approvals.\n',
  'INDEX.md':'\n\n<!-- AGDP workspace 1 -->\nArchitecture: Docs/Architecture.md · decisions: Docs/Decisions.md · platform: Workspace.json · local task: Docs/Task.json · skills: '+component+'skills.json · tools: runtime/registry/local-tools.json\n',
  'Docs/Architecture.md':'# '+id+'\n\nClient/Game.cs → Shared/Rules.cs. '+(online?'Server/ is planned, offline until reviewed.':'Offline. No server.')+
   '\n\nUse GameSpec.json for goals and acceptance. Register features and module aliases here. See K01, K07, K08, K10 and K15 via the central index.\n',
  'Docs/Decisions.md':'# ADRs\n\nID | revision | decision | reason | alternatives | status | evidence\n',
  'Docs/Dependencies.json':JSON.stringify({sdk:'global.json',engine:'GameSpec.json',assets:'Assets/licenses.json',additional:[]})
 }
}
function prevPaused(task){return exists(task)&&json(task).paused}
function main(){
 checkId(id)
 const state=validate()
 const dir=safe('runtime/projects',id),file=n=>safe(dir,n)
 const pinfile=file('Workspace.json'),task=file('Docs/Task.json'),journal=registry+'/workspace-'+id+'.json'
 const pending=exists(journal)?json(journal):null
 const pinned=exists(pinfile)?json(pinfile):null
 if(pinned)requireOk(pinned.project===id&&pinned.schema===1,'pin identity')
 const bundle=release(pinned?.pin??initial)
 const budget={maxBytes:6000,reserve:0.2,metric:'UTF8 proxy',quota:'unknown',newEUR:0}
 const paused=state.status==='paused'||process.argv.slice(4).includes('--quota')
 if(paused){
  if(pinned&&exists(task))atomic(task,{...json(task),paused:true,next:'Review quota and resume explicitly'})
  return {status:'paused',allowNewRequest:false}
 }
 if(cmd==='plan'){
  if(pinned){
   registered(id)
   requireOk(pinned.entry===entry&&pinned.version===bundle.version,'use pinned entry')
  }
  return {action:pending?'resume':pinned?'unchanged':exists(dir)?'adopt':'create',pin:digest(bundle),version:bundle.version,
   tools,smoke:'Tests/Check.ps1',network:false,shared:entry}
 }
 if(cmd==='begin'){
  requireOk(/^[A-F0-9]{64}$/.test(arg)&&(!pending?(!pinned&&!exists(dir)):pending.digest===arg&&pending.kind==='create'),'creation conflict')
  if(!pending)atomic(journal,{kind:'create',digest:arg,at:now()})
  return {status:'prepared'}
 }
 if(pinned)requireOk(pinned.entry===entry&&pinned.version===bundle.version,'use pinned entry')
 const spec=registered(id)
 const specHash=hash(read(file('GameSpec.json')))
 const meta=()=>({specHash,revision:digest(files(dir)),pin:digest(bundle),template:spec.template,tool:entry})
 const stamp=(action,next,evidence={})=>({id,action,at:now(),next,budget,...meta(),evidence})
 if(cmd==='initialize'||cmd==='adopt'){
  const creation=cmd==='initialize'
  if(creation)requireOk(pending?.kind==='create'&&pending.digest===arg,'creation journal')
  else requireOk((!pinned||pending?.kind==='adopt')&&(!pending||pending.kind==='adopt'),'already pinned')
  requireOk(pending?.kind==='adopt'||creation||!exists(task),'existing task')
  if(!creation&&pending)requireOk(pending.specHash===specHash,'changed spec')
  const template=hooks(id,spec.multiplayer)
  const before={},after={}
  for(const [name,value] of Object.entries(template)){
   const f=file(name),old=exists(f)?read(f):null
   before[name]=old
   if(name.includes('/'))requireOk(old===null||pending&&old===value,'existing document')
   else requireOk(old!==null&&(!old.includes('<!-- AGDP workspace')||pending&&old.endsWith(value)),'hook conflict')
   after[name]=name.includes('/')?value:old.endsWith(value)?old:old+value
  }
  const plan={id,action:'adopt',files:Object.keys(template),from:digest(before),to:initial,specHash}
  if(!creation&&!arg)return {...plan,review:digest(plan)}
  if(!creation){
   requireOk(arg===(pending?.digest??digest(plan)),'review adoption first')
   if(!pending){
    requireOk(!exists(file('.cache/adoption-backup.json')),'existing backup')
    atomic(file('.cache/adoption-backup.json'),{before,after:digest(after)})
    atomic(journal,{kind:'adopt',digest:arg,after:digest(after),specHash})
   }
   else requireOk(pending.after===digest(after),'changed during adoption')
  }
  if(creation){
   // Never execute modified generated test scripts on recovery.
   for(const name of ['Check.ps1','Assets.ps1']){
    const source='runtime/tasks/GameReady/'
    let expected=name==='Assets.ps1'?read(source+name):read(source+'Template/Tests/'+name)
      .replaceAll('__ID__',id).replaceAll('Smoke',id)
      .replace('--quit-after 60','--quit-after 60 -- --self-test')
      .replace('Set-Location $project','Set-Location $project\r\n& ./Tests/Assets.ps1')
    requireOk(read(file('Tests/'+name))===expected,'modified smoke test')
   }
   const output=run('pwsh',['-NoProfile','-File',file('Tests/Check.ps1')],root,120000)
   requireOk(output.endsWith(id+' PASS')&&/[A-F0-9]{64}/.test(output),'smoke')
  }
  for(const [name,value] of Object.entries(after))if(before[name]!==value)atomic(file(name),value)
  const index=search(dir)

  atomic(task,stamp('created','Read GameSpec and plan acceptance',{smoke:creation?'PASS':'not run',revision:index.revision}))
  atomic(pinfile,{schema:1,project:id,pin:initial,version:bundle.version,previous:null,entry,tools})
  fs.unlinkSync(safe(journal))
  return {status:'ready',id,pin:initial,smoke:creation?'PASS':'not run',revision:index.revision}
 }
 requireOk(pinned&&!pending,'workspace needs setup or recovery')
 if(prevPaused(task)&&cmd!=='resume')throw Error('paused')
 if(cmd==='upgrade'||cmd==='rollback'){
  const target=cmd==='rollback'?pinned.previous:arg
  requireOk(target&&target!==pinned.pin,'no version change')
  const next=release(target)
  requireOk(cmd==='rollback'?bundle.parent===target:next.parent===pinned.pin,'incompatible lineage')
  for(const alias of Object.keys(next.aliases))lookup(next,alias)
  if(cmd==='upgrade')pilot(target,id)
  const diff={id,cmd,...meta(),target,version:next.version,changes:'Workspace.json only',aliases:Object.keys(next.aliases)}
  const ticket=digest(diff)
  const accept=cmd==='rollback'?arg:option
  if(!accept)return {...diff,review:ticket}
  requireOk(accept===ticket,'stale review')
  const old=read(pinfile)
  const pack=search(dir)
  requireOk(pack.revision===diff.revision&&read(pinfile)===old,'workspace changed')
  atomic(file('.cache/pin-'+pinned.pin+'.json'),pinned)
  atomic(pinfile,{...pinned,pin:target,previous:cmd==='rollback'?(next.parent??null):pinned.pin,version:next.version})
  atomic(task,{...stamp(cmd,'Check project-specific tests'),pin:target})
  return {...diff,status:'applied'}
 }
 if(cmd==='review')return review()
 if(cmd==='propose'){
  requireOk(/^[a-z][a-z0-9-]{2,30}$/.test(arg),'proposal id')
  return propose(bundle,json(safe(registry,'proposals',arg+'.json')),option,id)
 }

 const prev=exists(task)?json(task):null
 if(cmd==='resume'){
  const live=meta()
  const changed=!prev||Object.keys(live).some(k=>prev[k]!==live[k])
  if(arg==='--ack'&&prev)atomic(task,{...prev,paused:false,next:'Reopen task'})
  return {status:changed?'review-drift':prev.paused&&arg!=='--ack'?'paused':'ready',live,checkpoint:prev}
 }
 requireOk(!prev?.paused,'paused')
 if(cmd==='finish'){
  requireOk(prev?.action==='context'&&/^[a-zA-Z0-9_-]{2,48}$/.test(arg),'task or evidence')
  const report=file('Docs/'+arg+'.md')
  const evidence={path:'Docs/'+arg+'.md',sha:hash(read(report))}
  const record=stamp('finished','Review evidence and next task',evidence)
  atomic(task,record)
  observe(id,'finish',prev.route,prev.bytes,Date.now()-Date.parse(prev.at))
  return {status:'recorded',evidence,reviewDue:review().reviewDue}
 }
 if(cmd==='error'){
  requireOk(/^[a-zA-Z0-9_-]{1,32}$/.test(arg)&&/^(CS|NETSDK|MSB|NU)\d{4}$/.test(option),'diagnostic')
  const key=hash(arg+'/'+spec.sdk+'/'+option).toUpperCase()
  const err=json(registry+'/errors.json')[key]
  const trusted=err?.status==='verified'&&err.moduleId===arg&&err.affectedVersions.includes(spec.sdk)&&err.evidenceRefs?.length>0
  observe(id,'error',key,0,performance.now()-started)
  return {key,verified:Boolean(trusted),reference:trusted?err.solutionRef:null}
 }
 if(cmd==='index')return search(dir)
 if(cmd==='catalog'){
  return {version:bundle.version,routes:catalog.routes,skills:Object.keys(catalog.modes),aliases:Object.keys(bundle.aliases).slice(0,20),tools:json(tools).map(t=>[t.toolId,t.version,t.invocation]).slice(0,12),knowledge:registry+'/modules.json',errors:registry+'/errors.json'}
 }
 const shortcut=Object.hasOwn(bundle.aliases,arg)
 const route=shortcut?bundle.aliases[arg].route:arg
 requireOk(cmd==='context'&&Object.hasOwn({...catalog.modes,...catalog.routes},route),'route')
 const modes=Object.hasOwn(catalog.routes,route)?catalog.routes[route]:[route]
 const skills=modes.map(key=>{
  const [role,trigger,exclude,input,refs,output,tool]=catalog.modes[key]
  return {role,trigger,exclude,input,refs,output,tool:tool.replace('Platform/Workspace/',component)}
 })
 const query=option??(shortcut?arg:'')
 const concept=/^K\d\d$/.test(query)
 const term=approval==='--full'?null:approval
 if(term)requireOk(/^[\p{L}\d _-]{1,40}$/u.test(term),'term')
 const central=concept?knowledge(query,term):lookup(bundle,query,Number(term??0))
 const idx=search(dir,central?'':query)
 const centralTools=json(tools).filter(t=>/godot|dotnet/.test(t.toolId)&&modes.includes('test')).map(t=>[t.toolId,t.version])
 const refs=[...new Set(skills.flatMap(s=>s.refs.split(' ')))]
 const hits=central?[central]:idx.hits
 if(shortcut&&query!==arg)hits.splice(0,0,lookup(bundle,arg))
 hits.splice(5)
 const pack={id,task:hash([id,arg,query,idx.revision].join('/')).slice(0,16),route:arg,
  goal:'GameSpec.json#concept',acceptance:'GameSpec.json#acceptance',constraints:'AGENTS.md',architecture:'Docs/Architecture.md',
  tools,centralTools,skills,concepts:refs.slice(0,5).map(code=>knowledge(code).file),
  hits,revision:idx.revision,pin:pinned.pin,budget,scope:'single writer, local',fallback:!hits.length?'refine by module or term':null}
 const bytes=Buffer.byteLength(JSON.stringify(pack))
 requireOk(bytes<=budget.maxBytes*(1-budget.reserve),'context limit')
 const repeated=prev?.resultHash===digest(pack)

 const record={...stamp('context','Verify source hashes before editing'),task:pack.task,route:arg,resultHash:digest(pack),bytes}
 atomic(task,record)
 if(shortcut)pilot(pinned.pin,id,arg)
 else if(central&&!concept&&bundle.aliases[query].route==='lookup')pilot(pinned.pin,id,query)
 observe(id,query?'search':'route',query||arg,bytes,Math.round(performance.now()-started))
 return repeated&&!process.argv.includes('--full')?{unchanged:true,task:pack.task,revision:idx.revision,reload:'--full'}:pack
}
let lock,fd
try{
 checkId(id)
 if(cmd!=='plan'){
  lock=safe(registry,'workspace-writer.lock')
  fd=fs.openSync(lock,'wx')
  fs.writeSync(fd,String(process.pid))
 }
 console.log(JSON.stringify(main()))
}catch(e){
 console.error(JSON.stringify({status:'blocked',reason:e.code??(e.constructor===Error?e.message:'invalid input'),tool:'workspace'}))
 process.exitCode=1
}finally{
 if(fd!==undefined){fs.closeSync(fd);fs.unlinkSync(lock)}
}
