$ErrorActionPreference='Stop'
$PSNativeCommandUseErrorActionPreference=$true
$root=Split-Path (Split-Path $PSScriptRoot)
Set-Location $root
$lock=[IO.File]::Open("$root/runtime/bootstrap.lock",'Open','Write','None')
try{
 $tag='ws-'+[guid]::NewGuid().ToString('N').Substring(0,8)
 $lab=[IO.Path]::GetFullPath("$root/runtime/tasks/$tag")
 $ids=@("$tag-a","$tag-b")
 $reg="$root/runtime/registry/projects.json"
 $bytes=[IO.File]::ReadAllBytes($reg)
 $orig=ConvertFrom-Json -InputObject ([IO.File]::ReadAllText($reg)) -NoEnumerate
 $baseline=ConvertTo-Json -InputObject $orig -Depth 20 -Compress
 $component=[IO.Path]::GetRelativePath($root,$PSScriptRoot).Replace('\','/')
 $gen="$PSScriptRoot/New-Workspace.ps1"
 $cli="$PSScriptRoot/workspace.mjs"
 if($orig|Where-Object projectId -In $ids){$baseline=$null;throw "fixture collision"}
 if(Test-Path $lab){throw 'lab collision'}
 foreach($d in $component,'runtime/projects','runtime/registry/proposals','runtime/checkpoints'){
  [void][IO.Directory]::CreateDirectory("$lab/$d")
 }
 Write-Output $tag
 foreach($id in $ids){
  $spec=@{projectId=$id;name='Synthetic';genre='Test';concept='Offline test fixture';data='Synthetic';acceptance='Smoke';platform='Windows x64';multiplayer=($id -eq $ids[1]);visibility='local';budgetEUR=0}
  $plan=& $gen -Spec $spec
  if($plan.workspace.action -ne 'create' -or (Test-Path "$root/runtime/projects/$id")){throw 'Dry-run'}
  if($spec.multiplayer){
   $digest=[Convert]::ToHexString([Security.Cryptography.SHA256]::HashData([Text.Encoding]::UTF8.GetBytes((ConvertTo-Json $plan.spec -Depth 8 -Compress))))
   node $cli begin $id $digest
   & ./runtime/tasks/GameReady/New-Project.ps1 -Spec $spec -Apply|Out-Null
  }
  $result=& $gen -Spec $spec -Apply
  if($result.workspace.smoke -ne 'PASS'){throw 'smoke'}
  if((& $gen -Spec $spec -Apply).workspace.action -ne 'unchanged'){throw 'repeat'}
  Write-Output "$id build, headless, resume, repeat PASS"
 }
}finally{
 try{
  if($baseline -and $lab -and (Test-Path $lab)){
   $guard=[IO.File]::Open("$root/runtime/registry/projects.lock",'OpenOrCreate','Write','None')
   try{
    $current=Get-Content $reg -Raw|ConvertFrom-Json
    $others=@($current|Where-Object projectId -NotIn $ids)
    if((ConvertTo-Json -InputObject $others -Depth 20 -Compress) -cne $baseline){throw 'Other changes. Keep projects for review.'}
    $tests=@($current|Where-Object projectId -In $ids)
    foreach($item in $tests){
     $id=$item.projectId
     $path="$root/runtime/projects/$id"
     if((Get-Content "$path/GameSpec.json" -Raw|ConvertFrom-Json).concept -ne 'Offline test fixture'){throw 'scope'}
     [IO.Directory]::Move($path,"$lab/runtime/projects/$id")
    }
    if($tests.Count){
     [IO.File]::WriteAllBytes("$lab/registry.tmp",$bytes)
     [IO.File]::Move("$lab/registry.tmp",$reg,$true)
    }
    ConvertTo-Json -InputObject $tests -Depth 10|Set-Content "$lab/runtime/registry/projects.json"
   }finally{$guard.Dispose()}
  }
 }finally{$lock.Dispose()}
}
Copy-Item "$PSScriptRoot/*.mjs","$PSScriptRoot/skills.json","$PSScriptRoot/New-Workspace.ps1" "$lab/$component"
Copy-Item runtime/registry/modules.json,runtime/registry/errors.json,runtime/registry/local-tools.json "$lab/runtime/registry"
foreach($m in (Get-Content runtime/registry/modules.json -Raw|ConvertFrom-Json).files){
 if($m.module -match '^K\d\d$'){
  [void][IO.Directory]::CreateDirectory((Split-Path "$lab/$($m.file)"))
  Copy-Item $m.file "$lab/$($m.file)"
 }
}
@{workspacePath=$lab;currentCheckpoint='runtime/checkpoints/test.json';status='running'}|ConvertTo-Json|Set-Content "$lab/runtime/BOOTSTRAP_STATE.json"
Copy-Item "$lab/runtime/BOOTSTRAP_STATE.json" "$lab/runtime/checkpoints/test.json"
node "$lab/$component/test.mjs" $ids[0] $ids[1]
