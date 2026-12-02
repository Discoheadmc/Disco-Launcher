import { Java } from './java.schema'

export interface JavaRecord extends Java {
  valid: boolean
  arch?: string
}

export const EMPTY_JAVA: JavaRecord = {
  version: '',
  majorVersion: 0,
  path: '',
  valid: false,
}
