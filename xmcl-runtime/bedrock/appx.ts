import { execFile, spawn } from 'child_process'
import { createWriteStream } from 'fs'
import { ensureDir, remove } from 'fs-extra'
import { dirname, join } from 'path'
import { pipeline } from 'stream/promises'
import { promisify } from 'util'
import { open, openEntryReadStream, readAllEntries } from '@xmcl/unzip'

const execFileAsync = promisify(execFile)

export class DeveloperModeRequiredError extends Error {
  constructor() {
    super('Windows Developer Mode is required to register the package.')
    this.name = 'DeveloperModeRequiredError'
  }
}

async function runPowerShell(script: string): Promise<string> {
  const { stdout } = await execFileAsync('powershell.exe', [
    '-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', script,
  ], { windowsHide: true, maxBuffer: 16 * 1024 * 1024 })
  return stdout.toString()
}

export async function extractAppx(appxPath: string, destination: string, onProgress?: (done: number, total: number) => void): Promise<void> {
  const zip = await open(appxPath)
  const entries = await readAllEntries(zip)
  const total = entries.length
  let done = 0
  for (const entry of entries) {
    const fileName = entry.fileName
    if (fileName.endsWith('/')) {
      done++
      continue
    }
    const target = join(destination, fileName)
    await ensureDir(dirname(target))
    const readable = await openEntryReadStream(zip, entry)
    await pipeline(readable, createWriteStream(target))
    done++
    onProgress?.(done, total)
  }
  await remove(join(destination, 'AppxSignature.p7x')).catch(() => undefined)
}

export async function getRegisteredInstallLocation(packageFamily: string): Promise<string | undefined> {
  const name = packageFamily.split('_')[0]
  const script = '$ErrorActionPreference=\'SilentlyContinue\';' +
    `$p = Get-AppxPackage -Name ${name} | Select-Object -First 1;` +
    'if ($p) { Write-Output $p.InstallLocation }'
  const out = (await runPowerShell(script)).trim()
  return out || undefined
}

export async function registerPackage(packageFamily: string, gameDir: string): Promise<void> {
  const name = packageFamily.split('_')[0]
  const manifest = join(gameDir, 'AppxManifest.xml')
  const script =
    '$ErrorActionPreference=\'Stop\';' +
    'try {' +
    `  $pkgs = Get-AppxPackage -Name ${name};` +
    '  foreach ($p in $pkgs) {' +
    `    if ($p.InstallLocation -ne '${gameDir.replace(/'/g, "''")}') {` +
    '      Remove-AppxPackage -Package $p.PackageFullName;' +
    '    }' +
    '  }' +
    `  Add-AppxPackage -Register '${manifest.replace(/'/g, "''")}' -ForceApplicationShutdown;` +
    '  Write-Output \'DISCO_REGISTER_OK\';' +
    '} catch {' +
    '  Write-Output ("DISCO_REGISTER_ERR:" + $_.Exception.Message);' +
    '}'
  const out = (await runPowerShell(script)).trim()
  if (out.includes('DISCO_REGISTER_OK')) {
    return
  }
  const lower = out.toLowerCase()
  if (lower.includes('0x80073cff') || lower.includes('developer')) {
    throw new DeveloperModeRequiredError()
  }
  throw new Error(out.replace(/^DISCO_REGISTER_ERR:/, '') || 'Failed to register the Bedrock package.')
}

export async function unregisterPackage(packageFamily: string, gameDir: string): Promise<void> {
  const name = packageFamily.split('_')[0]
  const script =
    '$ErrorActionPreference=\'SilentlyContinue\';' +
    `$pkgs = Get-AppxPackage -Name ${name};` +
    'foreach ($p in $pkgs) {' +
    `  if ($p.InstallLocation -eq '${gameDir.replace(/'/g, "''")}') {` +
    '    Remove-AppxPackage -Package $p.PackageFullName;' +
    '  }' +
    '}'
  await runPowerShell(script)
}

const DEV_MODE_KEY = 'HKLM:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\AppModelUnlock'

export async function isDeveloperModeEnabled(): Promise<boolean> {
  const script = '$ErrorActionPreference=\'SilentlyContinue\';' +
    `$v = (Get-ItemProperty -Path '${DEV_MODE_KEY}' -Name AllowDevelopmentWithoutDevLicense).AllowDevelopmentWithoutDevLicense;` +
    'Write-Output $v'
  const out = (await runPowerShell(script)).trim()
  return out === '1'
}

export async function enableDeveloperMode(): Promise<void> {
  const inner =
    `New-Item -Path '${DEV_MODE_KEY}' -Force | Out-Null; ` +
    `Set-ItemProperty -Path '${DEV_MODE_KEY}' -Name AllowDevelopmentWithoutDevLicense -Value 1 -Type DWord`
  const encoded = Buffer.from(inner, 'utf16le').toString('base64')
  await new Promise<void>((resolve, reject) => {
    const child = spawn('powershell.exe', [
      '-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command',
      `Start-Process powershell.exe -Verb RunAs -Wait -WindowStyle Hidden -ArgumentList '-NoProfile','-ExecutionPolicy','Bypass','-EncodedCommand','${encoded}'`,
    ], { windowsHide: true })
    let stderr = ''
    child.stderr.on('data', (d) => { stderr += d.toString() })
    child.on('error', reject)
    child.on('close', (code) => {
      if (code === 0) resolve()
      else reject(new Error(`Failed to enable Developer Mode (exit ${code}). ${stderr}`))
    })
  })
}

export async function readPackageVersion(gameDir: string): Promise<string | undefined> {
  try {
    const { readFile } = await import('fs-extra')
    const xml = await readFile(join(gameDir, 'AppxManifest.xml'), 'utf-8')
    const match = xml.match(/<Identity[^>]*\bVersion="([^"]+)"/)
    return match?.[1]
  } catch {
    return undefined
  }
}
