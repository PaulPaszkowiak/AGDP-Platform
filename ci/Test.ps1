$ErrorActionPreference='Stop'
$PSNativeCommandUseErrorActionPreference=$true
$src=Split-Path $PSScriptRoot
$work=if($env:GITHUB_ACTIONS -eq 'true'){$env:RUNNER_TEMP}else{Join-Path (Split-Path $src) 'runtime/tasks'}
$case=Join-Path $work "ci-$([guid]::NewGuid())"
$dir=Join-Path $case Platform
foreach($sub in 'Platform','runtime/registry','runtime/checkpoints','00_Projekt','01_Fundament','02_KI_Effizienz','03_Entwicklung','04_Betrieb','05_Evolution','06_Bootstrap/Prompts','Protocol'){
    [void][IO.Directory]::CreateDirectory("$case/$sub")
}
Copy-Item "$src/*.ps1" $dir
Copy-Item "$src/Template" $dir -Recurse -Force
@{workspacePath=$case;currentCheckpoint='runtime/checkpoints/test.json';taskId='ci';status='running'}|ConvertTo-Json|Set-Content "$case/runtime/BOOTSTRAP_STATE.json"
Copy-Item "$case/runtime/BOOTSTRAP_STATE.json" "$case/runtime/checkpoints/test.json"
'[]'|Set-Content "$case/runtime/registry/baseline.json"
1..32|ForEach-Object {$id='K{0:d2}' -f $_;Set-Content "$case/01_Fundament/${id}_Test.md" "# $id"}
Set-Content "$case/06_Bootstrap/Prompts/P04_Test.md" '# P04'
& "$dir/Test-Foundation.ps1"
& "$dir/Test-Tools.ps1"
foreach($id in 'probe-a','probe-b'){
    if((& "$dir/New-Project.ps1" $id).action -ne 'create'){throw 'dry run'}
    if((& "$dir/New-Project.ps1" $id -Apply).action -ne 'created'){throw 'generate'}
    foreach($dot in '.gitignore','.gitattributes'){if(!(Test-Path -LiteralPath "$case/runtime/projects/$id/$dot")){throw 'Missing Git metadata'}}
    if((& "$dir/New-Project.ps1" $id -Apply).action -ne 'unchanged'){throw 'duplicate'}
}
Copy-Item "$src/Loopback.cs","$src/Template/Shared/Rules.cs" "$case/Protocol"
Set-Content "$case/Protocol/NuGet.Config" '<configuration><packageSources><clear/></packageSources></configuration>'
Set-Content "$case/Protocol/Protocol.csproj" '<Project Sdk="Microsoft.NET.Sdk"><PropertyGroup><TargetFramework>net10.0</TargetFramework><OutputType>Exe</OutputType></PropertyGroup></Project>'
# Reserved Windows names must fail on Linux runners too.
foreach($invalidId in 'con','aux','com1'){
    $rejected=$false
    try { & "$dir/New-Project.ps1" $invalidId | Out-Null }
    catch { $rejected=$_.Exception.Message -eq 'ID' }
    if(!$rejected){throw 'Reserved name accepted'}
}
Push-Location "$case/Protocol"
try{
    dotnet build -c Release --disable-build-servers -v:q
    dotnet bin/Release/net10.0/Protocol.dll
}finally{Pop-Location}
node "$PSScriptRoot/Workspace.mjs"
'PASS CI'
