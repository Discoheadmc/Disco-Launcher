import { ResourceDomain } from '@xmcl/resource'
import {
  convertBlueprint,
  getBlockCount,
  getMaterialList,
  isAir,
  readBlueprint,
  ReplaceMode,
  replaceBlocks,
  writeBlueprint,
  BlueprintFormat,
} from '@xmcl/schematic'
import { FileSystem, openFileSystem } from '@xmcl/system'
import {
  BlueprintConvertOptions,
  BlueprintInfo,
  BlueprintReplaceOptions,
  InstanceBlueprintsService as IInstanceBlueprintsService,
  InstanceBlueprintsServiceKey,
} from '@xmcl/runtime-api'
import { pathExists, readdir, readFile, readJson, writeFile } from 'fs-extra'
import { isAbsolute, join } from 'path'
import { Inject, kGameDataPath, LauncherAppKey, type PathResolver } from '~/app'
import { kResourceManager } from '~/resource'
import { ExposeServiceKey } from '~/service'
import { LauncherApp } from '../app/LauncherApp'
import { AbstractInstanceDomainService } from './AbstractInstanceDomainService'

interface TexContext {
  nsJar: Map<string, string>
  fs: Map<string, Promise<FileSystem | null>>
  png: Map<string, Buffer | null>
  lang: Map<string, Promise<Record<string, string>>>
  touch: () => void
}

@ExposeServiceKey(InstanceBlueprintsServiceKey)
export class InstanceBlueprintsService extends AbstractInstanceDomainService implements IInstanceBlueprintsService {
  private texContext?: Promise<TexContext>

  constructor(
    @Inject(LauncherAppKey) app: LauncherApp,
    @Inject(kGameDataPath) private getPath: PathResolver,
  ) {
    super(app, ResourceDomain.Blueprints)

    app.protocol.registerHandler('http', async ({ request, response }) => {
      if (request.url.host !== 'launcher' || request.url.pathname !== '/block-texture') {
        return
      }
      const block = request.url.searchParams.get('block')
      if (!block) {
        response.status = 400
        return
      }
      const png = await this.getBlockTexturePng(block).catch(() => undefined)
      if (!png) {
        response.status = 404
        return
      }
      response.status = 200
      response.headers['content-type'] = 'image/png'
      response.headers['cache-control'] = 'public, max-age=604800, immutable'
      response.body = png
    })
  }

  private resolveFile(instancePath: string, fileName: string) {
    if (isAbsolute(fileName)) return fileName
    return join(instancePath, this.domain, fileName)
  }

  async getBlueprintInfo(instancePath: string, fileName: string): Promise<BlueprintInfo> {
    const path = this.resolveFile(instancePath, fileName)
    const data = await readFile(path)
    const blueprint = await readBlueprint(data, path)
    const { size, palette, blocks } = blueprint
    const air = palette.map((s) => isAir(s))
    const voxels: number[] = []
    for (let y = 0; y < size.y; y++) {
      for (let z = 0; z < size.z; z++) {
        for (let x = 0; x < size.x; x++) {
          const idx = blocks[x + size.x * (z + size.z * y)]
          if (air[idx]) continue
          voxels.push(x, y, z, idx)
        }
      }
    }
    return {
      format: blueprint.format,
      name: blueprint.name,
      author: blueprint.author,
      description: blueprint.description,
      dataVersion: blueprint.dataVersion,
      size: blueprint.size,
      blockCount: getBlockCount(blueprint),
      materials: getMaterialList(blueprint),
      palette: palette.map((s) => ({ name: s.name, properties: s.properties })),
      voxels,
    }
  }

  private async getBlockTexturePng(block: string): Promise<Buffer | undefined> {
    if (!block || block === 'minecraft:air') return undefined
    const ctx = await this.getTexContext()
    ctx.touch()
    const memo = ctx.png.get(block)
    if (memo !== undefined) return memo ?? undefined

    const png = await this.resolveBlockTexturePng(ctx, block)
    ctx.png.set(block, png ?? null)
    return png
  }

  private async resolveBlockTexturePng(ctx: TexContext, block: string): Promise<Buffer | undefined> {
    const read = async (namespace: string, assetPath: string): Promise<Buffer | undefined> => {
      const fs = await this.ensureNamespaceFs(ctx, namespace)
      if (!fs) return undefined
      try {
        return Buffer.from(await fs.readFileBuffered(assetPath))
      } catch {
        return undefined
      }
    }

    const [namespace, name] = splitNamespaced(block)
    const direct = await read(namespace, `assets/${namespace}/textures/block/${name}.png`)
    if (direct) return direct

    const modelBytes = await read(namespace, `assets/${namespace}/models/block/${name}.json`)
    if (modelBytes) {
      try {
        const model = JSON.parse(modelBytes.toString('utf-8'))
        const ref = pickTextureRef(model.textures ?? {})
        if (ref) {
          const [texNs, texPath] = splitNamespaced(ref)
          return await read(texNs, `assets/${texNs}/textures/${texPath}.png`)
        }
      } catch {
        // ignore malformed model
      }
    }
    return undefined
  }

