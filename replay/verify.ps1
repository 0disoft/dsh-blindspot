#requires -Version 7.0
[CmdletBinding()]
param(
    [Parameter(Mandatory)][string] $Root,
    [ValidateSet('go', 'quickindex', 'teamforge', 'all')][string] $Suite = 'go'
)
$ErrorActionPreference = 'Stop'
$PSNativeCommandUseErrorActionPreference = $false
$rootPath = (Resolve-Path -LiteralPath $Root).Path
$rows = Get-Content -LiteralPath "$PSScriptRoot/../evidence/events.jsonl" | ConvertFrom-Json
$patterns = @{
    '01-S1-1' = 'lost ancestor baseline'
    '01-S3-1' = 'gc error = <nil>'
    '02-S1-1' = 'duplicate cursor write'
    '02-S1-3' = 'stale read:'
    '02-S3-3' = 'expected cursor error without partial results'
    '03-S1-1' = "(?s)not ok 3 - 3\. ENT-2 durable job runner.*?ERR_ASSERTION.*?expected:\s+status: 'running'\s+locked_by: 'worker'\s+actual:\s+status: 'succeeded'\s+locked_by: ~"
    '09-S3-1' = 'changed=true err=<nil>'
    '07-S3-1' = 'left: Number\(2\)\s+right: 0'
    '07-S4-1' = 'pre=4 post=4 docs=0 files=3 discarded=1'
}
function Export-TreePart($repo, $revision, $dest, $only) {
    $archive = Join-Path $workspace 'snapshot.tar'
    $argsList = @('archive','--format=tar','-o',$archive,$revision)
    if ($only) { $argsList += @('--',$only) }
    git -C $repo @argsList
    if ($LASTEXITCODE) { throw "Archive failure $revision" }
    tar -xf $archive -C $dest
    if ($LASTEXITCODE) { throw 'Extraction failed' }
}
$workspace = (New-Item -ItemType Directory -Path (Join-Path ([IO.Path]::GetTempPath()) ('blindspot-'+[guid]::NewGuid()))).FullName
Write-Host "Isolated snapshots: $workspace"
$oldProxy = $env:GOPROXY
$oldTarget = $env:CARGO_TARGET_DIR
try {
    $env:GOPROXY = 'off'
    foreach ($row in $rows | Where-Object replay) {
        $rust = $row.project -eq '07-QuickIndex'
        $team = $row.project -eq '03-TeamForge'
        $group = if ($rust) { 'quickindex' } elseif ($team) { 'teamforge' } else { 'go' }
        if ($Suite -ne 'all' -and $group -ne $Suite) { continue }
        $repo = Join-Path $rootPath $row.project
        $test = $row.replay.test
        $testFile = @($row.files | Where-Object testPath)[0].path
        foreach ($rev in @($row.baseline,$row.sha)) {
            if (!$rev) { continue }
            $original = $rev -eq $row.baseline
            $dest = (New-Item -ItemType Directory -Path (Join-Path $workspace ($row.id+'-'+$rev.Substring(0,8)))).FullName
            Export-TreePart $repo $rev $dest
            if ($row.sha -and $original) {
                if (!$testFile) { throw "Missing test path $test" }
                Export-TreePart $repo $row.sha $dest $testFile
            }
            Push-Location $dest
            try {
                if ($team) {
                    if ($original) {
                        # Only adapt the success call to the old (pool, jobId) signature.
                        $code = Get-Content $testFile -Raw
                        foreach ($attempt in 'original','replacement') {
                            $call = "markJobSucceeded(pool, $attempt)"
                            if (!$code.Contains($call)) { throw "Unexpected test fixture: $call" }
                            $code = $code.Replace($call, "markJobSucceeded(pool, $attempt.id)")
                        }
                        Set-Content $testFile $code
                    }
                    npm ci --offline --ignore-scripts --no-audit --no-fund
                    if ($LASTEXITCODE) { throw 'TeamForge needs the npm cache' }
                    $output = node --import tsx --test --test-force-exit --test-isolation=none --test-reporter=tap $testFile 2>&1 | Out-String
                } elseif ($rust) {
                    # Never reuse compiled project artifacts across archived snapshots.
                    $env:CARGO_TARGET_DIR = Join-Path $dest 'target'
                    if (!$row.sha) {
                        $code = Get-Content src/integrity.rs -Raw
                        $probe = Get-Content "$PSScriptRoot/reset.rs.in" -Raw
                        Set-Content src/integrity.rs ($code.Insert($code.LastIndexOf('}'),$probe))
                        $target = @('--lib')
                    } else { $target = @('--test','index_lifecycle') }
                    $output = cargo test --offline --locked -j 4 @target $test -- --nocapture 2>&1 | Out-String
                } else {
                    $package = './'+[IO.Path]::GetDirectoryName($testFile).Replace('\','/')
                    $output = go test $package -count=1 -run "^$test$" -v 2>&1 | Out-String
                }
                $exit = $LASTEXITCODE
                if (!$output.Contains($test)) { throw "Test not run: $test ($exit)" }
                if ($original) {
                    if (!$exit -or $output -notmatch $patterns[$row.id]) { throw "Unexpected baseline result: $test ($exit)" }
                } elseif ($exit -or $output -notmatch '(--- PASS: | \.\.\. ok|pass 5\b)') { throw "Fix did not pass: $test" }
                Write-Host "$($row.id) $rev verified ($exit)"
            } finally { Pop-Location }
        }
    }
} finally {
    $env:GOPROXY = $oldProxy
    $env:CARGO_TARGET_DIR = $oldTarget
    $actual = (Resolve-Path -LiteralPath $workspace).Path
    if ($actual -eq $workspace -and (Split-Path $actual -Leaf) -match '^blindspot-[a-f0-9-]{36}$' -and
        (Split-Path $actual -Parent) -eq [IO.Path]::GetTempPath().TrimEnd('\','/')) {
        Remove-Item -Recurse -Force -LiteralPath $actual
    }
}
