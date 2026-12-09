import { z } from 'zod'
import { AuthlibInjectorServiceKey } from '../../services/AuthlibInjectorService'
import { BaseServiceKey } from '../../services/BaseService'
import { VersionInstallServiceKey } from '../../services/InstallService'
import { InstanceServiceKey } from '../../services/InstanceService'
import { JavaServiceKey } from '../../services/JavaService'
import { LaunchServiceKey } from '../../services/LaunchService'
import { UserServiceKey } from '../../services/UserService'
import { VersionServiceKey } from '../../services/VersionService'
import { findMatchedVersion } from '../../entities/version'
import { generateLaunchOptionsWithGlobal } from '../../util/launch'
import { getAutoOrManuallJava, getAutoSelectedJava } from '../../util/java'
import { defineCommand } from '../registry'

function createOperationId() {
  const crypto = globalThis.crypto as Crypto | undefined
  if (crypto?.randomUUID) {
    return crypto.randomUUID()
  }
  return `op-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
}

export const LaunchInstanceInputSchema = z.object({
  instance: z.string().min(1),
  user: z.string().optional(),
  side: z.enum(['client', 'server']).default('client'),
  server: z
    .object({
      host: z.string().min(1),
      port: z.number().int().min(1).max(65535).optional(),
    })
    .optional(),
  modCount: z.number().int().nonnegative().default(0),
  dry: z.boolean().default(false),
  operationId: z.string().optional(),
})

export type LaunchInstanceInput = z.infer<typeof LaunchInstanceInputSchema>

export type LaunchInstanceResult = number | undefined

export const launchInstanceCommand = defineCommand({
  id: 'instance.launch',
  title: 'Launch Instance',
  description: 'Launch a Minecraft instance with the selected user.',
  category: 'instance',
  input: LaunchInstanceInputSchema,
  cli: {
    name: 'launch',
    positionals: ['instance'],
    flags: {
      user: { alias: 'u', description: 'User id or username' },
      side: { description: 'Launch side (client | server)' },
      dry: { type: 'boolean', description: 'Resolve options without launching' },
      modCount: { type: 'number', description: 'Override mod count for auto-memory assignment' },
    },
  },
  ui: {
    icon: 'play_arrow',
  },
  async handler(input, ctx): Promise<LaunchInstanceResult> {
    const operationId = input.operationId ?? createOperationId()

    let instance = await ctx.resolveInstance(input.instance)
    const user = await ctx.resolveUser(input.user)

    let versionId: string
    if (input.dry) {
      const localVersions = await ctx.call(VersionServiceKey, 'getLocalVersions')
      const versionHeader = findMatchedVersion(
        localVersions.local,
        instance.version,
        { ...instance.runtime },
      )
      if (!versionHeader) {
        throw new Error(`No local version matches instance '${instance.path}'`)
      }
      versionId = versionHeader.id
    } else {
      const requestedVersion = instance.version
      const requestedRuntime = { ...instance.runtime }
      const installed = await ctx.call(VersionInstallServiceKey, 'installInstance', {
        type: 'instance',
        instancePath: instance.path,
        runtime: requestedRuntime,
        selectedVersion: requestedVersion,
      })
      versionId = installed.version

      const latest = await ctx.resolveInstance(instance.path)
      const runtimeUnchanged = Object.entries(requestedRuntime).every(
        ([key, value]) => latest.runtime[key as keyof typeof latest.runtime] === value,
      )
      if (latest.version !== requestedVersion || !runtimeUnchanged) {
        throw new Error(`Instance '${instance.path}' changed while preparing launch`)
      }
      if (latest.version !== versionId) {
        await ctx.call(InstanceServiceKey, 'editInstance', {
          instancePath: latest.path,
          version: versionId,
        })
      }
      instance = { ...latest, version: versionId }
    }
    const resolvedVersion = await ctx.call(VersionServiceKey, 'resolveLocalVersion', versionId)
    const refreshedUser = await ctx.call(UserServiceKey, 'refreshUser', user.id)

    const settings = await ctx.call(BaseServiceKey, 'getSettings')

    const javaState = await ctx.call(JavaServiceKey, 'getJavaState')
    const detected = getAutoSelectedJava(
      javaState.all,
      instance.runtime.minecraft,
      instance.runtime.forge,
      resolvedVersion,
      settings.globalJava,
    )
    const javaResult = await getAutoOrManuallJava(
      detected,
      (path) => ctx.call(JavaServiceKey, 'resolveJava', path),
      instance.java,
    )
    const java = (javaResult.java?.valid ? javaResult.java : undefined) || javaResult.auto.java

    const overrides = input.server
      ? { server: { host: input.server.host, port: input.server.port } }
      : undefined

    const launchOptions = await generateLaunchOptionsWithGlobal(
      instance,
      refreshedUser,
      versionId,
      {
        token: '',
        operationId,
        side: input.side,
        overrides,
        dry: input.dry,
        javaPath: java?.path,
        globalEnv: settings.globalEnv,
        globalVmOptions: settings.globalVmOptions,
        globalMcOptions: settings.globalMcOptions,
        globalPrependCommand: settings.globalPrependCommand,
        globalAssignMemory: settings.globalAssignMemory,
        globalMinMemory: settings.globalMinMemory,
        globalMaxMemory: settings.globalMaxMemory,
        globalHideLauncher: settings.globalHideLauncher,
        globalShowLog: settings.globalShowLog,
        globalFastLaunch: settings.globalFastLaunch,
        globalDisableAuthlibInjector: settings.globalDisableAuthlibInjector,
        globalDisableElyByAuthlib: settings.globalDisableElyByAuthlib,
        globalPreExecuteCommand: settings.globalPreExecuteCommand,
        globalResolution: undefined,
        modCount: input.modCount,
        track: async (_, operation) => operation(),
        getOrInstallAuthlibInjector: () =>
          ctx.call(AuthlibInjectorServiceKey, 'getOrInstallAuthlibInjector'),
      },
    )

    if (input.dry) {
      ctx.out.json({ ok: true, command: 'instance.launch', data: { dry: true, options: launchOptions } })
      return undefined
    }

    const pid = await ctx.call(LaunchServiceKey, 'launch', launchOptions)
    ctx.out.json({ ok: true, command: 'instance.launch', data: { pid } })
    return pid
  },
})
