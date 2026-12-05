import { ServiceKey } from './Service'

export interface InstanceScreenshotService {
  getScreenshots(instancePath: string): Promise<string[]>

  showScreenshot(url: string): Promise<void>

  deleteScreenshot(url: string): Promise<boolean>
}

export const InstanceScreenshotServiceKey: ServiceKey<InstanceScreenshotService> = 'InstanceScreenshotService'
