[CmdletBinding()]
param(
    [ValidateSet('BOTH','HP','SHARP')]
    [string]$Printer = 'BOTH'
)

$ErrorActionPreference = 'Stop'
$ServerFqdn = 'ASNAD4.samen.local'
$ExpectedServerIP = '192.168.0.245'
$DomainName = 'samen.local'
$LogRoot = Join-Path $env:LOCALAPPDATA 'ProfessorPrintConnect'
$RunStamp = Get-Date -Format 'yyyyMMdd_HHmmss'
$RunDir = Join-Path $LogRoot $RunStamp
$LogFile = Join-Path $RunDir 'AutoConnect.log'

New-Item -Path $RunDir -ItemType Directory -Force | Out-Null

function Write-Log {
    param(
        [Parameter(Mandatory=$true)][string]$Message,
        [ValidateSet('INFO','OK','WARN','ERROR')][string]$Level = 'INFO'
    )
    $line = '{0} [{1}] {2}' -f (Get-Date -Format 'yyyy-MM-dd HH:mm:ss'), $Level, $Message
    Add-Content -LiteralPath $LogFile -Value $line -Encoding UTF8
    switch ($Level) {
        'OK'    { Write-Host $line -ForegroundColor Green }
        'WARN'  { Write-Host $line -ForegroundColor Yellow }
        'ERROR' { Write-Host $line -ForegroundColor Red }
        default { Write-Host $line -ForegroundColor Cyan }
    }
}

$printerTargets = @(
    [pscustomobject]@{
        Key = 'SHARP'
        DisplayName = 'SHARP AR-M256'
        ShareName = 'SHARP ASNAD4'
        UNC = '\\ASNAD4.samen.local\SHARP ASNAD4'
    },
    [pscustomobject]@{
        Key = 'HP'
        DisplayName = 'HP LaserJet 1320n'
        ShareName = 'HPlaserjet 1320n'
        UNC = '\\ASNAD4.samen.local\HPlaserjet 1320n'
    }
)

if ($Printer -ne 'BOTH') {
    $printerTargets = @($printerTargets | Where-Object { $_.Key -eq $Printer })
}

$failed = 0
$connected = 0
$alreadyPresent = 0

