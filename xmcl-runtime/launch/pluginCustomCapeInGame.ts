import { MinecraftFolder } from '@xmcl/core'
import { ensureDir, existsSync, remove, writeFile } from 'fs-extra'
import { join } from 'path'
import { LauncherAppPlugin } from '~/app'
import { InstanceService } from '~/instance'
import {
  FABRIC_API_JAR_NAME,
  MOD_FABRIC_LOADER,
  MOD_JAVA,
  MOD_MINECRAFT,
  WSKINLOADER_JAR_NAME,
  installWSkinLoaderMods,
} from '~/instance/wskinloader'
import { VersionInstallService } from '~/install/InstallService'
import { JavaService } from '~/java'
import { LaunchService } from '~/launch'
import { LocalCapeService } from '~/user/LocalCapeService'


function compareVersions(a: string, b: string) {
  const pa = a.split('.').map(n => Number.parseInt(n, 10) || 0)
  const pb = b.split('.').map(n => Number.parseInt(n, 10) || 0)
  const len = Math.max(pa.length, pb.length)
  for (let i = 0; i < len; i++) {
    const diff = (pa[i] ?? 0) - (pb[i] ?? 0)
    if (diff !== 0) return diff
  }
  return 0
}

const WSkinLoaderConfig = {
  skinApis: [] as Array<{ url: string; alias: string }>,
  capeApis: [] as Array<{ url: string; alias: string }>,
  skinUrls: [] as string[],
  capeUrls: [] as string[],
  enableTabListHeads: true,
  skipDuplicateTabHead: true,
  enableNameTagLabel: true,
  enableChatFaces: false,
  premiumFirst: true,
  keepPremiumWhenUnavailable: true,
  playerOverrides: {} as Record<string, unknown>,
}

export const pluginCustomCapeInGame: LauncherAppPlugin = (app) => {
  const logger = app.getLogger('CustomCapeInGame')

  app.registry.getOrCreate(LaunchService).then((launchService) => {
    launchService.registerMiddleware({
      name: 'disco-custom-cape',
      async onBeforeLaunch(input, payload) {
        if (payload.side !== 'client') return

        const user = input.user
        const gameProfile = user && user.profiles[user.selectedProfile]
        if (!user || !gameProfile) return

        const instanceService = await app.registry.getOrCreate(InstanceService)
        await instanceService.initialize()
        const instancePath = input.gameDirectory
        const instance = instanceService.state.all[instancePath]
        if (!instance) return

        if (!instance.wskinLoader) return

        const mc = MinecraftFolder.from(instancePath)

        try {
          const capeService = await app.registry.getOrCreate(LocalCapeService)
          await capeService.initialize()
          const account = `${user.id}:${gameProfile.id}`
          const hasCape = await capeService.hasCape(account)

          const configDir = join(instancePath, 'config')
          const configFile = join(configDir, 'wskinloader.json')

          if (!hasCape) {
            if (existsSync(configFile)) {
              await remove(configFile)
              logger.log(`Custom cape: removed wskinloader config (no custom cape) for ${instancePath}`)
            }
            return
          }

          if (instance.runtime.minecraft !== MOD_MINECRAFT) {
            logger.log(`Custom cape in-game skipped (minecraft ${instance.runtime.minecraft} unsupported) for ${instancePath}`)
            return
          }
          if (instance.runtime.forge || instance.runtime.neoForged || instance.runtime.quiltLoader) {
            logger.log(`Custom cape in-game skipped (loader is not fabric) for ${instancePath}`)
            return
          }

          const javaService = await app.registry.getOrCreate(JavaService)
          await javaService.initialize()
          const cached = javaService.state.all.find((j) => j.path === input.java && j.valid)
          const javaMajor = cached?.majorVersion
            ?? (await javaService.resolveJava(input.java))?.majorVersion
          if (javaMajor && javaMajor < MOD_JAVA) {
            logger.log(`Custom cape in-game skipped (java ${javaMajor} < ${MOD_JAVA}) for ${instancePath}`)
            return
          }
          if (!javaMajor) {
            logger.log(`Custom cape in-game: could not determine java major for ${input.java}, proceeding for ${instancePath}`)
          }

          if (!instance.runtime.fabricLoader) {
            try {
              const installService = await app.registry.getOrCreate(VersionInstallService)
              const result = await installService.install({
                type: 'instance',
                instancePath,
                runtime: { minecraft: instance.runtime.minecraft, fabricLoader: MOD_FABRIC_LOADER },
              })
              if (result?.version) {
                payload.options.version = result.version
                logger.log(`Custom cape: installed fabric runtime ${result.version} (${instancePath})`)
              }
            } catch (e) {
              logger.warn(`Failed to ensure fabric runtime for custom cape: ${e}`)
              return
            }
          }

          const fabricVersionId = `${instance.runtime.minecraft}-fabric${instance.runtime.fabricLoader || MOD_FABRIC_LOADER}`
          const current = payload.options.version
          const currentId = typeof current === 'string' ? current : current.id
          if (currentId !== fabricVersionId) {
            const fabricPrefix = `${instance.runtime.minecraft}-fabric`
            const currentLoader = currentId.startsWith(fabricPrefix)
              ? currentId.slice(fabricPrefix.length)
              : undefined
            const needSwap = !currentLoader || compareVersions(currentLoader, MOD_FABRIC_LOADER) < 0
            if (needSwap) {
              payload.options.version = fabricVersionId
              logger.log(`Custom cape: launching ${fabricVersionId} instead of ${currentId}`)
            }
          }

          await installWSkinLoaderMods(instancePath, (m) => logger.log(m))
          logger.log(`Custom cape: verified ${WSKINLOADER_JAR_NAME} + ${FABRIC_API_JAR_NAME} in ${mc.mods}`)

          const port = await app.serverPort
          const config = {
            ...WSkinLoaderConfig,
            capeApis: [
              {
                url: `http://localhost:${port}/disco/cape?account=${encodeURIComponent(account)}&name=%name%`,
                alias: 'disco-local-cape',
              },
            ],
          }
          await ensureDir(configDir)
          await writeFile(configFile, JSON.stringify(config, null, 2), 'utf-8')
          logger.log(`Custom cape in-game prepared for ${account} (${instancePath})`)
        } catch (e) {
          logger.warn(`Failed to prepare custom cape in-game for ${instancePath}`)
          logger.warn(e as Error)
        }
      },
    })

    logger.log('Custom cape in-game plugin ready')
  }).catch((e) => {
    logger.warn('Failed to initialize custom cape in-game plugin')
    logger.warn(e as Error)
  })
}
