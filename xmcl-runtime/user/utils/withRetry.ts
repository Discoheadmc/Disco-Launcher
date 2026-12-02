export interface WithRetryOptions {
  statusCodes?: number[]
  maxAttempts?: number
  maxBackoffMs?: number
  baseBackoffMs?: number
}

const DEFAULT_STATUS_CODES = [408, 425, 429, 500, 502, 503, 504]

export function withRetry(underlying: typeof fetch, options: WithRetryOptions = {}): typeof fetch {
  const statusCodes = new Set(options.statusCodes ?? DEFAULT_STATUS_CODES)
  const maxAttempts = options.maxAttempts ?? 4
  const maxBackoffMs = options.maxBackoffMs ?? 30_000
  const baseBackoffMs = options.baseBackoffMs ?? 500

  return (async (input: any, init?: any) => {
    const signal: AbortSignal | undefined = init?.signal
    let lastResponse: Response | undefined
    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      const response = await underlying(input, init)
      if (!statusCodes.has(response.status) || attempt === maxAttempts - 1) {
        return response
      }
      lastResponse = response

      let waitMs = Math.min(maxBackoffMs, baseBackoffMs * Math.pow(2, attempt))
      const retryAfter = response.headers.get('retry-after')
      if (retryAfter) {
        const asInt = parseInt(retryAfter, 10)
        if (!Number.isNaN(asInt)) {
          waitMs = Math.max(waitMs, asInt * 1000)
        } else {
          const dateMs = Date.parse(retryAfter)
          if (!Number.isNaN(dateMs)) {
            waitMs = Math.max(waitMs, dateMs - Date.now())
          }
        }
      }

      try { await response.body?.cancel() } catch { /* ignore */ }

      await new Promise<void>((resolve, reject) => {
        const t = setTimeout(resolve, Math.max(0, waitMs))
        const onAbort = () => {
          clearTimeout(t)
          reject(signal?.reason ?? new Error('Aborted'))
        }
        signal?.addEventListener('abort', onAbort, { once: true })
      })
    }
    return lastResponse as Response
  }) as typeof fetch
}
