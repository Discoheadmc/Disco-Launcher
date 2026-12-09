import { z } from 'zod'

export const InstanceGroupData = z.object({
  color: z.string(),
  name: z.string(),
  id: z.string(),
  instances: z.array(z.string()),
})
export type InstanceGroupData = z.infer<typeof InstanceGroupData>

export const InstanceGroupDataOrString = z.union([InstanceGroupData, z.string()])
export type InstanceGroupDataOrString = z.infer<typeof InstanceGroupDataOrString>
export const InstanceGroupDataOrStringArray = z.array(InstanceGroupDataOrString)

export const InstancesSchema = z.object({
  selectedInstance: z.string().default(''),
  instances: z.array(z.string()).default([]),
  groups: InstanceGroupDataOrStringArray.default([]),
})
export type InstancesSchema = z.infer<typeof InstancesSchema>

export const InstanceModpackMetadataSchema = z.object({
  version: z.literal(0),
  exportDirectory: z.string().default(''),
  modpackVersion: z.string().default('0.0.1'),
  emitCurseforge: z.boolean().default(true),
  emitModrinth: z.boolean().default(true),
  emitModrinthStrict: z.boolean().default(true),
  emitOffline: z.boolean().default(false),
  emittedFiles: z.array(z.string()).default([]),
  emittedServerFiles: z.array(z.string()).default([]),
  filesEnvironments: z
    .record(
      z.string(),
      z.object({
        client: z.string(),
        server: z.string(),
      }),
    )
    .default({}),
  modrinth: z.object({
    projectId: z.string().default(''),
    profile: z.enum(['universal', 'client', 'server', 'split']).default('client'),
    versionType: z.enum(['release', 'beta', 'alpha']).default('release'),
    pendingProjectStatus: z.enum(['approved', 'unlisted', 'private']).optional(),
    lastVersionId: z.string().default(''),
    lastPublishedAt: z.number().default(0),
    lastPublishedFiles: z.array(z.string()).default([]),
    artifacts: z.array(z.object({
      profile: z.enum(['universal', 'client', 'server']),
      path: z.string(),
    })).default([]),
  }).default({
    projectId: '',
    profile: 'client',
    versionType: 'release',
    pendingProjectStatus: undefined,
    lastVersionId: '',
    lastPublishedAt: 0,
    lastPublishedFiles: [],
    artifacts: [],
  }),
})

export type InstanceModpackMetadataSchema = z.infer<typeof InstanceModpackMetadataSchema>
