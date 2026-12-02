import { z } from 'zod'

export const JavaSchema = z.object({
  path: z.string(),
  version: z.string(),
  majorVersion: z.number(),
})

export type Java = z.infer<typeof JavaSchema>

export const JavasSchema = z.object({
  all: z.array(JavaSchema).default([]),
})

export type JavasSchema = z.infer<typeof JavasSchema>
