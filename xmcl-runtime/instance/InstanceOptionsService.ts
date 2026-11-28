import { type Frame, parse, encodeUnicodeEscapes, decodeUnicodeEscapes } from '@xmcl/gamesetting'
import {
  type EditGameSettingOptions,
  type EditShaderOptions,
  GameLanguageEntry,
  GameOptionsState,
  getInstanceGameOptionKey,
  type InstanceOptionsService as IInstanceOptionsService,
  InstanceOptionsServiceKey,
  parseShaderOptions,
  stringifyShaderOptions,
} from '@xmcl/runtime-api'
import { FSWatcher } from 'chokidar'
import { copyFile, ensureDir, ensureFile, readdir, readFile, readJson, rename, unlink, writeFile } from 'fs-extra'
import { basename, dirname, join, resolve, sep } from 'path'
import { open, readAllEntries, readEntry } from '@xmcl/unzip'
import { Inject, kGameDataPath, LauncherAppKey, type PathResolver } from '~/app'
import { AbstractService, ExposeServiceKey, ServiceStateManager } from '~/service'
import { LauncherApp } from '../app/LauncherApp'
import { AnyError, isSystemError } from '@xmcl/utils'
import {
  handleOnlyNotFound,
  hardLinkFiles,
  isHardLinked,
  missing,
  unHardLinkFiles,
} from '../util/fs'

import { requireString } from '../util/object'
import { existsSync } from 'fs'

/**
 * Top-level files under `<instance>/server/` that the agent / UI may read &
 * write directly. Restricted to a fixed allowlist so callers cannot read or
 * overwrite arbitrary paths.
 */
const SERVER_FILES = new Set([
  'server.properties',
  'eula.txt',
  'ops.json',
  'whitelist.json',
  'banned-ips.json',
  'banned-players.json',
  'usercache.json',
])

/**
 * Disco: display names for the Minecraft language codes the asset index lists.
 *
 * Versions from 1.19.2 on ship no `pack.mcmeta` in the client jar, and the
 * per-language files only carry `language.name` once downloaded, so the
 * launcher keeps its own table for the well-known codes. A code that is not
 * listed still shows in the dropdown - it just displays as its own code.
 */
