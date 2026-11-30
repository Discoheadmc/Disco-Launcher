import { Platform } from '@xmcl/runtime-api'
import { ensureDir, mkdir, mkdtemp, rm, writeFile } from 'fs-extra'
import { tmpdir } from 'os'
import { join } from 'path'
import { describe, expect, it } from 'vitest'
import { validateDirectory } from './validate'

const platform: Platform = { os: 'windows', arch: 'x64', osRelease: '' }

describe('validateDirectory', () => {
  it('accepts an empty writable directory', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'validate-ok-'))
    try {
      await expect(validateDirectory(platform, dir)).resolves.toBeUndefined()
    } finally {
      await rm(dir, { recursive: true, force: true })
    }
  })

  it('warns when the path is a standard .minecraft folder', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'validate-mc-'))
    try {
      // An existing, writable, empty .minecraft directory reaches the warning.
      await ensureDir(join(dir, '.minecraft'))
      await expect(validateDirectory(platform, join(dir, '.minecraft'))).resolves.toBe('minecraft')
    } finally {
      await rm(dir, { recursive: true, force: true })
    }
  })

  it('warns when the path is under Program Files', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'validate-pf-'))
    try {
      await expect(validateDirectory(platform, join(dir, 'Program Files', 'data'))).resolves.toBe('programfiles')
      await expect(validateDirectory(platform, join(dir, 'Program Files (x86)', 'data'))).resolves.toBe('programfiles')
    } finally {
      await rm(dir, { recursive: true, force: true })
    }
  })

  it('warns on very long windows paths', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'validate-long-'))
    try {
      await expect(validateDirectory(platform, join(dir, 'x'.repeat(210)))).resolves.toBe('longpath')
    } finally {
      await rm(dir, { recursive: true, force: true })
    }
  })

  it('rejects invalid characters', async () => {
    await expect(validateDirectory(platform, 'C:\\games\\<bad>')).resolves.toBe('invalidchar')
  })

  it('rejects the drive root', async () => {
    await expect(validateDirectory(platform, 'C:\\')).resolves.toBe('bad')
  })

  it('warns that a non-empty directory already has content', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'validate-exists-'))
    try {
      await writeFile(join(dir, 'file.txt'), 'data')
      await expect(validateDirectory(platform, dir)).resolves.toBe('exists')
    } finally {
      await rm(dir, { recursive: true, force: true })
    }
  })

  it('creates and then removes a missing directory to test writability', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'validate-mk-'))
    try {
      const target = join(dir, 'games', 'data')
      await expect(validateDirectory(platform, target)).resolves.toBeUndefined()
    } finally {
      await rm(dir, { recursive: true, force: true })
    }
  })
})