  async getBlockNames(blocks: string[], locale: string): Promise<Record<string, string>> {
    const mcLang = toMcLang(locale)
    const result: Record<string, string> = {}
    const ctx = await this.getTexContext()
    ctx.touch()

    const namespaces = new Set(blocks.map((b) => splitNamespaced(b)[0]))
    const langByNs = new Map<string, Record<string, string>>()
    await Promise.all([...namespaces].map(async (ns) => { langByNs.set(ns, await this.getLang(ctx, ns, mcLang)) }))

    for (const block of blocks) {
      const [namespace, name] = splitNamespaced(block)
      const lang = langByNs.get(namespace)
      const translated = lang?.[`block.${namespace}.${name}`]
      if (translated) result[block] = translated
    }
    return result
  }

  private getLang(ctx: TexContext, namespace: string, mcLang: string): Promise<Record<string, string>> {
    const cacheKey = `${namespace}|${mcLang}`
    let pending = ctx.lang.get(cacheKey)
    if (pending) return pending
    pending = (async () => {
      const lang: Record<string, string> = {}
      const fs = await this.ensureNamespaceFs(ctx, namespace)

      await assignJarLang(fs, namespace, 'en_us', lang)

      if (mcLang !== 'en_us') {
        await assignJarLang(fs, namespace, mcLang, lang)
        if (namespace === 'minecraft') {
          const fromAssets = await this.getVanillaLangFromAssets(mcLang).catch(() => undefined)
          if (fromAssets) Object.assign(lang, fromAssets)
        }
      }

      return lang
    })()
    ctx.lang.set(cacheKey, pending)
    return pending
  }

  private async getVanillaLangFromAssets(mcLang: string): Promise<Record<string, string> | undefined> {
    const root = this.getPath()
    const indexesDir = join(root, 'assets', 'indexes')
    const indexFiles = (await readdir(indexesDir).catch(() => [] as string[]))
      .filter((f) => f.endsWith('.json'))
      .sort((a, b) => b.localeCompare(a, undefined, { numeric: true }))
    const langKey = `minecraft/lang/${mcLang}.json`
    for (const file of indexFiles) {
      const index = await readJson(join(indexesDir, file)).catch(() => undefined)
      const hash = index?.objects?.[langKey]?.hash
      if (typeof hash === 'string' && hash.length >= 2) {
        const objPath = join(root, 'assets', 'objects', hash.slice(0, 2), hash)
        const data = await readJson(objPath).catch(() => undefined)
        if (data && typeof data === 'object') return data as Record<string, string>
      }
    }
    return undefined
  }

  private getTexContext(): Promise<TexContext> {
    if (this.texContext) return this.texContext
    this.texContext = (async () => {
      const nsJar = await this.buildNamespaceJarMap().catch(() => new Map<string, string>())
      const fs = new Map<string, Promise<FileSystem | null>>()
      let timer: ReturnType<typeof setTimeout>
      const dispose = () => {
        this.log('Evicting idle texture jar handles')
        this.texContext = undefined
        for (const pending of fs.values()) {
          pending.then((f) => { try { f?.close() } catch { /* ignore */ } }).catch(() => { /* ignore */ })
        }
      }
      const touch = () => {
        this.log('Touching texture jar handles')
        clearTimeout(timer)
        timer = setTimeout(dispose, 60_000)
      }
      const ctx: TexContext = { nsJar, fs, png: new Map(), lang: new Map(), touch }
      touch()
      return ctx
    })()
    return this.texContext
  }

  private ensureNamespaceFs(ctx: TexContext, namespace: string): Promise<FileSystem | undefined> {
    let pending = ctx.fs.get(namespace)
    if (!pending) {
      pending = (async (): Promise<FileSystem | null> => {
        if (namespace === 'minecraft') {
          return (await this.resolveVanillaFs()) ?? null
        }
        const jar = ctx.nsJar.get(namespace)
        if (!jar) return null
        return (await openFileSystem(jar).catch(() => undefined)) ?? null
      })()
      ctx.fs.set(namespace, pending)
    }
    return pending.then((fs) => fs ?? undefined)
  }

  private async resolveVanillaFs(): Promise<FileSystem | undefined> {
    const versionsDir = join(this.getPath(), 'versions')
    const dirs = await readdir(versionsDir).catch(() => [] as string[])
    const isVanilla = (d: string) => /^\d+(\.\d+)+$/.test(d)
    const sorted = [...dirs].sort((a, b) => {
      const av = isVanilla(a)
      const bv = isVanilla(b)
      if (av !== bv) return av ? -1 : 1
      return b.localeCompare(a, undefined, { numeric: true })
    })
    for (const dir of sorted) {
      const jar = join(versionsDir, dir, `${dir}.jar`)
      if (!await pathExists(jar)) continue
      const fs = await openFileSystem(jar).catch(() => undefined)
      if (!fs) continue
      try {
        await fs.readFile('assets/minecraft/textures/block/stone.png')
        return fs
      } catch {
        // missing sentinel or broken jar
      }
      try { fs.close() } catch { /* ignore */ }
    }
    return undefined
  }

