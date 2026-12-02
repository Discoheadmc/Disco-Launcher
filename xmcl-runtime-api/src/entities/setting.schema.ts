import { z } from 'zod'

/**
 * API set configuration.
 */
export const ApiSetSchema = z.object({
  name: z.string(),
  url: z.string(),
})

/**
 * Global resolution settings.
 */
export const GlobalResolutionSchema = z.object({
  width: z.number().optional(),
  height: z.number().optional(),
  fullscreen: z.boolean().optional(),
  monitor: z.string().optional(),
})

/**
 * Launcher settings schema.
 * Zod schema for runtime validation with defaults.
 * Uses .catch() to fallback to default values when individual fields are invalid.
 */
export const SettingSchema = z.object({
  /** The display language of the launcher */
  locale: z.string().catch(''),
  /** Should launcher auto download new update */
  autoDownload: z.boolean().catch(false),
  /** Should launcher auto install new update after app quit */
  autoInstallOnAppQuit: z.boolean().catch(false),
  /** Should launcher show the pre-release */
  allowPrerelease: z.boolean().catch(false),
  /** The download API set preferences */
  apiSetsPreference: z.enum(['mojang', 'bmcl', '']).catch(''),
  /** The supported unofficial api sets */
  apiSets: z.array(ApiSetSchema).catch([]),
  /** The http proxy address */
  httpProxy: z.string().catch(''),
  /** Is proxy setting enabled */
  httpProxyEnabled: z.boolean().catch(false),
  /**
   * User-provided CurseForge API key (Settings > Network > API Keys).
   * Stored locally in setting.json; never bundled with the launcher.
   * Used for direct api.curseforge.com requests (store browsing, install). */
  curseforgeApiKey: z.string().catch(''),
  /** The launcher theme */
  theme: z.enum(['dark', 'light', 'system']).catch('dark'),
  /** Maximum number of sockets to allow per host */
  maxSockets: z.number().catch(16),
  /** Maximum number of sockets allowed for requesting API */
  maxAPISockets: z.number().catch(16),
  /** Replace natives setting */
  replaceNatives: z.union([z.literal('all'), z.literal('legacy-only'), z.literal(false)]).catch('legacy-only'),
  /** Global minimum memory */
  globalMinMemory: z.number().catch(0),
  /** Global maximum memory */
  globalMaxMemory: z.number().catch(0),
  /** Global assign memory setting */
  globalAssignMemory: z.union([z.boolean(), z.literal('auto')]).catch(false),
  /**
   * Globally preferred Java executable path. In auto mode the launcher tries
   * this Java first and only falls back to auto-detection when it is not
   * compatible with the instance. Empty string means no preference.
   */
  globalJava: z.string().catch(''),
  /** Global VM options */
  globalVmOptions: z.array(z.string()).catch([]),
  /** Global Minecraft options */
  globalMcOptions: z.array(z.string()).catch([]),
  /** Global fast launch setting */
  globalFastLaunch: z.boolean().catch(false),
  /** Global hide launcher setting */
  globalHideLauncher: z.boolean().catch(true),
  /**
   * Close the launcher window completely (destroying the renderer/GPU memory)
   * while a game runs instead of only hiding it. The app itself keeps running:
   * downloads, installs, Discord status and the tray stay alive, and the
   * window is recreated when the last game exits.
   */
  globalFreeMemoryWhileGameRunning: z.boolean().catch(true),
  /**
   * Render the launcher without GPU/hardware acceleration (software
   * compositing). Uses less RAM (~90 MB measured) but roughly 3x the idle CPU.
   * Takes effect after a launcher restart.
   */
  globalDisableHardwareAcceleration: z.boolean().catch(false),
  /** Global show log setting */
  globalShowLog: z.boolean().catch(false),
  /** Global disable authlib injector */
  globalDisableAuthlibInjector: z.boolean().catch(false),
  /** Global disable Ely.by authlib */
  globalDisableElyByAuthlib: z.boolean().catch(false),
  /** Global prepend command */
  globalPrependCommand: z.string().catch(''),
  /** Global pre-execute command */
  globalPreExecuteCommand: z.string().catch(''),
  /** The launch environment variables */
  globalEnv: z.record(z.string(), z.string()).catch({}),
  /** Discord presence setting */
  discordPresence: z.boolean().catch(false),
  /** Developer mode setting */
  developerMode: z.boolean().catch(false),
  // Optional (not .catch) on purpose: an absent key means the install
  // predates Beta Mode, and the loader needs to tell that apart from an
  // explicit false. See the migration in xmcl-runtime/settings/pluginSettings.ts.
  betaMode: z.boolean().optional(),
  /** Disable telemetry setting */
  disableTelemetry: z.boolean().catch(true),
  /** Linux titlebar setting */
  linuxTitlebar: z.boolean().catch(false),
  /** Enable dedicated GPU optimization */
  enableDedicatedGPUOptimization: z.boolean().catch(true),
  /** Window translucency effect */
  windowTranslucent: z.boolean().catch(false),
  /** Custom shortcut combination for Quick Action (command palette) */
  quickActionShortcut: z.string().catch(''),
  /** Global resolution settings for Minecraft */
  globalResolution: GlobalResolutionSchema.catch({}),
  /** Inventory-style layout: bottom hotbar shell, square instance slots, tooltip detail panel */
  inventoryTheme: z.boolean().catch(true),
  /** New lobby: large "last played" card plus a compact instance list */
  dashboardHome: z.boolean().catch(true),
  showMinecraftSnapshots: z.boolean().catch(false),
  backgroundHomePage: z.boolean().catch(false),
  backgroundInstancePages: z.boolean().catch(false),
  backgroundStorePage: z.boolean().catch(false),
  backgroundSettingsPage: z.boolean().catch(false),
  backgroundAccountPage: z.boolean().catch(false),
  backgroundDimmer: z.number().min(0).max(100).catch(50),
})

export type SettingSchema = z.infer<typeof SettingSchema>
