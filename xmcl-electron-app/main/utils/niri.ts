import { platform } from 'os'
import { join, basename } from 'path'
import { readlinkSync, readdirSync, readFileSync } from 'fs-extra'

function detectNiri(): boolean {
  if (platform() !== 'linux') {
    return false
  }

  if (process.env.XDG_CURRENT_DESKTOP?.toLowerCase() === 'niri') {
    return true
  }

  try {
    const procDirs = readdirSync('/proc').filter(dir => /^\d+$/.test(dir))
    for (const pid of procDirs) {
      try {
        const commPath = join('/proc', pid, 'comm')
        const comm = readFileSync(commPath, 'utf8').trim()
        if (comm === 'niri') {
          const exePath = readlinkSync(join('/proc', pid, 'exe'))
          if (basename(exePath) === 'niri') {
            return true
          }
        }
      } catch {
        // Process may have exited, continue
      }
    }
  } catch {
    // /proc not accessible, skip process detection
  }

  return false
}

export const isNiri = detectNiri()
