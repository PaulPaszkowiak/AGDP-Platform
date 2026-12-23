$ErrorActionPreference='Stop'
$PSNativeCommandUseErrorActionPreference=$true
$project=Split-Path $PSScriptRoot
$runtime=Split-Path (Split-Path $project)
Set-Location $project
$env:DOTNET_ROOT=$env:DOTNET_ROOT_X64="$runtime/tools/dotnet-10.0.405"
$env:PATH="$env:DOTNET_ROOT;$env:PATH"
$env:DOTNET_CLI_HOME=$env:APPDATA=$env:LOCALAPPDATA="$project/.cache/home"
$env:NUGET_PACKAGES="$project/.cache/packages"
$env:DOTNET_CLI_TELEMETRY_OPTOUT='1'
$env:DOTNET_GENERATE_ASPNET_CERTIFICATE='false'
$env:DOTNET_ADD_GLOBAL_TOOLS_TO_PATH='false'
$env:DOTNET_CLI_WORKLOAD_UPDATE_NOTIFY_DISABLE='true'
$env:DOTNET_NOLOGO='1'
& "$env:DOTNET_ROOT/dotnet.exe" build Smoke.sln --disable-build-servers -v:q
$godot="$runtime/tools/Godot_v4.8-stable_mono_win64/Godot_v4.8-stable_mono_win64_console.exe"
$proc=Start-Process -FilePath $godot -ArgumentList '--headless --path . --quit-after 60' -WorkingDirectory $project -NoNewWindow -PassThru -RedirectStandardOutput "$project/.cache/output.log" -RedirectStandardError "$project/.cache/error.log"
if(!$proc.WaitForExit(30000)){throw 'Godot timeout'}
if($proc.ExitCode -ne 0 -or !(Select-String -Path .cache/output.log -Pattern '^__ID__ PASS ' -Quiet)){throw 'Godot failed'}
if((Get-Item .cache/error.log).Length){throw 'Godot diagnostics require review'}
(Get-FileHash .godot/mono/temp/bin/Debug/Smoke.dll).Hash
'__ID__ PASS'
