# Run from an Administrator PowerShell. Does not restart Windows automatically.
# Sources: https://docs.docker.com/desktop/setup/install/windows-install/
#          https://learn.microsoft.com/windows/wsl/install
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
$projectDirectory = Split-Path -Parent $PSScriptRoot
$runtimeDirectory = Join-Path $projectDirectory '.runtime'
New-Item -ItemType Directory -Force -Path $runtimeDirectory | Out-Null
Start-Transcript -Path (Join-Path $runtimeDirectory 'docker-repair.log') -Append
try {
    $identity = [Security.Principal.WindowsIdentity]::GetCurrent()
    $principal = [Security.Principal.WindowsPrincipal]::new($identity)
    if (-not $principal.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)) {
        throw 'Open PowerShell as Administrator and run this script again.'
    }

    $restartRequired = $false
    $feature = Get-WindowsOptionalFeature -Online -FeatureName VirtualMachinePlatform
    if ($feature.State -ne 'Enabled') {
        $result = Enable-WindowsOptionalFeature -Online -FeatureName VirtualMachinePlatform -All -NoRestart
        $restartRequired = $result.RestartNeeded
    }

    $installedWsl = Join-Path $env:ProgramFiles 'WSL\wsl.exe'
    if (-not (Test-Path -LiteralPath $installedWsl)) {
        # Install Microsoft's current stable WSL MSI when the system wsl.exe stub
        # cannot install/update WSL itself. No Linux distribution is needed by Docker.
        $architecture = [Runtime.InteropServices.RuntimeInformation]::OSArchitecture.ToString().ToLowerInvariant()
        if ($architecture -notin @('x64', 'arm64')) { throw "Unsupported architecture: $architecture" }
        $release = Invoke-RestMethod 'https://api.github.com/repos/microsoft/WSL/releases/latest'
        $assets = @($release.assets | Where-Object { $_.name -match "\.$architecture\.msi$" })
        if ($assets.Count -ne 1) { throw 'Could not identify the official WSL installer.' }
        $installer = Join-Path $runtimeDirectory $assets[0].name
        Invoke-WebRequest -UseBasicParsing -Uri $assets[0].browser_download_url -OutFile $installer
        $signature = Get-AuthenticodeSignature -LiteralPath $installer
        if ($signature.Status -ne 'Valid' -or $signature.SignerCertificate.Subject -notmatch 'O=Microsoft Corporation') {
            throw 'The WSL installer did not pass Microsoft signature verification.'
        }
        $installLog = Join-Path $runtimeDirectory 'wsl-install.log'
        $arguments = '/i "{0}" /qn /norestart /L*v "{1}"' -f $installer, $installLog
        $process = Start-Process msiexec.exe -ArgumentList $arguments -Wait -PassThru -WindowStyle Hidden
        if ($process.ExitCode -eq 3010) { $restartRequired = $true }
        elseif ($process.ExitCode -ne 0) { throw "WSL installer failed with code $($process.ExitCode). See $installLog" }
    }

    if ($restartRequired) {
        Write-Host 'WSL installed / Windows feature enabled. Restart Windows, then rerun this script.'
        return
    }

    & wsl.exe --version
    if ($LASTEXITCODE -ne 0) { throw 'WSL is still unavailable. Restart Windows and rerun this script.' }
    & wsl.exe --set-default-version 2
    if ($LASTEXITCODE -ne 0) { throw 'Could not configure WSL 2.' }
    Write-Host 'WSL is ready. Return to your normal PowerShell and run:'
    Write-Host '  docker desktop restart'
    Write-Host 'Wait for Docker Desktop to report that the engine is running, then run:'
    Write-Host "  Set-Location '$projectDirectory'"
    Write-Host '  $env:PORT = 3001'
    Write-Host '  npm run docker:up'
    Write-Host 'Docker will serve http://localhost:3001 alongside the local server on port 3000.'
} finally {
    Stop-Transcript
}
