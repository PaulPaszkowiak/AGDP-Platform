[CmdletBinding()]
param([Parameter(Mandatory)][ValidatePattern('^[a-z][a-z0-9-]{2,30}$')][string]$Id,[switch]$Apply)
$ErrorActionPreference='Stop'
if($Id -cnotmatch '^[a-z][a-z0-9-]{2,30}$' -or $Id -match '^(con|prn|aux|nul|com\d|lpt\d)$'){throw "ID"}
$base=Join-Path (Split-Path $PSScriptRoot) runtime
$projects="$base/projects"
$path="$projects/$Id"
$stage="$projects/.pending-$Id"
foreach($p in $base,$projects,$path,$stage){
    if((Test-Path $p) -and (Get-Item -Force $p).LinkType){throw 'Link'}
}
$plan=[ordered]@{projectId=$Id;path="runtime/projects/$Id";template='0.1.0';sdk='10.0.405';engine='4.8.0';remote=$false;ports=@();db="user://$Id.json";action='create'}
if(Test-Path $path){
    $manifest="$path/GameSpec.json"
    if(!(Test-Path $manifest) -or (Get-Item $manifest).LinkType -or (Get-Content $manifest -Raw|ConvertFrom-Json).projectId -cne $Id){throw 'Conflict'}
    $plan.action='unchanged'
    return [pscustomobject]$plan
}
$source=Join-Path $PSScriptRoot Template
$files=[ordered]@{}
foreach($file in '.gitignore','.gitattributes','global.json','NuGet.Config','Smoke.csproj','Smoke.sln','project.godot','Smoke.tscn','Client/Smoke.cs','Shared/Rules.cs','Tests/Check.ps1'){
    $src=Get-Item -Force -LiteralPath "$source/$file"
    if($src.LinkType -or (Get-Item $src.DirectoryName).LinkType){throw 'Link'}
    $files[$file]=[IO.File]::ReadAllText($src.FullName).Replace('__ID__',$Id)
}
$files['GameSpec.json']=[ordered]@{projectId=$Id;name=$Id;genre='technical fixture';scope='offline smoke';platform='Windows x64';multiplayer=$false;assets=@();template=$plan.template;engine=$plan.engine;sdk=$plan.sdk;budgetEUR=0;visibility='local';acceptance='Tests/Check.ps1'}|ConvertTo-Json
$files['Assets/licenses.json']=$files['Errors.json']='[]'
$files['Docs/ReleaseManifest.example.json']='{"release":null,"sha256":null,"approved":false}'
$files['settings.example.json']='{"network":false}'
$files['AGENTS.md']='Offline fixture only. No publishing or external assets.'
$files['INDEX.md']="# $Id · Client/Smoke.cs · Shared/Rules.cs · Tests/Check.ps1"
$dirs='Client','Shared','Tests','Assets','Docs'
if(Test-Path $stage){
    $plan.action='resume'
    foreach($d in @('')+$dirs){
        if(!(Test-Path "$stage/$d")){continue}
        foreach($entry in Get-ChildItem "$stage/$d" -Force){
            if($entry.LinkType){throw 'Link'}
            if($entry.PSIsContainer){
                if($d -or $entry.Name -notin $dirs){throw 'Conflict'}
                continue
            }
            $key=if($d){"$d/$($entry.Name)"}else{$entry.Name}
            if(!$files.Contains($key) -or [IO.File]::ReadAllText($entry.FullName) -cne $files[$key]){throw 'Conflict'}
        }
    }
}
if(!$Apply){return [pscustomobject]$plan}
[void][IO.Directory]::CreateDirectory($projects)
$guard=[IO.File]::Open("$base/registry/projects.lock",'OpenOrCreate','Write','None')
try{
    foreach($d in $dirs){[void][IO.Directory]::CreateDirectory("$stage/$d")}
    foreach($key in $files.Keys){
        if(!(Test-Path -LiteralPath "$stage/$key")){
            $writer=[IO.StreamWriter]::new([IO.File]::Open("$stage/$key",'CreateNew','Write','None'))
            try{$writer.Write($files[$key])}finally{$writer.Dispose()}
        }
    }
    [IO.Directory]::Move($stage,$path)
    $plan.action='created'
    [pscustomobject]$plan
}finally{$guard.Dispose()}
