import { Readable } from 'stream'
import type { LauncherAppPlugin } from './LauncherAppPlugin'
import type { Handler } from './LauncherProtocolHandler'

const adaptWebBody = (body: ReadableStream | Readable | null | undefined) => {
  if (!(body instanceof ReadableStream)) return body ?? undefined
  const readable = Readable.fromWeb(body as any)
  readable.on('error', (err: any) => {
    if (err && (err.code === 'ERR_INVALID_STATE' || err.message === 'Invalid state: Controller is already closed')) {
      return
    }
    readable.destroy(err)
  })
  return readable
}

export const pluginCommonProtocol: LauncherAppPlugin = (app) => {
  const handler: Handler = async ({ request, response }) => {
    if (request.url.host === 'launcher') return
    if (response.status) return
    const body = request.body
    const resp = await app.fetch(request.url.toString(), {
      headers: request.headers,
      method: request.method,
      body: body instanceof Readable ? Readable.toWeb(body) as any : body,
      signal: request.signal,
      cache: request.cache,
      redirect: 'follow',
      // @ts-ignore
      duplex: body ? 'half' : undefined,
    })
    response.status = resp.status
    response.headers = resp.headers
    response.body = adaptWebBody(resp.body as any)
  }
  app.protocol.registerHandler('http', handler, true)
  app.protocol.registerHandler('https', handler, true)
}
