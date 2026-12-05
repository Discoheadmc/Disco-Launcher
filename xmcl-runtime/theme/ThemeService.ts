import { ThemeService as IThemeService, MediaData, StoredTheme, ThemeData, ThemeServiceKey } from '@xmcl/runtime-api'
import { open, openEntryReadStream, readAllEntries } from '@xmcl/unzip'
import { fileTypeFromFile as fromFile } from 'file-type'
import { createWriteStream } from 'fs'
import { copyFile, emptyDir, ensureDir, existsSync, move, readdir, readFile, readJSON, stat, unlink, writeFile, writeJson } from 'fs-extra'
import { basename, dirname, join } from 'path'
import { pipeline } from 'stream/promises'
import { Inject, LauncherAppKey } from '~/app'
import { AbstractService, ExposeServiceKey } from '~/service'
import { writeZipFile } from '~/util/zip'
import { LauncherApp } from '../app/LauncherApp'
import { ZipFile } from 'yazl'
import { getDesktopWallpaper } from './getDesktopWallpaper'

const MAX_CSS_SIZE = 1024 * 1024
const MAX_THEME_MEDIA_SIZE = 150 * 1024 * 1024
const CUSTOM_CSS_FILE = 'theme.css'

@ExposeServiceKey(ThemeServiceKey)
export class ThemeService extends AbstractService implements IThemeService {
  constructor(@Inject(LauncherAppKey) app: LauncherApp) {
    super(app, () => this.migrateThemeFolder())
  }

  private async migrateThemeFolder() {
    const oldThemesFolder = this.getAppDataPath('themes')
    const newMediaFolder = this.getAppDataPath('theme-media')
    const themeJsonPath = this.getAppDataPath('theme.json')

    if (!existsSync(oldThemesFolder)) {
      return
    }

    const defaultThemeFile = join(oldThemesFolder, 'default.json')
    if (!existsSync(defaultThemeFile)) {
      const files = await readdir(oldThemesFolder).catch(() => [])
      const jsonFiles = files.filter(f => f.endsWith('.json'))

      if (jsonFiles.length === 0) {
        const mediaFiles = files.filter(f => !f.endsWith('.json') && !f.endsWith('.xtheme'))
        if (mediaFiles.length > 0 && !existsSync(newMediaFolder)) {
          this.log(`Migrating ${mediaFiles.length} media files from themes/ to theme-media/`)
          await ensureDir(newMediaFolder)
          for (const file of mediaFiles) {
            const srcPath = join(oldThemesFolder, file)
            const dstPath = join(newMediaFolder, file)
            await move(srcPath, dstPath, { overwrite: true }).catch(() => { })
          }
        }
        return
      }

      const themeFile = join(oldThemesFolder, jsonFiles[0])
      const themeData = await readJSON(themeFile).catch(() => undefined) as ThemeData | undefined
      if (themeData) {
        await this.migrateThemeData(themeData, oldThemesFolder, newMediaFolder, themeJsonPath)
      }
      return
    }

    const themeData = await readJSON(defaultThemeFile).catch(() => undefined) as ThemeData | undefined
    if (!themeData) {
      return
    }

    await this.migrateThemeData(themeData, oldThemesFolder, newMediaFolder, themeJsonPath)
  }

  private async migrateThemeData(themeData: ThemeData, oldThemesFolder: string, newMediaFolder: string, themeJsonPath: string) {
    this.log('Migrating theme from old format to new format')

    const mediaUrls = new Set<string>()
    for (const asset of Object.values(themeData.assets ?? {})) {
      if (Array.isArray(asset)) {
        for (const media of asset) {
          if (media.url?.startsWith('http://launcher/theme-media/')) {
            mediaUrls.add(media.url)
          }
        }
      } else if (asset?.url?.startsWith('http://launcher/theme-media/')) {
        mediaUrls.add(asset.url)
      }
    }

    await ensureDir(newMediaFolder)

    for (const url of mediaUrls) {
      const fileName = url.substring('http://launcher/theme-media/'.length)
      const srcPath = join(oldThemesFolder, fileName)
      const dstPath = join(newMediaFolder, fileName)
      if (existsSync(srcPath)) {
        await move(srcPath, dstPath, { overwrite: true }).catch((e) => {
          this.warn(`Failed to move media file ${fileName}: ${e}`)
        })
      }
    }

    if (!existsSync(themeJsonPath)) {
      await writeJson(themeJsonPath, themeData, { spaces: 2 })
    }

    const files = await readdir(oldThemesFolder).catch(() => [])
    for (const file of files) {
      if (file.endsWith('.json')) {
        const srcPath = join(oldThemesFolder, file)
        const themeName = file.replace('.json', '')
        if (themeName === 'default' && existsSync(themeJsonPath)) {
          await unlink(srcPath).catch(() => { })
          continue
        }
        const storedThemeData = await readJSON(srcPath).catch(() => undefined) as ThemeData | undefined
        if (storedThemeData) {
          await this.createXTheme(storedThemeData, oldThemesFolder, join(oldThemesFolder, `${themeName}.xtheme`))
          await unlink(srcPath).catch(() => { })
        }
      }
    }

    this.log('Theme migration completed')
  }