try {
    Write-Host ''
    Write-Host '============================================================' -ForegroundColor Cyan
    Write-Host ' PROFESSOR - AUTO CONNECT SHARED PRINTERS' -ForegroundColor Cyan
    Write-Host '============================================================' -ForegroundColor Cyan
    Write-Log "Log file: $LogFile"
    Write-Log 'This script adds the real shared printer queues to the current Windows user.'
    Write-Log 'It does not create accounts, change passwords, delete credentials, disconnect network sessions, alter Point-and-Print policy, or change existing printer drivers.'

    $identity = [Security.Principal.WindowsIdentity]::GetCurrent()
    $computer = Get-CimInstance -ClassName Win32_ComputerSystem

    Write-Log "Client computer: $($computer.Name)"
    Write-Log "Current signed-in account: $($identity.Name)"

    if ($computer.Name -ieq 'ASNAD4') {
        throw 'Run this script on the CLIENT computer, not on the print server ASNAD4.'
    }
    if (-not $computer.PartOfDomain -or $computer.Domain -ine $DomainName) {
        throw "This client is not joined to $DomainName. Sign in with an authorized domain account before connecting."
    }
    if ($identity.Name -notmatch '^SAMEN\\') {
        throw "The current Windows session is not signed in as a SAMEN domain account. Current account: $($identity.Name)"
    }

    Import-Module PrintManagement -ErrorAction Stop

    # Confirm that the server name resolves to the expected IPv4 address.
    $aRecords = @(Resolve-DnsName -Name $ServerFqdn -Type A -ErrorAction Stop |
        Where-Object { $_.IPAddress } |
        Select-Object -ExpandProperty IPAddress -Unique)

    if ($aRecords -notcontains $ExpectedServerIP) {
        throw "DNS for $ServerFqdn did not return expected address $ExpectedServerIP. Returned: $($aRecords -join ', ')"
    }
    Write-Log "DNS verified: $ServerFqdn -> $ExpectedServerIP" 'OK'

    # Verify SMB reachability without changing firewall or network settings.
    $portTest = Test-NetConnection -ComputerName $ServerFqdn -Port 445 -WarningAction SilentlyContinue
    if (-not $portTest.TcpTestSucceeded) {
        throw "Cannot reach $ServerFqdn on TCP 445. No printer connection was attempted."
    }
    Write-Log "Server network path reachable on TCP 445." 'OK'

    # Start the client Print Spooler only if it is stopped. Never restart it.
    $spooler = Get-Service -Name Spooler -ErrorAction Stop
    if ($spooler.Status -ne 'Running') {
        Start-Service -Name Spooler -ErrorAction Stop
        (Get-Service -Name Spooler).WaitForStatus('Running', [TimeSpan]::FromSeconds(15))
        Write-Log 'Client Print Spooler was started.' 'OK'
    } else {
        Write-Log 'Client Print Spooler is already running.' 'OK'
    }

    $currentPrinters = @(Get-Printer -ErrorAction Stop)

    foreach ($target in $printerTargets) {
        Write-Host ''
        Write-Log "Processing $($target.DisplayName): $($target.UNC)"

        # Detect a prior connection by share name, even if it was added using
        # the short host name or server IP. Do not create a duplicate queue.
        $sameShareConnections = @($currentPrinters | Where-Object {
            $printerName = [string]$_.Name
            if ($printerName -match '^\\\\[^\\]+\\(.+)$') {
                $Matches[1] -ieq $target.ShareName
            } else {
                $false
            }
        })

        if ($sameShareConnections.Count -gt 0) {
            $exact = $sameShareConnections | Where-Object { $_.Name -ieq $target.UNC }
            if ($exact) {
                Write-Log "Already connected: $($target.UNC). No change made." 'OK'
            } else {
                $existingNames = ($sameShareConnections | ForEach-Object { $_.Name }) -join '; '
                Write-Log "A connection to this same printer share already exists under another server name: $existingNames. It was preserved; no duplicate was created." 'WARN'
            }
            $alreadyPresent++
            continue
        }

        try {
            # Uses the currently signed-in domain user's Windows credentials.
            # No username/password is embedded or saved by this script.
            Add-Printer -ConnectionName $target.UNC -ErrorAction Stop

            $found = $false
            for ($attempt = 0; $attempt -lt 20; $attempt++) {
                Start-Sleep -Seconds 1
                $currentPrinters = @(Get-Printer -ErrorAction Stop)
                if ($currentPrinters | Where-Object { $_.Name -ieq $target.UNC }) {
                    $found = $true
                    break
                }
            }

            if ($found) {
                Write-Log "Connected successfully: $($target.UNC)" 'OK'
                $connected++
            } else {
                throw 'Windows accepted the Add-Printer command but the connection did not appear in the current user printer list within 20 seconds.'
            }
        }
        catch {
            $failed++
            $hr = ''
            if ($_.Exception.HResult) {
                $hr = ' HRESULT=0x{0:X8}.' -f $_.Exception.HResult
            }
            Write-Log ("Could not connect {0}. {1}{2}" -f $target.UNC, $_.Exception.Message, $hr) 'ERROR'
            Write-Log 'No credentials, sessions, policies, drivers, or existing printer connections were removed.' 'WARN'
        }
    }

    Write-Host ''
    Write-Host '==================== RESULT ====================' -ForegroundColor Cyan
    Write-Log "New connections: $connected" 'OK'
    Write-Log "Already present / preserved: $alreadyPresent" 'INFO'
    if ($failed -gt 0) {
        Write-Log "Failed connections: $failed" 'ERROR'
        Write-Host ''
        Write-Host 'One or more connections failed. Send AutoConnect.log for the exact Windows error.' -ForegroundColor Yellow
    } else {
        Write-Log "Failed connections: $failed" 'OK'
    }
    Write-Log "Detailed log: $LogFile"
}
catch {
    Write-Log $_.Exception.Message 'ERROR'
    Write-Log "No further changes were attempted. Log: $LogFile" 'WARN'
}
