#requires -Version 7.0
param([Parameter(Mandatory)][string]$Batch,[switch]$Live,[string]$BudgetHash)
$ErrorActionPreference='Stop'
$base=(Resolve-Path "$PSScriptRoot/../..").Path
$version=(Get-Content -Raw (Join-Path $base 'package.json') | ConvertFrom-Json).version
$archive=Join-Path $base "dist/dsh-blindspot-$version.tgz"
$batchPath=(Resolve-Path -LiteralPath $Batch).Path
$homePath=(New-Item -ItemType Directory -Path (Join-Path ([IO.Path]::GetTempPath()) ('blindspot-pilot-'+[guid]::NewGuid()))).FullName
$original=if($env:DSH_HOME){$env:DSH_HOME}else{Join-Path $HOME '.dsh'}
$names='DSH_HOME','DSH_AGENTS_HOME','CI','BLINDSPOT_BATCH','BLINDSPOT_MODE','BLINDSPOT_RUNNER','BLINDSPOT_BUDGET'
$old=@{}
foreach($n in $names){$old[$n]=[Environment]::GetEnvironmentVariable($n)}
try {
  $env:CI='true'
  $env:DSH_HOME=$homePath
  $env:DSH_AGENTS_HOME=Join-Path $homePath 'agents'
  $env:BLINDSPOT_BATCH=$batchPath
  $env:BLINDSPOT_RUNNER=Join-Path $PSScriptRoot 'runner.mjs'
  $env:BLINDSPOT_MODE=if($Live){'live'}else{'observe'}
  $release=Get-Content -Raw "$base/rules/manifest.json" | ConvertFrom-Json
  $batchInfo=Get-Content -Raw -LiteralPath "$batchPath/manifest.json" | ConvertFrom-Json
  if($Live -and $batchInfo.environment.provider -eq 'commandcode'){throw 'Command Code is observation only'}
  if((dsh --version) -ne $batchInfo.settings.dsh -or $release.plugin -ne $version){throw 'Unsupported host'}
  dsh plugin --profile headless add $archive --offline --ignore-scripts
  if($LASTEXITCODE){throw 'Install failed'}
  $profileDir=Join-Path $homePath 'profiles/headless'
  $probe=Join-Path $profileDir 'node_modules/blindspot-pilot'
  New-Item -ItemType Directory -Path $probe | Out-Null
  Copy-Item "$PSScriptRoot/probe.cjs" "$probe/index.cjs"
  '{"name":"blindspot-pilot","version":"1.0.0","main":"index.cjs"}' | Set-Content "$probe/package.json"
  $overlay=@('- id: headless-runner','  disabled: true','- id: session-title-llm','  disabled: true')
  if($Live){
    if(!$BudgetHash){throw 'Confirm budget hash before running'}
    $env:BLINDSPOT_BUDGET=$BudgetHash
    $credentials=Join-Path $original '.credentials.yaml'
    if(!(Test-Path -LiteralPath $credentials)){throw 'DSH account sign-in required'}
    $overlay+=@('- id: credentials','  disabled: false','  config:',('    path: '+($credentials|ConvertTo-Json -Compress)),'- id: authorization','  disabled: false','- id: deepseek-account','  disabled: false')
  }
  $overlay+=@('- insert:','    - id: blindspot-pilot','      name: blindspot-pilot','      config: {}')
  $overlay | Set-Content "$profileDir/cordis.patch.yml"
  Push-Location $homePath
  try {
    dsh --profile headless pilot *> "$homePath/host.log"
    if($LASTEXITCODE -or (Test-Path "$homePath/failed.txt")){throw "DSH pilot stopped. Diagnostics in $homePath"}
  } finally {Pop-Location}
  Write-Host "Completed $env:BLINDSPOT_MODE in $batchPath"
} finally {
  foreach($n in $names){[Environment]::SetEnvironmentVariable($n,$old[$n])}
}