  private async createXTheme(data: ThemeData, mediaSourceFolder: string, destinationFile: string) {
    const zipFile = new ZipFile()
    for (const asset of Object.values(data.assets ?? {})) {
      if (Array.isArray(asset)) {
        for (const media of asset) {
          const url = media.url
          const fileName = url.substring(url.lastIndexOf('/') + 1)
          const realPath = join(mediaSourceFolder, fileName)
          if (existsSync(realPath)) {
            zipFile.addFile(realPath, `assets/${fileName}`)
          }
        }
      } else if (asset?.url) {
        const url = asset.url
        const fileName = url.substring(url.lastIndexOf('/') + 1)
        const realPath = join(mediaSourceFolder, fileName)
        if (existsSync(realPath)) {
          zipFile.addFile(realPath, `assets/${fileName}`)
        }
      }
    }
    zipFile.addBuffer(Buffer.from(JSON.stringify(data, null, 2)), 'theme.json')
    const css = await this.getCustomCss()
    if (css) {
      zipFile.addBuffer(Buffer.from(css, 'utf-8'), CUSTOM_CSS_FILE)
    }
    await writeZipFile(zipFile, destinationFile)
  }

  async showMediaItemInFolder(url: string): Promise<void> {
    const path = this.getAppDataPath('theme-media', url.substring('http://launcher/theme-media/'.length))
    if (!existsSync(path)) {
      return
    }
    this.app.shell.showItemInFolder(path)
  }

  async getDesktopWallpaper(): Promise<string | undefined> {
    return getDesktopWallpaper(this.app.platform.os)
  }

  async addMedia(filePath: string): Promise<MediaData> {
    const fileStat = await stat(filePath).catch(() => undefined)
    if (fileStat && fileStat.size > MAX_THEME_MEDIA_SIZE) {
      throw new Error(`Media file is too large: ${Math.round(fileStat.size / 1024 / 1024)} MB (limit ${MAX_THEME_MEDIA_SIZE / 1024 / 1024} MB)`)
    }
    const fileType = await fromFile(filePath)
    if (fileType?.mime.startsWith('audio') || fileType?.mime.startsWith('video') || fileType?.mime.startsWith('image') || fileType?.mime.startsWith('font')) {
      const targetPath = this.getAppDataPath('theme-media', basename(filePath))
      await ensureDir(this.getAppDataPath('theme-media'))
      await copyFile(filePath, targetPath)
      return {
        url: 'http://launcher/theme-media/' + basename(filePath),
        type: fileType.mime.slice(0, fileType.mime.indexOf('/')) as 'audio' | 'video' | 'image' | 'font',
        mimeType: fileType.mime,
      }
    } else {
      throw new Error('Unsupported media type')
    }
  }

  async removeMedia(url: string): Promise<void> {
    const path = this.getAppDataPath('theme-media', url.substring('http://launcher/theme-media/'.length))
    if (!path.startsWith(this.getAppDataPath('theme-media'))) {
      return
    }
    const fileType = await fromFile(path).catch(() => undefined)
    if (fileType?.mime.startsWith('audio') || fileType?.mime.startsWith('video') || fileType?.mime.startsWith('image') || fileType?.mime.startsWith('font')) {
      await unlink(path).catch(() => { })
    }
  }

  async getCurrentTheme(): Promise<ThemeData | undefined> {
    const themeFile = this.getAppDataPath('theme.json')
    return readJSON(themeFile).catch(() => undefined) as Promise<ThemeData | undefined>
  }

  async setCurrentTheme(data: ThemeData): Promise<void> {
    const themeFile = this.getAppDataPath('theme.json')
    await writeJson(themeFile, data, { spaces: 2 })
  }

