// Standalone exercise of the workspace layer in a clean public checkout.
// The Windows generator and Godot smoke test are run separately on the host.
import {copyFileSync, mkdirSync, mkdtempSync, realpathSync, renameSync, writeFileSync} from 'node:fs'
import {join, basename} from 'node:path'
import {tmpdir} from 'node:os'
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'

const temp=process.env.GITHUB_ACTIONS==='true'?tmpdir():join(import.meta.dirname,'../../runtime/tasks')
mkdirSync(temp,{recursive:true})
const root=realpathSync(mkdtempSync(join(temp,'ws-')))
const tag=basename(root).toLowerCase()
// Project IDs must be lowercase. Place both fixtures under a matching root.
const lab=join(root,tag)
const src=join(import.meta.dirname,'..','Workspace')
const cli=join(lab,'Platform/Workspace/workspace.mjs')
const sha=text=>createHash('sha256').update(text).digest('hex')
const write=(name,value)=>{
 const path=join(lab,name)
 mkdirSync(join(path,'..'),{recursive:true})
 writeFileSync(path,typeof value==='string'?value:JSON.stringify(value))
}
const run=(file,...args)=>execFileSync(process.execPath,[file,...args],{cwd:lab,encoding:'utf8',timeout:90000})
mkdirSync(join(lab,'Platform/Workspace'),{recursive:true})
for(const name of ['skills.json','New-Workspace.ps1','common.mjs','index.mjs','evolution.mjs','workspace.mjs','test.mjs']){
 copyFileSync(join(src,name),join(lab,'Platform/Workspace',name))
}
const state={workspacePath:lab,currentCheckpoint:'runtime/checkpoints/test.json',status:'running'}
write('runtime/BOOTSTRAP_STATE.json',state)
write(state.currentCheckpoint,state)
write('runtime/registry/local-tools.json',[])
write('runtime/registry/errors.json',{[sha('Fixture/10.0.405/CS1002').toUpperCase()]:{
 status:'verified',moduleId:'Fixture',affectedVersions:['10.0.405'],evidenceRefs:['fixture'],solutionRef:'fixture'
}})
const files=Array.from({length:22},(_,i)=>{
 const module='K'+String(i+1).padStart(2,'0')
 const file='01_Test/'+module+'_Fixture.md'
 const text=['# '+module,'Persistentes Gedächtnis',...Array(15).fill('Synthetic reference for scoped index and retrieval tests.'),
  '## Fehlergedächtnis','## Pflege'].join('\n')
 write(file,text)
 return {module,file,sha256:sha(text)}
})
write('runtime/registry/modules.json',{files})
const ids=[tag+'-a',tag+'-b']
write('runtime/registry/projects.json',ids.map(projectId=>({projectId,spec:'runtime/projects/'+projectId+'/GameSpec.json'})))
for(const id of ids){
 const dir='runtime/projects/'+id+'/'
 write(dir+'GameSpec.json',{projectId:id,template:'0.2.0-candidate',visibility:'local',budgetEUR:0,sdk:'10.0.405',multiplayer:id===ids[1]})
 write(dir+'AGENTS.md','Fixture only')
 write(dir+'INDEX.md','Fixture')
 write(dir+'Client/Game.cs','class Game {}')
 write(dir+'Shared/Rules.cs','class Rules { public static int Step(int n) => n; }')
 const plan=JSON.parse(run(cli,'adopt',id))
 run(cli,'adopt',id,plan.review)
 // Preserve setup evidence separately. The suite rehearses another adoption.
 renameSync(join(lab,dir,'.cache/adoption-backup.json'),join(lab,id+'-initial-backup.json'))
}
process.stdout.write(run(join(lab,'Platform/Workspace/test.mjs'),...ids))
