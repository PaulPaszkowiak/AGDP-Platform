$ErrorActionPreference='Stop'
$root=Split-Path $PSScriptRoot
$tool="$PSScriptRoot/Foundation.ps1"
function Assert-Case($ok,$label){if(!$ok){throw $label}}
$dir=Join-Path $root "runtime/tasks/test-$([guid]::NewGuid())"
foreach($sub in 'Platform','runtime/registry','runtime/checkpoints','00_Projekt','01_Fundament','02_KI_Effizienz','03_Entwicklung','04_Betrieb','05_Evolution','06_Bootstrap/Prompts'){
    [void][IO.Directory]::CreateDirectory("$dir/$sub")
}
Copy-Item $tool,"$PSScriptRoot/Errors.ps1" "$dir/Platform"
@{workspacePath=$dir;currentCheckpoint='runtime/checkpoints/test.json';taskId='fixture';status='running'}|ConvertTo-Json|Set-Content "$dir/runtime/BOOTSTRAP_STATE.json"
Copy-Item "$dir/runtime/BOOTSTRAP_STATE.json" "$dir/runtime/checkpoints/test.json"
$t="$dir/Platform/Foundation.ps1"
$file="$dir/01_Fundament/K01_Test.md"
Set-Content $file 'Synthetic first'
Assert-Case ((& $t index).changed -eq 3) 'add'
Set-Content $file 'Synthetic other'
Assert-Case ((& $t find other).excerpts.Count -eq 1) 'uncommitted'
Rename-Item -LiteralPath $file -NewName 'K02_Test.md'
Assert-Case ((& $t index).changed -eq 2) 'rename'
Remove-Item -LiteralPath "$dir/01_Fundament/K02_Test.md"
Assert-Case ((& $t index).changed -eq 1) 'remove'
Set-Content "$dir/runtime/registry/modules.json" 'corrupt'
Assert-Case ((& $t index).changed -eq 2) 'rebuild'
$timeout=$false
try{& $t index -TimeoutMs 1}catch{$timeout=$_.Exception.Message -eq 'Timeout'}
Assert-Case $timeout 'timeout'
$e="$dir/Platform/Errors.ps1"
$a=& $e 'fake/path: error CS1002: REDACTION_CHECK' -Record
$b=& $e 'other/path: Fehler CS1002: message' -Record
$c=& $e 'error CS1002' -Version 10.0.406
Assert-Case ($a.fingerprint -eq $b.fingerprint -and $b.count -eq 2 -and $c.count -eq 0) 'dedup/version'
Assert-Case (!(Select-String -LiteralPath "$dir/runtime/registry/errors.json" -SimpleMatch -Pattern 'REDACTION_CHECK' -Quiet)) 'redaction'
$cases=foreach($id in 'K20','P04','K07'){
    $pack=& $tool find $id
    Assert-Case ($pack.excerpts[0].file -like "*/$id*") 'rank'
    $raw=(Get-Item (Join-Path $root $pack.excerpts[0].file)).Length
    $bytes=[Text.Encoding]::UTF8.GetByteCount(($pack|ConvertTo-Json -Depth 5 -Compress))
    [pscustomobject]@{query=$id;fullBytes=$raw;packBytes=$bytes;top=1}
}
$cases

