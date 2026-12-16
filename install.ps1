# install.ps1 —— AI Development OS 安装器 Windows PowerShell 入口（实际逻辑见 tools/aidev.mjs）
# 兼容 Windows PowerShell 5.1 与 PowerShell 7。用法: .\install.ps1 doctor|install|update|rollback|uninstall|validate [选项]
param(
  [string]$Command,
  [Parameter(ValueFromRemainingArguments = $true)]$Rest
)
$ErrorActionPreference = 'Stop'
try { [Console]::OutputEncoding = [System.Text.Encoding]::UTF8 } catch { }
$Root = Split-Path -Parent $MyInvocation.MyCommand.Path

$NodeCmd = Get-Command node -ErrorAction SilentlyContinue
$NodeBin = $null
if ($NodeCmd) { $NodeBin = $NodeCmd.Source }
if (-not $NodeBin) {
  foreach ($c in @(
      (Join-Path $env:ProgramFiles 'nodejs\node.exe'),
      (Join-Path $env:LOCALAPPDATA 'Programs\nodejs\node.exe'),
      (Join-Path $env:USERPROFILE 'scoop\apps\nodejs\current\node.exe')
    )) { if (Test-Path $c) { $NodeBin = $c; break } }
}
if (-not $NodeBin) { Write-Error 'Node.js not found (installer requires Node >= 18).'; exit 3 }

$allArgs = @()
if ($Command) { $allArgs += $Command }
if ($Rest) { $allArgs += $Rest }
& $NodeBin (Join-Path $Root 'tools\aidev.mjs') @allArgs
exit $LASTEXITCODE