  private async buildNamespaceJarMap(): Promise<Map<string, string>> {
    const map = new Map<string, string>()
    const resourceManager = await this.app.registry.getOrCreate(kResourceManager)
    if (!resourceManager?.context) return map
    const root = resourceManager.context.root
    const rows = await resourceManager.context.db
      .selectFrom('snapshots')
      .innerJoin('resources', 'snapshots.sha1', 'resources.sha1')
      .select([
        'snapshots.domainedPath as domainedPath',
        'resources.forge as forge',
        'resources.fabric as fabric',
        'resources.neoforge as neoforge',
        'resources.quilt as quilt',
        'resources.liteloader as liteloader',
      ])
      .where('snapshots.domainedPath', 'like', '%mods/%')
      .execute()
      .catch(() => [] as any[])
    for (const row of rows as any[]) {
      const domainedPath = row.domainedPath as string
      if (!domainedPath || !domainedPath.endsWith('.jar')) continue
      const jar = join(root, domainedPath)
      for (const id of modIdsOf(row)) {
        if (id && !map.has(id)) map.set(id, jar)
      }
    }
    return map
  }

  async convertBlueprint(options: BlueprintConvertOptions): Promise<string> {
    const path = this.resolveFile(options.instancePath, options.fileName)
    const data = await readFile(path)
    const { data: out, extension } = await convertBlueprint(data, path, options.target as BlueprintFormat)
    const dir = join(options.instancePath, this.domain)
    const baseName = (options.output ?? stripExtension(basename(path))) + extension
    const dest = join(dir, baseName)
    await writeFile(dest, Buffer.from(out))
    return dest
  }

  async replaceBlueprintBlocks(options: BlueprintReplaceOptions): Promise<string> {
    const path = this.resolveFile(options.instancePath, options.fileName)
    const data = await readFile(path)
    const blueprint = await readBlueprint(data, path)
    replaceBlocks(
      blueprint,
      options.replacements,
      options.mode === 'precise' ? ReplaceMode.Precise : ReplaceMode.Simple,
    )
    const out = await writeBlueprint(blueprint, blueprint.format)
    const dest = options.output
      ? join(options.instancePath, this.domain, options.output)
      : path
    await writeFile(dest, Buffer.from(out))
    return dest
  }
}

async function assignJarLang(
  fs: FileSystem | undefined,
  namespace: string,
  code: string,
  target: Record<string, string>,
): Promise<void> {
  if (!fs) return
  try {
    Object.assign(target, JSON.parse(Buffer.from(await fs.readFileBuffered(`assets/${namespace}/lang/${code}.json`)).toString('utf-8')))
  } catch {
    // missing or malformed lang
  }
}

function basename(p: string) {
  const norm = p.replace(/\\/g, '/')
  return norm.slice(norm.lastIndexOf('/') + 1)
}

function stripExtension(name: string) {
  const dot = name.lastIndexOf('.')
  return dot === -1 ? name : name.slice(0, dot)
}

function toMcLang(locale: string): string {
  const lower = (locale || 'en').toLowerCase().replace('-', '_')
  if (lower.includes('_')) return lower
  const defaults: Record<string, string> = {
    en: 'en_us', zh: 'zh_cn', ru: 'ru_ru', ja: 'ja_jp', ko: 'ko_kr', fr: 'fr_fr',
    de: 'de_de', es: 'es_es', pt: 'pt_br', it: 'it_it', uk: 'uk_ua', pl: 'pl_pl',
    nl: 'nl_nl', tr: 'tr_tr', cs: 'cs_cz', vi: 'vi_vn', th: 'th_th', gl: 'gl_es',
    kz: 'kk_kz', lolcat: 'lol_us',
  }
  return defaults[lower] ?? `${lower}_${lower}`
}

function splitNamespaced(id: string): [string, string] {
  const colon = id.indexOf(':')
  if (colon === -1) return ['minecraft', id]
  return [id.slice(0, colon), id.slice(colon + 1)]
}

function pickTextureRef(textures: Record<string, string>): string | undefined {
  const order = ['all', 'top', 'side', 'end', 'front', 'texture', 'particle', 'cross', 'rail', 'wall', 'pane']
  const keys = [...order.filter((k) => k in textures), ...Object.keys(textures)]
  for (const key of keys) {
    let value = textures[key]
    let guard = 0
    while (typeof value === 'string' && value.startsWith('#') && guard++ < 8) {
      value = textures[value.slice(1)]
    }
    if (typeof value === 'string' && value && !value.startsWith('#')) {
      return value
    }
  }
  return undefined
}

function modIdsOf(meta: any): string[] {
  const ids: string[] = []
  if (meta.forge?.modid) ids.push(meta.forge.modid)
  if (meta.neoforge?.modid) ids.push(meta.neoforge.modid)
  const fabric = meta.fabric
  if (Array.isArray(fabric)) {
    for (const f of fabric) if (f?.id) ids.push(f.id)
  } else if (fabric?.id) {
    ids.push(fabric.id)
  }
  if (meta.quilt?.id) ids.push(meta.quilt.id)
  if (meta.liteloader?.name) ids.push(meta.liteloader.name)
  return ids
}
