export interface Client {
  isDestroyed(): boolean

  on(event: 'destroyed' | 'renderer-disconnected', listener: () => void): this
  removeListener(event: 'destroyed' | 'renderer-disconnected', listener: () => void): this
  send(channel: string, ...payload: any[]): void
}