const GAME_LANGUAGE_NAMES: Record<string, [string, string]> = {
  af_za: ['Afrikaans', ''],
  ar_sa: ['العربية', ''],
  ast_es: ['Asturianu', ''],
  az_az: ['Azərbaycan', ''],
  ba_ru: ['Башҡортса', ''],
  be_by: ['Беларуская', ''],
  bg_bg: ['Български', ''],
  br_f: ['Brezhoneg', ''],
  bs_ba: ['Bosanski', ''],
  ca_es: ['Català', ''],
  cs_cs: ['Čeština', ''],
  cy_gb: ['Cymraeg', ''],
  da_dk: ['Dansk', 'Danmark'],
  de_at: ['Österreichisch', 'Österreich'],
  de_de: ['Deutsch', 'Deutschland'],
  el_gr: ['Ελληνικά', ''],
  en_gb: ['English', 'United Kingdom'],
  en_pt: ['Pirate Speak', ''],
  en_ud: ['Anglish', ''],
  en_us: ['English', 'United States'],
  eo_uy: ['Esperanto', ''],
  es_ar: ['Español', 'Argentina'],
  es_cl: ['Español', 'Chile'],
  es_es: ['Español', 'España'],
  es_mx: ['Español', 'México'],
  es_uy: ['Español', 'Uruguay'],
  es_ve: ['Español', 'Venezuela'],
  et_ee: ['Eesti', ''],
  eu_es: ['Euskara', ''],
  fa_ir: ['فارسی', ''],
  fi_fi: ['Suomi', ''],
  fil_ph: ['Filipino', ''],
  fo_fo: ['Føroyskt', ''],
  fr_ca: ['Français', 'Canada'],
  fr_fr: ['Français', 'France'],
  fur_it: ['Furlan', ''],
  fy_nl: ['Frysk', ''],
  ga_ie: ['Gaeilge', ''],
  gd_gb: ['Gàidhlig', ''],
  gl_es: ['Galego', ''],
  haw_us: ['ʻŌlelo Hawaiʻi', ''],
  he_il: ['עברית', ''],
  hi_in: ['हिन्दी', ''],
  hr_hr: ['Hrvatski', ''],
  hu_hu: ['Magyar', ''],
  hy_am: ['Հայերեն', ''],
  id_id: ['Bahasa Indonesia', ''],
  ig_ng: ['Igbo', ''],
  is_is: ['Íslenska', ''],
  it_it: ['Italiano', 'Italia'],
  ja_jp: ['日本語', '日本'],
  ka_ge: ['ქართული', ''],
  kk_kz: ['Қазақша', ''],
  kn_in: ['ಕನ್ನಡ', ''],
  ko_kr: ['한국어', '한국'],
  kw_gb: ['Kernewek', ''],
  la_va: ['Latina', ''],
  lb_lu: ['Lëtzebuergesch', ''],
  lo_la: ['ລາວ', ''],
  lt_lt: ['Lietuvių', ''],
  lv_lv: ['Latviešu', ''],
  zh_cn: ['简体中文', '中国'],
  zh_hk: ['繁體中文', '香港'],
  zh_tw: ['繁體中文', ''],
  mk_mk: ['Македонски', ''],
  mn_mn: ['Монгол', ''],
  ms_my: ['Bahasa Melayu', ''],
  mt_mt: ['Malti', ''],
  nds_de: ['Plattdüütsch', ''],
  nl_be: ['Nederlands', 'België'],
  nl_nl: ['Nederlands', 'Nederland'],
  nn_no: ['Nynorsk', ''],
  no_no: ['Norsk', ''],
  oc_fr: ['Occitan', ''],
  pl_pl: ['Polski', 'Polska'],
  pt_br: ['Português', 'Brasil'],
  pt_pt: ['Português', 'Portugal'],
  ro_ro: ['Română', ''],
  ru_ru: ['Русский', 'Россия'],
  se_no: ['Davvisámegiella', ''],
  sk_sk: ['Slovenčina', ''],
  sl_sl: ['Slovenščina', ''],
  so_so: ['Soomaali', ''],
  sq_al: ['Shqip', ''],
  sr_cs: ['Српски', ''],
  sv_se: ['Svenska', 'Sverige'],
  sw_ke: ['Kiswahili', ''],
  ta_in: ['தமிழ்', ''],
  th_th: ['ภาษาไทย', ''],
  tl_ph: ['Tagalog', ''],
  tok: ['Toki Pona', ''],
  tr_tr: ['Türkçe', 'Türkiye'],
  tt_ru: ['Татарча', ''],
  uk_ua: ['Українська', 'Україна'],
  val_es: ['Valencià', ''],
  vec_it: ['Vèneto', ''],
  vi_vn: ['Tiếng Việt', 'Việt Nam'],
  yi_de: ['ייִדיש', ''],
  yo_ng: ['Yorùbá', ''],
}

/**
 * The service to watch game setting (options.txt) and shader options (optionsshader.txt)
 */
@ExposeServiceKey(InstanceOptionsServiceKey)
export class InstanceOptionsService extends AbstractService implements IInstanceOptionsService {
  constructor(
    @Inject(LauncherAppKey) app: LauncherApp,
    @Inject(kGameDataPath) private getPath: PathResolver,
  ) {
    super(app)
  }

  getServerProperties(instancePath: string): Promise<Record<string, string>> {
    const path = join(instancePath, 'server', 'server.properties')
    const content = readFile(path, 'utf-8').catch(() => '')
    const properties = content.then((content) => {
      const lines = content.split('\n').filter((v) => v.trim().length > 0)
      const mapped = lines.map((l) => l.split('='))
      return mapped.reduce((a, b) => Object.assign(a, { [b[0]]: b[1] }), {})
    })
    return properties
  }

  async setServerProperties(
    instancePath: string,
    properties: Record<string, string | number | boolean>,
  ): Promise<void> {
    const path = join(instancePath, 'server', 'server.properties')
    const original = await this.getServerProperties(instancePath)
    const merged = Object.assign(original, properties)
    const content =
      Object.entries(merged)
        .map(([k, v]) => `${k}=${v}`)
        .join('\n') + '\n'
    await ensureFile(path)
    await writeFile(path, content)
  }

