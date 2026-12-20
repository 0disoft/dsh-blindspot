#requires -Version 7.0
param([Parameter(Mandatory)][string] $Package)
$ErrorActionPreference='Stop'
$archive=(Resolve-Path -LiteralPath $Package).Path
$oldHome=$env:DSH_HOME
$oldRemoved=$env:BLINDSPOT_REMOVED
$oldCI=$env:CI
$work=New-Item -ItemType Directory -Path (Join-Path ([IO.Path]::GetTempPath()) ('blindspot-dsh-'+[guid]::NewGuid()))
$profileDir=Join-Path $work.FullName 'profiles/headless'
function Invoke-HostProbe([string] $Mode) {
    $probe=Join-Path $profileDir 'node_modules/blindspot-probe'
    New-Item -ItemType Directory -Path $probe -Force | Out-Null
    Copy-Item -LiteralPath "$PSScriptRoot/probe.cjs" -Destination "$probe/index.js"
    Copy-Item -LiteralPath "$PSScriptRoot/../../eval/cases/tasks.json" -Destination "$probe/tasks.json"
    Copy-Item -LiteralPath "$PSScriptRoot/../../examples/AGENTS.md.example" -Destination "$probe/static.md"
    '{"name":"blindspot-probe","version":"0.0.1","main":"index.js"}' | Set-Content "$probe/package.json"
    $overlay=@(
        '- id: headless-runner'
        '  disabled: true'
        '- insert:'
    )
    if ($Mode -eq 'duplicate') {
        $overlay+=@('    - id: duplicate-blindspot','      name: dsh-blindspot','      config: {}')
    }
    $overlay+=@('    - id: blindspot-probe','      name: blindspot-probe','      config: {}')
    $overlay | Set-Content "$profileDir/cordis.patch.yml"
    $env:BLINDSPOT_REMOVED=if ($Mode -eq 'removed') {'1'} else {'0'}
    $output=Join-Path $work.FullName 'probe-result.txt'
    'NOT RUN' | Set-Content $output
    dsh --profile headless probe-only *> "$work/host.log"
    $result=Get-Content -Raw $output
    if ($LASTEXITCODE -or $result -ne 'PASS') { throw "$Mode failed in $work ($result)" }
    Write-Host "$Mode PASS"
}
try {
    $env:CI='true'
    $env:DSH_HOME=$work.FullName
    if ((dsh --version) -ne '0.3.0-rc.4') { throw 'This test uses DSH 0.3.0-rc.4' }
    dsh plugin --profile headless add $archive --offline --ignore-scripts
    if ($LASTEXITCODE) { throw 'install failed' }
    Invoke-HostProbe 'install'
    Invoke-HostProbe 'restart'
    Invoke-HostProbe 'duplicate'
    '[]' | Set-Content "$profileDir/cordis.patch.yml"
    dsh plugin --profile headless remove dsh-blindspot
    if ($LASTEXITCODE) { throw 'remove failed' }
    Invoke-HostProbe 'removed'
} finally {
    $env:DSH_HOME=$oldHome
    $env:BLINDSPOT_REMOVED=$oldRemoved
    $env:CI=$oldCI
    $actual=(Resolve-Path -LiteralPath $work.FullName).Path
    if ($actual -eq $work.FullName -and (Split-Path $actual -Leaf) -match '^blindspot-dsh-[a-f0-9-]{36}$' -and
        (Split-Path $actual -Parent) -eq [IO.Path]::GetTempPath().TrimEnd('\','/')) {
        Remove-Item -LiteralPath $actual -Recurse -Force
    }
}
