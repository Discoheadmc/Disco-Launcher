import { z } from 'zod'

export const AuthlibInjectorLinksSchema = z.object({
  homepage: z.string(),
  register: z.string(),
})

export const AuthlibInjectorMetaSchema = z.object({
  serverName: z.string().default(''),
  implementationName: z.string().default(''),
  implementationVersion: z.string().default(''),
  links: AuthlibInjectorLinksSchema,
  'feature.non_email_login': z.boolean().default(false),
  'feature.openid_configuration_url': z.string().optional(),
})

export const AuthlibInjectorApiProfileSchema = z.object({
  meta: AuthlibInjectorMetaSchema,
  skinDomains: z.array(z.string()).default([]),
  signaturePublickey: z.string().default(''),
})

export type AuthlibInjectorApiProfile = z.infer<typeof AuthlibInjectorApiProfileSchema>

export const OICDLikeConfigSchema = z.object({
  issuer: z.string(),
  jwks_uri: z.string(),
  subject_types_supported: z.array(z.string()),
  id_token_signing_alg_values_supported: z.array(z.string()),
  scopes_supported: z.array(z.string()),
  token_endpoint: z.string(),
  userinfo_endpoint: z.string(),
  shared_client_id: z.string().optional(),
  device_authorization_endpoint: z.string().optional(),
  authorization_endpoint: z.string().optional(),
})

export type OICDLikeConfig = z.infer<typeof OICDLikeConfigSchema>

export const YggdrasilConnectApiSchema = z.object({
  url: z.string(),
  clientId: z.string(),
  ocidConfig: OICDLikeConfigSchema.optional(),
})

export type YggdrasilConnectApi = z.infer<typeof YggdrasilConnectApiSchema>

export const YggdrasilApiSchema = z.object({
  url: z.string(),
  profile: z.string().optional(),
  texture: z.string().optional(),
  auth: z.string().optional(),
  authlibInjector: AuthlibInjectorApiProfileSchema.optional(),
  ocidConfig: OICDLikeConfigSchema.optional(),
  favicon: z.string().optional(),
})

export type YggdrasilApi = z.infer<typeof YggdrasilApiSchema>

export const YggdrasilSchema = z.object({
  yggdrasilServices: z.array(YggdrasilApiSchema).default([]),
})

export type YggdrasilSchema = z.infer<typeof YggdrasilSchema>