  /**
   * Resolve a top-level server file to its absolute path, rejecting anything
   * that is not in the {@link SERVER_FILES} allowlist (including subpaths and
   * path traversal).
   */
  #resolveServerFile(instancePath: string, file: string) {
    if (basename(file) !== file || !SERVER_FILES.has(file)) {
      throw new AnyError('ServerFileError', `Invalid or unsupported server file: ${file}`)
    }
    return join(instancePath, 'server', file)
  }

  async getServerFile(instancePath: string, file: string): Promise<string> {
    const target = this.#resolveServerFile(instancePath, file)
    const content = await readFile(target, 'utf-8').catch(handleOnlyNotFound)
    return content ?? ''
  }

  async setServerFile(instancePath: string, file: string, content: string): Promise<void> {
    const target = this.#resolveServerFile(instancePath, file)
    await ensureFile(target)
    await writeFile(target, content)
  }

  /**
   * Disco: the languages the instance's own Minecraft version offers.
   *
   * The version may not be downloaded yet (a freshly created instance), so
   * every source is optional: the asset index decides which languages exist,
   * the client jar's `pack.mcmeta` supplies their names, and the built-in list
   * covers the rest.
   */
  async getGameLanguages(instancePath: string): Promise<{ languages: GameLanguageEntry[]; approximate: boolean }> {
    try {
      const id = await readJson(join(instancePath, 'instance.json'))
        .then((v: any) => v?.runtime?.minecraft ?? '')
        .catch(() => '')
      if (!id) return this.#fallbackGameLanguages()

      // Which languages the version ships — the asset index.
      const versionJsonPath = this.getPath('versions', id, `${id}.json`)
      const assetsId = await readJson(versionJsonPath)
        .then((v: any) => (typeof v?.assets === 'string' ? v.assets : ''))
        .catch(() => '')
      const codes = new Set<string>()
      if (assetsId) {
        const indexPath = this.getPath('assets', 'indexes', `${assetsId}.json`)
        const objects = await readJson(indexPath)
          .then((v: any) => (v?.objects && typeof v.objects === 'object' ? v.objects as Record<string, unknown> : undefined))
          .catch(() => undefined)
        for (const key of Object.keys(objects ?? {})) {
          if (!key.startsWith('minecraft/lang/') || !key.endsWith('.json')) continue
          const code = key.slice('minecraft/lang/'.length, -'.json'.length)
          if (code) codes.add(code)
        }
      }

      // Their names/regions — the client jar's pack.mcmeta.
      const meta: Record<string, { name?: string; region?: string }> = {}
      const jarPath = this.getPath('versions', id, `${id}.jar`)
      if (existsSync(jarPath)) {
        try {
          const zip = await open(jarPath)
          const entry = (await readAllEntries(zip)).find(e => e.fileName === 'pack.mcmeta')
          if (entry) {
            const buffer = await readEntry(zip, entry)
            const parsed = JSON.parse(buffer.toString('utf-8')) as any
            const language = parsed?.language
            if (language && typeof language === 'object') {
              for (const [code, value] of Object.entries(language)) {
                const v = value as any
                meta[code] = { name: typeof v?.name === 'string' ? v.name : undefined, region: typeof v?.region === 'string' ? v.region : undefined }
              }
            }
          }
        } catch {
          // An unreadable jar leaves the names empty; the codes still show.
        }
      }

      if (codes.size === 0) return this.#fallbackGameLanguages()

      // pack.mcmeta may carry a few codes the asset index lacks (custom
      // languages); include them so the list stays what the game would show.
      for (const code of Object.keys(meta)) codes.add(code)
      // en_us ships inside the client jar, so the asset index of a 1.19.2+
      // version does not list it - it is the game default either way.
      codes.add('en_us')

      // 1.19.2+ ships no pack.mcmeta in the client jar, so the names come from
      // the launcher's own table for those versions; pack.mcmeta (≤1.19.1) and
      // the per-language asset objects still take precedence when present.
      const languages = [...codes]
        .map(code => {
          const builtin = GAME_LANGUAGE_NAMES[code]
          return {
            code,
            name: meta[code]?.name || builtin?.[0] || code,
            region: meta[code]?.region || builtin?.[1] || '',
          }
        })
        .sort((a, b) => a.name.localeCompare(b.name))
      return { languages, approximate: false }
    } catch (e) {
      this.warn(`Failed to read game languages for ${instancePath}`)
      this.warn(e as Error)
      return this.#fallbackGameLanguages()
    }
  }

  /** Disco: a small, always-available list with native names. */
  #fallbackGameLanguages(): { languages: GameLanguageEntry[]; approximate: boolean } {
    const codes = Object.keys(GAME_LANGUAGE_NAMES)
    return {
      languages: codes
        .map(code => ({ code, name: GAME_LANGUAGE_NAMES[code][0], region: GAME_LANGUAGE_NAMES[code][1] }))
        .sort((a, b) => a.name.localeCompare(b.name)),
      approximate: true,
    }
  }

  /**
   * Resolve a `config/`-relative path to an absolute path, guarding against
   * path traversal (e.g. `../options.txt`). Throws if the resolved path would
   * escape the instance `config` directory.
   */
  #resolveConfigPath(instancePath: string, filePath: string) {
    const configDir = resolve(instancePath, 'config')
    const target = resolve(configDir, filePath)
    if (target !== configDir && !target.startsWith(configDir + sep)) {
      throw new AnyError('ConfigPathError', `Invalid config path: ${filePath}`)
    }
    return target
  }

  async getInstanceConfigFiles(instancePath: string): Promise<string[]> {
    const configDir = join(instancePath, 'config')
    const result: string[] = []
    const walk = async (dir: string, prefix: string) => {
      if (!existsSync(dir)) return
      const entries = await readdir(dir, { withFileTypes: true })
      for (const entry of entries) {
        const rel = prefix ? `${prefix}/${entry.name}` : entry.name
        if (entry.isDirectory()) {
          await walk(join(dir, entry.name), rel)
        } else if (entry.isFile()) {
          result.push(rel)
        }
      }
    }
    await walk(configDir, '')
    return result
  }

  async getInstanceConfig(instancePath: string, filePath: string): Promise<string> {
    const target = this.#resolveConfigPath(instancePath, filePath)
    return readFile(target, 'utf-8')
  }

  async setInstanceConfig(instancePath: string, filePath: string, content: string): Promise<void> {
    const target = this.#resolveConfigPath(instancePath, filePath)
    await ensureDir(dirname(target))
    await writeFile(target, content)
  }

  async removeInstanceConfig(instancePath: string, filePath: string): Promise<void> {
    const target = this.#resolveConfigPath(instancePath, filePath)
    await unlink(target)
  }

  async getEULA(instancePath: string): Promise<boolean> {
    const optionsPath = join(instancePath, 'server', 'eula.txt')
    try {
      const content = await readFile(optionsPath, 'utf-8')
      return content.includes('eula=true')
    } catch {
      return false
    }
  }

  async setEULA(instancePath: string, value: boolean): Promise<void> {
    const optionsPath = join(instancePath, 'server', 'eula.txt')
    await ensureFile(optionsPath)
    return writeFile(optionsPath, `eula=${Boolean(value)}`)
  }

  async watch(path: string) {
    requireString(path)
    const stateManager = await this.app.registry.get(ServiceStateManager)
    return stateManager.registerOrGet(
      getInstanceGameOptionKey(path),
      async ({ defineAsyncOperation }) => {
        const state = new GameOptionsState()

        const loadShaderOptions = defineAsyncOperation(async (path: string) => {
          try {
            const result = await this.getShaderOptions(path)
            state.shaderPackSet(result.shaderPack)
          } catch (e) {
            if (isSystemError(e)) {
              this.warn(`An error ocurred during load shader options of ${path}.`)
              this.warn(e)
            }
          }
        })

        const loadOptions = defineAsyncOperation(async (path: string) => {
          try {
            const result = await this.getGameOptions(path)
            state.gameOptionsSet(result)
          } catch (e) {
            if (isSystemError(e)) {
              this.warn(`An error ocurred during parse game options of ${path}.`)
              this.warn(e)
            }
          }
        })

        const loadEula = defineAsyncOperation(async (path: string) => {
          try {
            const result = await this.getEULA(path)
            state.eulaSet(result)
          } catch (e) {
            if (isSystemError(e)) {
              this.warn(`An error ocurred during parse eula of ${path}.`)
              this.warn(e)
            }
          }
        })

        this.log(`Start to watch instance options.txt in ${path}`)

        const watcher = new FSWatcher({
          cwd: path,
          ignorePermissionErrors: true,
        })
        const dispose = () => {
          watcher.close()
        }

        watcher
          .on('all', (event, file) => {
            if (basename(file) === 'options.txt') {
              loadOptions(path)
            } else if (basename(file) === 'optionsshaders.txt') {
              loadShaderOptions(path)
            } else if (basename(file) === 'eula.txt') {
              loadEula(path)
            } else if (event === 'unlinkDir' && !file) {
              dispose()
            }
          })
          .add('options.txt')
          .add('optionsshaders.txt')
          .add(join('server', 'eula.txt'))

        return [state, dispose]
      },
    )
  }

  /**
   * Load `optionsshader.txt` file
   */
  async getShaderOptions(instancePath: string) {
    const optionsPath = join(instancePath, 'optionsshaders.txt')

    const content = await readFile(optionsPath, 'utf-8').catch((e) => '')
    const options = parseShaderOptions(content)

    return options
  }

  async isGameOptionsLinked(instancePath: string) {
    const rootGameOptions = this.getPath('options.txt')
    const instanceGameOptions = join(instancePath, 'options.txt')

    const isLinked = await isHardLinked(rootGameOptions, instanceGameOptions)

    return isLinked
  }

  async linkGameOptions(instancePath: string) {
    const rootGameOptions = this.getPath('options.txt')
    const instanceGameOptions = join(instancePath, 'options.txt')

    await hardLinkFiles(rootGameOptions, instanceGameOptions)
  }

  async unlinkGameOptions(instancePath: string) {
    const rootGameOptions = this.getPath('options.txt')
    const instanceGameOptions = join(instancePath, 'options.txt')

    await unHardLinkFiles(rootGameOptions, instanceGameOptions)
  }

  async getGameOptions(instancePath: string, options: { createIfMissing?: boolean } = {}) {
    const optionsPath = join(instancePath, 'options.txt')
    const result = await readFile(optionsPath, 'utf-8').then(parse, async (e) => {
      if (isSystemError(e) && e.code === 'ENOENT') {
        if (
          options.createIfMissing !== false &&
          !existsSync(join(instancePath, 'config', 'yosby', 'options.txt')) &&
          !existsSync(join(instancePath, 'config', 'yosbr', 'options.txt')) &&
          !existsSync(join(instancePath, 'config', 'defaultoptions'))
        ) {
          await writeFile(optionsPath, `lang:${this.app.host.getLocale().replace('-', '_')}\n`)
        }
      }
      return {} as Frame
    })

    if (typeof result.resourcePacks === 'string') {
      const raw = result.resourcePacks
      try {
        result.resourcePacks = JSON.parse(raw)
      } catch (e) {
        // options.txt's `resourcePacks:` line stores a JSON array on a
        // single line. We've observed truncated values in telemetry
        // (issue #1469 — partial writes by other launchers / crashes
        // mid-save: `[`, `["`, `["vanilla","fabric","file/Foo.zip"`).
        // Salvage what we can with a lenient regex, then silently fall
        // back to `[]`. The previous explicit telemetry probe was kept
        // only until we could see the pattern — we now have plenty of
        // samples; sending it as an exception every time pollutes
        // App Insights for no operational gain.
        const recovered: string[] = []
        const re = /"((?:[^"\\]|\\.)*)"/g
        let m: RegExpExecArray | null
        while ((m = re.exec(raw))) {
          try {
            recovered.push(JSON.parse('"' + m[1] + '"'))
          } catch {
            // ignore individual decode errors
          }
        }
        result.resourcePacks = recovered
      }
    }

    return result
  }

  async editIrisShaderOptions(options: EditShaderOptions): Promise<void> {
    const instancePath = options.instancePath
    const pack = options.shaderPack
    await this.#editShaderOptions(pack, instancePath, 'iris.properties')
  }

  async getIrisShaderOptions(instancePath: string): Promise<Record<string, string>> {
    return this.#getProperties(instancePath, 'iris.properties')
  }

  async editOculusShaderOptions(options: EditShaderOptions): Promise<void> {
    const instancePath = options.instancePath
    const pack = options.shaderPack
    await this.#editShaderOptions(pack, instancePath, 'oculus.properties')
  }

  async getOculusShaderOptions(instancePath: string): Promise<Record<string, string>> {
    return this.#getProperties(instancePath, 'oculus.properties')
  }

  async #editShaderOptions(pack: string, instancePath: string, name: string) {
    const current = await this.#getProperties(instancePath, name)
    current.shaderPack = pack
    current.enableShaders = pack ? 'true' : 'false'
    const configFile = join(instancePath, 'config', name)
    await ensureDir(join(instancePath, 'config'))
    await writeFile(
      configFile,
      Object.entries(current)
        .filter(([k, v]) => !!k && !!v)
        .map(([k, v]) => `${k}=${encodeUnicodeEscapes(v)}`)
        .join('\n') + '\n',
    )
  }

  async #getProperties(instancePath: string, name: string) {
    const filePath = join(instancePath, 'config', name)

    const content = await readFile(filePath, 'utf-8').catch(handleOnlyNotFound)
    if (!content) {
      return {}
    }
    const lines = content.split('\n').map((l) => l.split('=').map((s) => s.trim()))
    const options = lines.reduce((a, b) => Object.assign(a, { [b[0]]: b[1] }), {}) as Record<
      string,
      string
    >
    // Decode Java-style unicode escape sequences
    for (const key of Object.keys(options)) {
      if (typeof options[key] === 'string') {
        options[key] = decodeUnicodeEscapes(options[key])
      }
    }
    return options
  }

  async editShaderOptions(options: EditShaderOptions): Promise<void> {
    const { instancePath, ...patch } = options
    const current = await this.getShaderOptions(instancePath)
    Object.assign(current, patch)

    const configFile = join(instancePath, 'optionsshaders.txt')
    await writeFile(configFile, stringifyShaderOptions(current))
  }

  async editGameSetting(options: EditGameSettingOptions) {
    const instancePath = options.instancePath
    const current = await this.getGameOptions(instancePath)

    const diff: Frame = {}
    for (const key of Object.keys(options)) {
      if (key === 'instancePath') continue
      if ((current as any)[key] !== (options as any)[key]) {
        ;(diff as any)[key] = (options as any)[key]
      }
    }
    if (diff.lang) {
      diff.lang = diff.lang.toLowerCase().replace('-', '_')
    }
    if (options.resourcePacks && !current.resourcePacks) {
      diff.resourcePacks = options.resourcePacks
    }
    if (Object.keys(diff).length > 0) {
      this.log(`Edit gamesetting: ${JSON.stringify(diff, null, 4)} to ${instancePath}`)
      const optionsTxtPath = join(instancePath, 'options.txt')

      // Patch the raw file line-by-line so keys we are not changing keep their
      // exact formatting and order — only the changed lines are rewritten.
      let raw = ''
      try {
        raw = await readFile(optionsTxtPath, 'utf-8')
      } catch {
        raw = ''
      }
      const eol = raw.includes('\r\n') ? '\r\n' : '\n'
      const serialize = (key: string, value: any) =>
        typeof value === 'string' ? `${key}:${value}` : `${key}:${JSON.stringify(value)}`
      const seen = new Set<string>()
      const outLines = (raw.length ? raw.split(/\r?\n/) : []).map((line) => {
        const i = line.indexOf(':')
        if (i <= 0) return line
        const key = line.slice(0, i)
        if (key in diff) {
          seen.add(key)
          return serialize(key, (diff as any)[key])
        }
        return line
      })
      for (const [key, value] of Object.entries(diff)) {
        if (!seen.has(key)) outLines.push(serialize(key, value))
      }
      let content = outLines.join(eol)
      if (!content.endsWith(eol)) content += eol

      // Keep a single rolling backup of the previous file so a bad edit can be
      // recovered manually, then write through a temp file + rename so an
      // interrupted write can never leave a half-written options.txt behind.
      if (existsSync(optionsTxtPath)) {
        await copyFile(optionsTxtPath, optionsTxtPath + '.bak').catch(() => undefined)
      }
      const tempPath = optionsTxtPath + '.tmp'
      try {
        await writeFile(tempPath, content)
        await rename(tempPath, optionsTxtPath)
      } catch (e) {
        await unlink(tempPath).catch(() => undefined)
        throw e
      }
    }
  }

  async showOptionsFileInFolder(path: string) {
    const optionTxt = join(path, 'options.txt')
    if (await missing(optionTxt)) {
      this.app.shell.openDirectory(path)
    } else {
      this.app.shell.showItemInFolder(optionTxt)
    }
  }

  async showShaderOptionsInFolder(path: string) {
    const optionTxt = join(path, 'optionsshaders.txt')
    if (await missing(optionTxt)) {
      this.app.shell.openDirectory(path)
    } else {
      this.app.shell.showItemInFolder(optionTxt)
    }
  }
}
