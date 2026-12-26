[CmdletBinding()]
param([Parameter(Mandatory)][hashtable]$Spec,[switch]$Apply)
$ErrorActionPreference='Stop'
$PSNativeCommandUseErrorActionPreference=$true
$root=Split-Path (Split-Path $PSScriptRoot)
$base="$root/runtime/tasks/GameReady/New-Project.ps1"
$cli="$PSScriptRoot/workspace.mjs"
if((Get-FileHash $base).Hash -ne '85E9E8B9BD18FA0F95AEFB69671288426D08819309F475737BCF738682BF8C05'){throw 'Review generator revision'}
$plan=& $base -Spec $Spec
$id=$plan.projectId
$info=node $cli plan $id | ConvertFrom-Json
if($info.status -eq 'paused'){throw 'Quota pause'}
$plan|Add-Member -NotePropertyName workspace -NotePropertyValue $info
if(!$Apply){return $plan}
if($info.action -eq 'adopt'){throw 'Existing project. Review the adoption plan separately.'}
if($info.action -eq 'unchanged'){return $plan}
# Serialize the full create + verify operation. The caller owns the bootstrap lock.
$guard=[IO.File]::Open("$root/runtime/registry/workspace-create.lock",'OpenOrCreate','Write','None')
try{
    $specHash=ConvertTo-Json $plan.spec -Depth 8 -Compress
    $digest=[Convert]::ToHexString([Security.Cryptography.SHA256]::HashData([Text.Encoding]::UTF8.GetBytes($specHash)))
    $prepared=node $cli begin $id $digest | ConvertFrom-Json
    if($prepared.status -ne 'prepared'){throw 'Paused'}
    $result=& $base -Spec $Spec -Apply
    $result|Add-Member -NotePropertyName workspace -NotePropertyValue (node $cli initialize $id $digest | ConvertFrom-Json)
    $result
}finally{$guard.Dispose()}
