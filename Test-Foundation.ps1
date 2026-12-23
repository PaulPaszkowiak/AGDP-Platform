$ErrorActionPreference='Stop'
$tool="$PSScriptRoot/Foundation.ps1"
function Assert-Check($ok,$label){if(!$ok){throw $label}}
$start=& $tool index
Assert-Check ($start.count -gt 30) 'Index'
Assert-Check ((& $tool index).changed -eq 0) 'Re-run'
foreach($id in 'K01','P04','K20'){
    $pack=& $tool find $id
    Assert-Check ($pack.excerpts.Count -le 5 -and $pack.excerpts[0].file -like "*/$id*") $id
}
$pause=& $tool find K01 -QuotaWarning
Assert-Check ($pause.status -eq 'paused' -and !$pause.allowNewRequest) 'Pause'
$bad=$false
try{& $tool find '../runtime'}catch{$bad=$_.Exception.Message -eq 'Query'}
Assert-Check $bad 'Scope'
$cp=(& $tool resume).currentCheckpoint
Assert-Check ($cp -eq (& $tool status).currentCheckpoint) 'Resume'
"PASS index,re-run,K01,P04,K20,pause,scope,resume"

