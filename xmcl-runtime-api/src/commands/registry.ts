import type { z } from 'zod'
import type {
  Command,
  CommandCategory,
  CommandCliBinding,
  CommandContext,
  CommandUiBinding,
} from './types'

export interface CommandSpec<S extends z.ZodType, O> {
  id: string
  title: string
  description?: string
  category: CommandCategory
  input: S
  cli?: CommandCliBinding<z.infer<S>>
  ui?: CommandUiBinding
  handler(input: z.infer<S>, ctx: CommandContext): Promise<O>
}

export function defineCommand<S extends z.ZodType, O>(spec: CommandSpec<S, O>): Command<z.infer<S>, O> {
  return spec as Command<z.infer<S>, O>
}

export class CommandNotFoundError extends Error {
  constructor(public readonly commandId: string) {
    super(`Command not found: ${commandId}`)
    this.name = 'CommandNotFoundError'
  }
}

export class MissingInputError extends Error {
  constructor(
    public readonly field: string,
    public readonly commandId?: string,
  ) {
    super(commandId
      ? `Missing required input '${field}' for command '${commandId}'`
      : `Missing required input '${field}'`)
    this.name = 'MissingInputError'
  }
}

export class InstanceNotFoundError extends Error {
  constructor(public readonly ref: string) {
    super(`Instance not found: ${ref}`)
    this.name = 'InstanceNotFoundError'
  }
}

export class UserNotFoundError extends Error {
  constructor(public readonly ref: string) {
    super(`User not found: ${ref}`)
    this.name = 'UserNotFoundError'
  }
}

export interface CommandFilter {
  category?: CommandCategory
  mode?: 'cli' | 'renderer'
}

type AnyCommand = Command<any, any>

export class CommandRegistry {
  private readonly commands = new Map<string, AnyCommand>()

  register(cmd: AnyCommand): this {
    if (this.commands.has(cmd.id)) {
      throw new Error(`Duplicate command id: ${cmd.id}`)
    }
    this.commands.set(cmd.id, cmd)
    return this
  }

  registerAll(cmds: ReadonlyArray<AnyCommand>): this {
    for (const c of cmds) this.register(c)
    return this
  }

  get(id: string): AnyCommand | undefined {
    return this.commands.get(id)
  }

  has(id: string): boolean {
    return this.commands.has(id)
  }

  list(filter?: CommandFilter): AnyCommand[] {
    const all = [...this.commands.values()]
    if (!filter) return all
    return all.filter((c) => {
      if (filter.category && c.category !== filter.category) return false
      if (filter.mode === 'cli' && !c.cli) return false
      return true
    })
  }

  async dispatch<O = unknown>(id: string, rawInput: unknown, ctx: CommandContext): Promise<O> {
    const cmd = this.commands.get(id)
    if (!cmd) throw new CommandNotFoundError(id)
    const parsed = cmd.input.parse(rawInput)
    return cmd.handler(parsed, ctx) as Promise<O>
  }
}

export const commands = new CommandRegistry()
