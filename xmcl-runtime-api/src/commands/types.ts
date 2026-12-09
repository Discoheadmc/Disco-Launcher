import type { z } from 'zod'
import type { Instance } from '@xmcl/instance'
import type { UserProfile } from '../entities/user.schema'
import type { ServiceKey } from '../services/Service'
import type { Task } from '../task'

export type CommandCategory =
  | 'instance'
  | 'user'
  | 'mod'
  | 'modpack'
  | 'resourcepack'
  | 'shaderpack'
  | 'save'
  | 'system'
  | 'ui'

export type MarketRef =
  | { source: 'modrinth'; project: string; version?: string }
  | { source: 'curseforge'; project: number; file?: number }
  | { source: 'file'; path: string }
  | { source: 'url'; url: string }

export type CommandMode = 'cli' | 'renderer' | 'protocol'

export interface PromptSpec {
  field: string
  message: string
  type?: 'text' | 'password' | 'number'
  default?: string
  validate?: (value: string) => true | string
}

export interface SelectItem<T> {
  label: string
  description?: string
  value: T
}

export interface SelectOptions<T> {
  field: string
  message: string
  items: SelectItem<T>[]
}

export interface TaskHandle {
  update(progress: number, total?: number, message?: string): void
  child(name: string): TaskHandle
}

export interface CommandOutput {
  log(message: string): void
  json(payload: unknown): void
  table(rows: ReadonlyArray<Record<string, unknown>>): void
}

type ArgsOf<F> = F extends (...args: infer A) => any ? A : never
type ReturnOf<F> = F extends (...args: any) => infer R ? Awaited<R> : never

export interface CommandContext {
  readonly mode: CommandMode
  readonly signal: AbortSignal

  call<T, M extends keyof T>(
    key: ServiceKey<T>,
    method: M,
    ...args: ArgsOf<T[M]>
  ): Promise<ReturnOf<T[M]>>

  state<T>(stateCtor: new () => T): Promise<Readonly<T>>

  resolveInstance(ref: string): Promise<Instance>

  resolveUser(ref?: string): Promise<UserProfile>

  pickInstance(): Promise<Instance>

  pickUser(): Promise<UserProfile>

  prompt(spec: PromptSpec): Promise<string>

  confirm(message: string): Promise<boolean>

  select<T>(options: SelectOptions<T>): Promise<T>

  task<T>(name: string, run: (handle: TaskHandle) => Promise<T>): Promise<T>

  readonly out: CommandOutput
}

export interface CommandCliFlag {
  alias?: string
  description?: string
  type?: 'string' | 'number' | 'boolean'
  parse?: (value: string) => unknown
}

export type CommandCliPositional<I> =
  | (keyof I & string)
  | {
    name: keyof I & string
    parse?: (value: string) => unknown
  }

export interface CommandCliBinding<I> {
  name?: string
  aliases?: string[]
  positionals?: ReadonlyArray<CommandCliPositional<I>>
  flags?: Partial<Record<keyof I & string, CommandCliFlag>>
}

export interface CommandUiBinding {
  icon?: string
  keybinding?: string
}

export interface Command<I = unknown, O = unknown> {
  readonly id: string
  readonly title: string
  readonly description?: string
  readonly category: CommandCategory
  readonly input: z.ZodType<I, any>
  readonly cli?: CommandCliBinding<I>
  readonly ui?: CommandUiBinding
  handler(input: I, ctx: CommandContext): Promise<O>
}

export type CommandTask = Task
