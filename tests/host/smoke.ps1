#requires -Version 7.0
param([string] $Package, [string] $Previous, [switch] $WithNaturalKorean, [switch] $WithPanel, [string] $ReportDir)
$ErrorActionPreference='Stop'
$root=(Resolve-Path "$PSScriptRoot/../..").Path
$pkg=Get-Content -Raw "$root/package.json" | ConvertFrom-Json
$release=Get-Content -Raw "$root/rules/manifest.json" | ConvertFrom-Json
$hostVersion=(dsh --version).Trim()
if ($LASTEXITCODE -or !$hostVersion -or $pkg.version -ne $release.plugin) {
    throw "Unsupported host or inconsistent metadata: $hostVersion"
}
if (!$Package) {
    $Package="$root/dist/$($pkg.name)-$($pkg.version).tgz"
    if (!$Previous -and $hostVersion -eq $release.host) { $Previous="$root/dist/$($pkg.name)-$($release.rollback).tgz" }
}
$checks=[ordered]@{}
$archive=(Resolve-Path -LiteralPath $Package).Path
if ($Previous) { $Previous=(Resolve-Path -LiteralPath $Previous).Path }
$oldHome=$env:DSH_HOME
$oldRemoved=$env:BLINDSPOT_REMOVED
$oldCI=$env:CI
$work=New-Item -ItemType Directory -Path (Join-Path ([IO.Path]::GetTempPath()) ('blindspot-dsh-'+[guid]::NewGuid()))
$profileDir=Join-Path $work.FullName 'profiles/headless'
function Install-Archive([string] $File) {
    if (Test-Path "$profileDir/cordis.patch.yml") { '[]' | Set-Content "$profileDir/cordis.patch.yml" }
    dsh plugin --profile headless add $File --offline --ignore-scripts
    if ($LASTEXITCODE) { throw "Failed to install $File" }
}
function Invoke-HostProbe([string] $Mode) {
    $probe=Join-Path $profileDir 'node_modules/blindspot-probe'
    $previousMode=$Mode -in 'previous','rollback'
    $version=if ($previousMode) { $release.rollback } else { $release.plugin }
    $checks[$Mode]=[ordered]@{version=$version;status='failed'}
    if ($Mode -notin 'removed','incompatible') {
        $installed=Get-Content -Raw "$profileDir/node_modules/dsh-blindspot/package.json" | ConvertFrom-Json
        if ($installed.version -ne $version) { throw "Unexpected package version for $Mode" }
    }
    New-Item -ItemType Directory -Path $probe -Force | Out-Null
    @{mode=$Mode;version=$version;current=(!$previousMode);target=$release.target} | ConvertTo-Json | Set-Content "$probe/trial.json"
    Copy-Item -LiteralPath "$PSScriptRoot/probe.cjs" -Destination "$probe/index.js"
    Copy-Item -LiteralPath "$PSScriptRoot/../../eval/cases/tasks.json" -Destination "$probe/tasks.json"
    Copy-Item -LiteralPath "$PSScriptRoot/../../eval/field/projects.json" -Destination "$probe/projects.json"
    Copy-Item -LiteralPath "$PSScriptRoot/../../locale/ko.json" -Destination "$probe/ko.json"
    Copy-Item -LiteralPath "$PSScriptRoot/../../examples/AGENTS.md.example" -Destination "$probe/static.md"
    '{"name":"blindspot-probe","version":"0.0.1","main":"index.js"}' | Set-Content "$probe/package.json"
    $overlay=@(
        '- id: headless-runner'
        '  disabled: true'
        '- insert:'
    )
    if ($WithPanel -and $Mode -eq 'install') {
        $overlay+=@('    - id: panel-connection','      name: "@deepseek-ai/dsh-client-connection"','      config: {}')
    }
    if ($Mode -eq 'duplicate') {
        $overlay+=@('    - id: duplicate-blindspot','      name: dsh-blindspot','      config: {}')
    }
    $overlay+=@('    - id: blindspot-probe','      name: blindspot-probe','      config: {}')
    $overlay | Set-Content "$profileDir/cordis.patch.yml"
    $env:BLINDSPOT_REMOVED=if ($Mode -in 'removed','incompatible') {'1'} else {'0'}
    $output=Join-Path $work.FullName 'probe-result.txt'
    'NOT RUN' | Set-Content $output
    Push-Location $work.FullName
    try {
        dsh --profile headless probe-only *> "$work/host.log"
    } finally { Pop-Location }
    $result=Get-Content -Raw $output
    if ($LASTEXITCODE -or $result -ne 'PASS') { throw "$Mode failed in $work ($result)" }
    if ($Mode -eq 'install') {
        $checks[$Mode].panel=Get-Content -Raw "$work/panel.txt"
        if ($WithPanel -and $checks[$Mode].panel -ne 'passed') { throw 'Panel route not tested' }
        $checks[$Mode].field=Get-Content -Raw "$work/field.json" | ConvertFrom-Json
    }
    $checks[$Mode].status='passed'
    Write-Host "$Mode PASS"
}
try {
    $env:CI='true'
    $env:DSH_HOME=$work.FullName
    Install-Archive $archive
    Invoke-HostProbe 'install'
    Invoke-HostProbe 'restart'
    Invoke-HostProbe 'duplicate'
    if ($Previous) {
        Install-Archive $Previous
        Invoke-HostProbe 'previous'
        Install-Archive $archive
        Invoke-HostProbe 'upgrade'
        Install-Archive $Previous
        Invoke-HostProbe 'rollback'
        Install-Archive $archive
        Invoke-HostProbe 'restore'
    }
    'Blindspot test marker: harbor-copper-672' | Set-Content "$work/AGENTS.md"
    Invoke-HostProbe 'instructions'
    if ($WithNaturalKorean) {
        '[]' | Set-Content "$profileDir/cordis.patch.yml"
        dsh plugin --profile headless add "dsh-natural-korean@$($release.testedWith.'dsh-natural-korean')" --ignore-scripts
        if ($LASTEXITCODE) { throw 'Natural Korean installation failed' }
        Invoke-HostProbe 'combined'
    }
    '[]' | Set-Content "$profileDir/cordis.patch.yml"
    dsh plugin --profile headless remove dsh-blindspot
    if ($LASTEXITCODE) { throw 'remove failed' }
    Invoke-HostProbe 'removed'
    # Only edit a fresh copy. Never modify package-manager hard links.
    $fixture=New-Item -ItemType Directory -Path "$work/fixture"
    tar -xf $archive -C $fixture
    if ($LASTEXITCODE) { throw 'Cannot unpack fixture' }
    $metadata=Get-Content -Raw "$fixture/package/package.json" | ConvertFrom-Json
    $metadata.engines | Add-Member -NotePropertyName dsh -NotePropertyValue '999.0.0' -Force
    $metadata | ConvertTo-Json -Depth 10 | Set-Content "$fixture/package/package.json"
    tar -czf "$fixture/unsupported.tgz" -C $fixture package
    if ($LASTEXITCODE) { throw 'Cannot pack fixture' }
    '[]' | Set-Content "$profileDir/cordis.patch.yml"
    dsh plugin --profile headless add "$fixture/unsupported.tgz" --offline --ignore-scripts *> "$fixture/install.log"
    if ($LASTEXITCODE -and (Get-Content "$fixture/install.log" -Raw) -notmatch '999\.0\.0|engines\.dsh') {
        throw "Unexpected fixture error: $(Get-Content "$fixture/install.log" -Tail 4)"
    }
    Invoke-HostProbe 'incompatible'
} finally {
    $env:DSH_HOME=$oldHome
    $env:BLINDSPOT_REMOVED=$oldRemoved
    $env:CI=$oldCI
    if ($ReportDir) {
        New-Item -ItemType Directory -Force -Path $ReportDir | Out-Null
        $report=Join-Path $ReportDir "dsh-$hostVersion-$($release.plugin)-$($work.Name).json"
        [ordered]@{host=$hostVersion;plugin=$release.plugin;rollback=$release.rollback;target=$release.target;checks=$checks} |
            ConvertTo-Json -Depth 10 | Set-Content -LiteralPath $report -Encoding utf8
        Write-Host "Report $report"
    }
    $actual=(Resolve-Path -LiteralPath $work.FullName).Path
    if ($actual -eq $work.FullName -and (Split-Path $actual -Leaf) -match '^blindspot-dsh-[a-f0-9-]{36}$' -and
        (Split-Path $actual -Parent) -eq [IO.Path]::GetTempPath().TrimEnd('\','/')) {
        Remove-Item -LiteralPath $actual -Recurse -Force
    }
}
