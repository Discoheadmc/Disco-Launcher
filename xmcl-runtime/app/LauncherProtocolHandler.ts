import { Readable } from 'stream'

export interface Context {
  request: Request
  response: Response
  handle: Handler
}

export interface RequestOptions {
  method?: string
  url: string | URL
  headers?: Record<string, any>
  body?: string | Buffer | Readable
  signal?: AbortSignal
  cache?: RequestCache
}

export interface Request {
  method: string
  url: URL
  headers: Record<string, any>
  body?: string | Buffer | Readable
  signal?: AbortSignal
  cache?: RequestCache
  skipRemainingHandlers?: boolean
}

export interface Response {
  status?: number
  headers: Record<string, any>
  body?: string | Buffer | Readable
  handled?: boolean
}

export interface Handler {
  (context: Context): Promise<void> | void
}

export type ResolvedResponse = Response & {
  [P in keyof Pick<Response, 'headers' | 'status'>]-?: Response[P];
}

export class LauncherProtocolHandler {
  private handlers: [string, Handler][] = []
  private sinkHandlers: Record<string, Handler> = {}

  registerHandler(protocol: string, handler: Handler, sink = false) {
    if (sink) {
      if (this.sinkHandlers[protocol]) {
        throw new TypeError(`Handler for protocol ${protocol} already registered`)
      }
      this.sinkHandlers[protocol] = handler
      return
    }
    this.handlers.push([protocol, handler])
  }

  getProtocols() {
    return [...new Set(this.handlers.map(v => v[0]))]
  }

  async handle(request: RequestOptions): Promise<ResolvedResponse> {
    const handle: Handler = async (ctx) => {
      const handers = this.handlers.filter(v => `${v[0]}:` === ctx.request.url.protocol).map(v => v[1])
      for (const handler of handers) {
        await handler(ctx)
        if (ctx.response.handled) return
        if (ctx.request.skipRemainingHandlers) break
      }
      await this.sinkHandlers[ctx.request.url.protocol.substring(0, ctx.request.url.protocol.length - 1)]?.(ctx)
    }
    const context: Context = {
      request: {
        method: request.method ?? 'GET',
        url: typeof request.url === 'string' ? new URL(request.url, 'xmcl://launcher') : request.url,
        headers: request.headers || {},
        body: request.body,
        signal: request.signal,
        cache: request.cache,
      },
      response: {
        headers: {},
      },
      handle,
    }
    await handle(context)
    return {
      status: context.response.status ?? 404,
      headers: context.response.headers,
      body: context.response.body,
    }
  }
}
