import { z } from 'zod'

export const YggdrasilTextureSchema = z.object({
  url: z.string(),
  metadata: z.record(z.string(), z.string()).optional(),
})

export type YggdrasilTexture = z.infer<typeof YggdrasilTextureSchema>

export const SkinInfoSchema = z.object({
  id: z.string(),
  state: z.enum(['ACTIVE', 'INACTIVE']),
  url: z.string(),
  variant: z.enum(['CLASSIC', 'SLIM']),
})

export const CapeInfoSchema = z.object({
  id: z.string(),
  state: z.enum(['ACTIVE', 'INACTIVE']),
  url: z.string(),
  alias: z.string().optional(),
})

export const GameProfileAndTextureSchema = z.object({
  id: z.string(),
  name: z.string(),
  properties: z.record(z.string(), z.string()).optional(),
  textures: z.object({
    SKIN: YggdrasilTextureSchema.catch({ url: '' }),
    CAPE: YggdrasilTextureSchema.optional(),
    ELYTRA: YggdrasilTextureSchema.optional(),
  }),
  uploadable: z.array(z.enum(['skin', 'cape'])).optional(),
  skins: z.array(SkinInfoSchema).optional(),
  capes: z.array(CapeInfoSchema).optional(),
})

export type GameProfileAndTexture = z.infer<typeof GameProfileAndTextureSchema>

export const UserProfileCompatible = z.object({
  id: z.string(),
  username: z.string(),
  authService: z.string().optional().catch(undefined),
  invalidated: z.boolean().catch(false),
  authority: z.string().optional().catch(undefined),
  expiredAt: z.number().catch(-1),
  profiles: z.record(z.string(), z.unknown())
    .transform((record) => {
      const result: Record<string, GameProfileAndTexture> = {}
      for (const [key, value] of Object.entries(record)) {
        const parsed = GameProfileAndTextureSchema.safeParse(value)
        if (parsed.success) {
          result[key] = parsed.data
        }
      }
      return result
    })
    .catch({}),
  selectedProfile: z.string().catch(''),
  avatar: z.string().optional().catch(undefined),
})

export type UserProfileCompatible = z.infer<typeof UserProfileCompatible>

export const UserProfileSchema = z.object({
  id: z.string(),
  username: z.string(),
  invalidated: z.boolean(),
  authority: z.string(),
  expiredAt: z.number(),
  profiles: z.record(z.string(), GameProfileAndTextureSchema),
  selectedProfile: z.string(),
  avatar: z.string().optional(),
  homeAccountId: z.string().optional(),
})

export type UserProfile = z.infer<typeof UserProfileSchema>

export const Users = z.object({
  users: z.record(z.string(), z.unknown())
    .transform((record) => {
      const result: Record<string, UserProfileCompatible> = {}
      for (const [key, value] of Object.entries(record)) {
        const parsed = UserProfileCompatible.safeParse(value)
        if (parsed.success) {
          result[key] = parsed.data
        }
      }
      return result
    })
    .catch({}),
})

export type Users = z.infer<typeof Users>

export function parsePersistedUsers(value: unknown): Users | undefined {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return undefined

  const users = (value as { users?: unknown }).users
  if (!users || typeof users !== 'object' || Array.isArray(users)) return undefined

  const parsed = Users.safeParse(value)
  if (!parsed.success) return undefined

  if (Object.keys(users).length > 0 && Object.keys(parsed.data.users).length === 0) {
    return undefined
  }

  return parsed.data
}

export const ModrinthUserSchema = z.object({
  id: z.string(),
  accessToken: z.string(),
})

export type ModrinthUser = z.infer<typeof ModrinthUserSchema>
