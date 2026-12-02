import type { RendererTelemetryChannel } from '@xmcl/runtime-api'
import { contextBridge } from 'electron'

const telemetry: RendererTelemetryChannel = {
  trackException() {
    return Promise.resolve()
  },
  flush() {
    return Promise.resolve()
  },
  startAction() {
    return Promise.resolve(undefined)
  },
  endAction() {
    return Promise.resolve(false)
  },
}

contextBridge.exposeInMainWorld('rendererTelemetry', telemetry)
