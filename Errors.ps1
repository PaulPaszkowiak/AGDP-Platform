[CmdletBinding()]
param([Parameter(Mandatory)][string]$Line,
 [ValidatePattern('^[a-zA-Z0-9_-]{1,32}$')][string]$Module='Smoke',
 [ValidatePattern('^\d+\.\d+\.\d+$')][string]$Version='10.0.405',
 [switch]$Record)
$ErrorActionPreference='Stop'
# Discard every field except a recognized build diagnostic.
if($Line -notmatch '\b(?:error|Fehler)\s+((?:CS|NETSDK|MSB|NU)\d{4})\b'){throw 'Unsupported diagnostic'}
$code=$Matches[1].ToUpperInvariant()
$key="$Module/$Version/$code"
$id=[Convert]::ToHexString([Security.Cryptography.SHA256]::HashData([Text.Encoding]::UTF8.GetBytes($key)))
$path=Join-Path (Split-Path $PSScriptRoot) 'runtime/registry/errors.json'
$now=[datetime]::UtcNow.ToString('o')
$guard=[IO.File]::Open("$path.lock",'OpenOrCreate','Write','None')
try{
    $records=@{}
    if(Test-Path $path){$records=Get-Content $path -Raw|ConvertFrom-Json -AsHashtable}
    if(!$records.Contains($id)){
        $records[$id]=@{fingerprint=$id;normalizedSignature=$code;moduleId=$Module;affectedVersions=@($Version);count=0;firstSeen=$now;lastSeen=$now;status='unknown';solutionRef=$null;evidenceRefs=@()}
    }
    $item=$records[$id]
    if($Record){
        $item.count++
        $item.lastSeen=$now
        $tmp="$path.$([Guid]::NewGuid()).tmp"
        [IO.File]::WriteAllText($tmp,($records|ConvertTo-Json -Depth 8))
        [IO.File]::Move($tmp,$path,$true)
    }
    [pscustomobject]$item
}finally{$guard.Dispose()}
