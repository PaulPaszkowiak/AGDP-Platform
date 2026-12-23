[CmdletBinding()]
param([ValidateSet("status","index","find","resume","event","review")]$Action="status",
 [string]$Query,[switch]$QuotaWarning,[ValidateRange(1,60000)][int]$TimeoutMs=10000)
$ErrorActionPreference="Stop"
$watch=[Diagnostics.Stopwatch]::StartNew()
$root=Split-Path $PSScriptRoot
$runtime=Join-Path $root runtime
function Read-Record($path){Get-Content -LiteralPath $path -Raw | ConvertFrom-Json}
function Write-Record($path,$value){
    $temp="$path.$([Guid]::NewGuid()).tmp"
    [IO.File]::WriteAllText($temp,(ConvertTo-Json -InputObject $value -Depth 15))
    [IO.File]::Move($temp,$path,$true)
}
function Assert-Time {if($watch.ElapsedMilliseconds -ge $TimeoutMs){throw "Timeout"}}
$state=Read-Record "$runtime/BOOTSTRAP_STATE.json"
if($state.workspacePath -ne $root -or $state.currentCheckpoint -notmatch '^runtime/checkpoints/[\w-]+\.json$'){throw "Workspace"}
$checkpoint=Join-Path $root $state.currentCheckpoint
if((Get-FileHash $checkpoint).Hash -ne (Get-FileHash "$runtime/BOOTSTRAP_STATE.json").Hash){throw "Checkpoint"}
if($QuotaWarning -or $state.status -eq "paused"){
    return [pscustomobject]@{status="paused";allowNewRequest=$false;checkpoint=$state.currentCheckpoint}
}
if($Action -eq "status"){
    return $state | Select-Object taskId,status,activePhase,currentCheckpoint,blockedReasons,budget,nextAction
}
$cache="$runtime/registry/modules.json"
$mutex=[IO.File]::Open("$runtime/registry/index.lock","OpenOrCreate","Write","None")
try {
if($Action -in "event","review"){
    $log="$runtime/metrics/local.json"
    $events=if(Test-Path $log){Read-Record $log}
    if($Action -eq "event"){
        if($Query -notin "build","find","resume"){throw "Unknown metric"}
        $entry=[pscustomobject]@{eventId=[guid]::NewGuid().ToString();taskId=$state.taskId;taskClass=$Query;timestamp=[datetime]::UtcNow.ToString("o");metric="calls";value=1;unit="call";evidenceType="exact";revision="0.1.0"}
        Write-Record $log @(@($events)+$entry|Where-Object {$_}|Select-Object -Last 20)
        return $entry
    }
    return $events|Group-Object taskClass|Where-Object Count -ge 3|Select-Object Name,Count
}
if($Action -eq "find" -and ($Query -notmatch '^[\p{L}0-9._ -]{2,64}$' -or $Query.Contains(".."))){throw "Query"}
$previous=@{}
if(Test-Path $cache){
    try{foreach($item in (Read-Record $cache).files){$previous[$item.file]=$item.sha256}}catch{$previous=@{}}
}
$changed=0
$files=@(foreach($dir in @('00_Projekt','01_Fundament','02_KI_Effizienz','03_Entwicklung','04_Betrieb','05_Evolution','06_Bootstrap','06_Bootstrap/Prompts','Platform')){
    Assert-Time
    $folder=Join-Path $root $dir
    if((Get-Item $folder).LinkType){throw 'Link'}
    foreach($file in Get-ChildItem -LiteralPath $folder -File|Sort-Object Name){
        if($file.LinkType -or $file.Name -notmatch '^((K|P)\d\d_\w+|INDEX|REQUIREMENTS|MASTER_PROMPT|SETUP_PLAN|AGENTS|Foundation|Test-Foundation|Registry|Errors|New-Project|Test-Tools)\.(md|ps1|json)$'){continue}
        $path="$dir/$($file.Name)"
        $hash=(Get-FileHash -LiteralPath $file.FullName).Hash
        if($previous[$path] -ne $hash){$changed++}
        [pscustomobject]@{file=$path;sha256=$hash;module=$file.BaseName.Split('_')[0];bytes=$file.Length}
    }
})
Assert-Time
$changed+=@($previous.Keys|Where-Object {$_ -notin $files.file}).Count
if($Action -eq "resume"){
    if($changed){throw "Stale index"}
    foreach($record in (Read-Record "$runtime/registry/baseline.json")){
        if((Get-FileHash -LiteralPath (Join-Path $root $record.file)).Hash -ne $record.sha256){throw "Changed baseline"}
    }
    return $state|Select-Object taskId,currentCheckpoint,nextAction
}
if($changed){Write-Record $cache @{schemaVersion=1;files=$files}}
if($Action -eq "index"){return [pscustomobject]@{count=$files.Count;changed=$changed}}
$selected=@($files|Where-Object module -eq $Query)
if(!$selected.Count){$selected=$files}
$hits=@($(foreach($item in $selected){
    Assert-Time
    $match=Select-String -LiteralPath (Join-Path $root $item.file) -SimpleMatch -Pattern $Query|Select-Object -First 1
    if($match){[pscustomobject]@{file=$item.file;range=$match.LineNumber;contentHash=$item.sha256;text=$match.Line.Substring(0,[Math]::Min(160,$match.Line.Length))}}
}) | Select-Object -First 5)
[pscustomobject]@{taskId=$state.taskId;sourceRevision=(Get-FileHash $cache).Hash;relevantRecordIds=$hits.file;excerpts=$hits;excludedPaths=@("runtime",".git","assets");limit=5;retrievalRounds=1;freshness="sha256"}
}finally{$mutex.Dispose()}


