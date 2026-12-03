import { createServer, request as httpRequest } from 'node:http'
import { request as httpsRequest } from 'node:https'

const ELYBY_ORIGIN = 'https://authserver.ely.by'
const PROFILE_PATH_REGEX = /^\/sessionserver\/session\/minecraft\/profile\/([0-9a-fA-F-]+)$/

export function resolveElybyTarget(pathWithQuery: string): string {
  const queryIndex = pathWithQuery.indexOf('?')
  const path = queryIndex === -1 ? pathWithQuery : pathWithQuery.slice(0, queryIndex)
  const query = queryIndex === -1 ? '' : pathWithQuery.slice(queryIndex)

  const profile = PROFILE_PATH_REGEX.exec(path)
  if (profile) {
    return ELYBY_ORIGIN + '/session/profile/' + profile[1] + query
  }

  if (path === '/api/authlib-injector' || path.startsWith('/api/authlib-injector/')) {
    return ELYBY_ORIGIN + pathWithQuery
  }

  if (path.startsWith('/https/')) {
    return 'https://' + path.slice('/https/'.length) + query
  }

  if (path.startsWith('/http/')) {
    return 'http://' + path.slice('/http/'.length) + query
  }

  return ELYBY_ORIGIN + pathWithQuery
}

export interface ElybyAuthlibProxy {
  readonly port: number
  close(): void
}

function forward(req: import('node:http').IncomingMessage, res: import('node:http').ServerResponse, targetUrl: string) {
  const target = new URL(targetUrl)
  const isHttps = target.protocol === 'https:'
  const forwardRequest = isHttps ? httpsRequest : httpRequest
  const headers = { ...req.headers }
  delete headers.host
  const upstream = forwardRequest(
    {
      hostname: target.hostname,
      port: target.port || (isHttps ? 443 : 80),
      path: target.pathname + target.search,
      method: req.method,
      headers,
    },
    (upstreamRes) => {
      res.writeHead(upstreamRes.statusCode || 502, upstreamRes.headers)
      upstreamRes.pipe(res)
    },
  )
  upstream.on('error', () => {
    if (!res.headersSent) res.writeHead(502)
    res.end()
  })
  req.pipe(upstream)
}

export function startElybyAuthlibProxy(): Promise<ElybyAuthlibProxy> {
  const server = createServer((req, res) => {
    forward(req, res, resolveElybyTarget(req.url || '/'))
  })
  return new Promise((resolve, reject) => {
    server.on('error', reject)
    server.listen(0, '127.0.0.1', () => {
      const address = server.address()
      const port = typeof address === 'object' && address ? address.port : 0
      resolve({
        port,
        close: () => server.close(),
      })
    })
  })
}