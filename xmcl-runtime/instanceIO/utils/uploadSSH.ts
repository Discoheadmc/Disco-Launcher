import type { ServerOptions } from '@xmcl/core'
import { ServerSSHExporter } from '@xmcl/instance'

export async function uploadSSH(
  exporter: ServerSSHExporter,
  serverDir: string,
  options: ServerOptions,
  files: string[],
  signal?: AbortSignal,
): Promise<void> {
  signal?.addEventListener('abort', () => {
    exporter.abort()
  })

  await exporter.exportInstance(serverDir, options, files)
}