  async getStoredThemes(): Promise<StoredTheme[]> {
    const themesPath = this.getAppDataPath('themes')
    if (!existsSync(themesPath)) {
      return []
    }
    const files = await readdir(themesPath)
    const themes: StoredTheme[] = []
    for (const file of files) {
      if (file.endsWith('.xtheme')) {
        themes.push({
          name: file.replace('.xtheme', ''),
        })
      }
    }
    return themes
  }

  async saveThemeToStore(name: string): Promise<void> {
    const currentTheme = await this.getCurrentTheme()
    if (!currentTheme) {
      throw new Error('No current theme to save')
    }

    const themesPath = this.getAppDataPath('themes')
    await ensureDir(themesPath)

    const destinationFile = join(themesPath, `${name}.xtheme`)
    const mediaFolder = this.getAppDataPath('theme-media')

    await this.createXTheme(currentTheme, mediaFolder, destinationFile)
  }

  async loadThemeFromStore(name: string): Promise<ThemeData> {
    const themesPath = this.getAppDataPath('themes')
    const themeFile = join(themesPath, `${name}.xtheme`)

    if (!existsSync(themeFile)) {
      throw new Error('Theme not found')
    }

    return this.importTheme(themeFile)
  }

  async deleteStoredTheme(name: string): Promise<void> {
    const themesPath = this.getAppDataPath('themes')
    const themeFile = join(themesPath, `${name}.xtheme`)

    if (!existsSync(themeFile)) {
      throw new Error('Theme not found')
    }

    await unlink(themeFile)
  }

  async exportTheme(destinationFile: string): Promise<string> {
    const currentTheme = await this.getCurrentTheme()
    if (!currentTheme) {
      throw new Error('No current theme to export')
    }

    if (!destinationFile.endsWith('.xtheme')) {
      destinationFile += '.xtheme'
    }

    const mediaFolder = this.getAppDataPath('theme-media')
    await this.createXTheme(currentTheme, mediaFolder, destinationFile)

    return destinationFile
  }

  async importTheme(zipFilePath: string): Promise<ThemeData> {
    const zipFile = await open(zipFilePath)
    const entries = await readAllEntries(zipFile)
    const themeEntry = entries.find(e => e.fileName === 'theme.json')
    if (!themeEntry) {
      throw new Error('Invalid theme file: missing theme.json')
    }

    const readable = await openEntryReadStream(zipFile, themeEntry)
    const themeJsonContent = await new Promise<Buffer>((resolve, reject) => {
      const buffers: Buffer[] = []
      readable.on('data', (chunk) => { buffers.push(chunk) })
      readable.on('end', () => resolve(Buffer.concat(buffers)))
      readable.on('error', reject)
    })
    const data = JSON.parse(themeJsonContent.toString()) as ThemeData

    const mediaFolder = this.getAppDataPath('theme-media')
    await emptyDir(mediaFolder)

    let importedCss = ''
    const promises: Promise<void>[] = []
    for (const e of entries) {
      if (e.fileName === 'theme.json') {
        continue
      }
      if (e.fileName === CUSTOM_CSS_FILE) {
        const entryReadable = await openEntryReadStream(zipFile, e)
        const buffers: Buffer[] = []
        for await (const chunk of entryReadable) {
          buffers.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk))
        }
        importedCss = Buffer.concat(buffers).toString('utf-8')
        continue
      }
      if (e.fileName.startsWith('assets/')) {
        const fileName = e.fileName.substring('assets/'.length)
        if (!fileName) continue
        const filePath = join(mediaFolder, fileName)
        await ensureDir(dirname(filePath))
        const entryReadable = await openEntryReadStream(zipFile, e)
        const writable = createWriteStream(filePath)
        promises.push(pipeline(entryReadable, writable))
      }
    }

    await Promise.all(promises)

    await this.setCurrentTheme(data)

    const themeName = basename(zipFilePath, '.xtheme')
    const themesPath = this.getAppDataPath('themes')
    await ensureDir(themesPath)
    const destinationFile = join(themesPath, `${themeName}.xtheme`)
    await copyFile(zipFilePath, destinationFile)

    await this.setCustomCss(importedCss)

    return data
  }

  private getCustomCssPath() {
    return this.getAppDataPath(CUSTOM_CSS_FILE)
  }

  async getCustomCss(): Promise<string> {
    return readFile(this.getCustomCssPath(), 'utf-8').catch(() => '')
  }

  async setCustomCss(css: string): Promise<void> {
    if (css.length > MAX_CSS_SIZE) {
      throw new Error('CSS content exceeds maximum size of 1 MB')
    }
    await writeFile(this.getCustomCssPath(), css, 'utf-8')
    this.emit('custom-css-changed', css)
  }
}
