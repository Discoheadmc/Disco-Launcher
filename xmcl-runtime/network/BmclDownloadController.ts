import { DownloadController, DownloadResult, DownloadSample } from '@xmcl/file-transfer'
import { readJson, writeJson } from 'fs-extra'

interface Ewma {
  score: number
  weight: number
  lastUpdate: number
  count: number
}

export interface BmclDownloadControllerOptions {
  sampleInterval?: number
  warmup?: number
  maxResumes?: number
  maxSlowRerolls?: number
  ttfbDeadline?: number
  stallTimeout?: number
  maxNoProgressRerolls?: number
  reconnectOverheadMs?: number
  tau?: number
  stallFloor?: number
  minGlobalSamples?: number
  minMeasureBytes?: number
  abortMargin?: number
  rangeSplitThreshold?: number
  rangeConcurrency?: number
  cbThreshold?: number
  cbCooldownMs?: number
  cbProbeEvery?: number
  slowCbThreshold?: number
  slowCbCooldownMs?: number
  retryBaseDelayMs?: number
  retryMaxDelayMs?: number
}

export interface BmclDownloadTelemetrySnapshot {
  properties: {
    schemaVersion: '1'
    breakerOpen: boolean
    performanceSchemaVersion?: '1'
  }
  measurements: Record<string, number>
}
export class BmclDownloadController implements DownloadController {
  readonly sampleInterval: number
  readonly warmup: number
  readonly maxResumes: number
  readonly maxSlowRerolls: number
  readonly ttfbDeadline: number
  readonly stallTimeout: number
  readonly maxNoProgressRerolls: number
  readonly rangeSplitThreshold: number
  readonly rangeConcurrency: number

  private readonly reconnectOverheadMs: number
  private readonly tau: number
  private readonly stallFloor: number
  private readonly minGlobalSamples: number
  private readonly minMeasureBytes: number
  private readonly abortMargin: number

  private readonly cbThreshold: number
  private readonly cbCooldownMs: number
  private cbFails = 0
  private cbOpenUntil = 0
  private readonly cbProbeEvery: number
  private cbProbeTick = 0
  private readonly slowCbThreshold: number
  private readonly slowCbCooldownMs: number
  private slowStrikes = 0
  private lastSlowStrike = 0
  private slowOpenUntil = 0

  readonly retryBaseDelayMs: number
  readonly retryMaxDelayMs: number

  private readonly hosts = new Map<string, Ewma>()
  private readonly global: Ewma = { score: 0, weight: 0, lastUpdate: 0, count: 0 }

  private reassignableHosts = new Set<string>(['bmclapi2.bangbang93.com'])

  private win = newWindow()
  private telemetryWin = newTelemetryWindow()

  private persistPath?: string
  private saveTimer?: ReturnType<typeof setTimeout>
  private dirty = false

  constructor(options: BmclDownloadControllerOptions = {}) {
    this.sampleInterval = options.sampleInterval ?? 1000
    this.warmup = options.warmup ?? 2500
    this.maxResumes = options.maxResumes ?? 5
    this.maxSlowRerolls = options.maxSlowRerolls ?? 2
    this.ttfbDeadline = options.ttfbDeadline ?? 5_000
    this.stallTimeout = options.stallTimeout ?? 5_000
    this.maxNoProgressRerolls = options.maxNoProgressRerolls ?? 2
    this.reconnectOverheadMs = options.reconnectOverheadMs ?? 600
    this.tau = options.tau ?? 6 * 60 * 60 * 1000
    this.stallFloor = options.stallFloor ?? 16 * 1024
    this.minGlobalSamples = options.minGlobalSamples ?? 3
    this.minMeasureBytes = options.minMeasureBytes ?? 64 * 1024
    this.abortMargin = options.abortMargin ?? 0.85
    this.rangeSplitThreshold = options.rangeSplitThreshold ?? 4 * 1024 * 1024
    this.rangeConcurrency = options.rangeConcurrency ?? 4
    this.cbThreshold = options.cbThreshold ?? 16
    this.cbCooldownMs = options.cbCooldownMs ?? 30_000
    this.cbProbeEvery = Math.max(1, options.cbProbeEvery ?? 24)
    this.slowCbThreshold = options.slowCbThreshold ?? 8
    this.slowCbCooldownMs = options.slowCbCooldownMs ?? 30_000
    this.retryBaseDelayMs = options.retryBaseDelayMs ?? 300
    this.retryMaxDelayMs = options.retryMaxDelayMs ?? 5_000
  }

  setReassignableHosts(hosts: Iterable<string>): void {
    this.reassignableHosts = new Set(['bmclapi2.bangbang93.com'])
    for (const h of hosts) {
      if (h) this.reassignableHosts.add(h)
    }
  }

  onSample(sample: DownloadSample): 'continue' | 'abort' {
    const decision = this.decide(sample)
    const w = this.win
    w.samples++
    w.speedSum += sample.speed
    if (sample.speed < this.stallFloor) w.stalled++
    if (decision === 'abort') w.abortsIssued++
    if (sample.host) {
      const h = w.hosts.get(sample.host) ?? { count: 0, speedSum: 0 }
      h.count++
      h.speedSum += sample.speed
      w.hosts.set(sample.host, h)
    }
    const telemetry = this.telemetryWin
    telemetry.samples++
    telemetry.sampleSpeedSum += sample.speed
    if (sample.speed < this.stallFloor) telemetry.stalledSamples++
    if (decision === 'abort') telemetry.abortDecisions++
    return decision
  }

  private decide(sample: DownloadSample): 'continue' | 'abort' {
    if (!this.isReassignable(sample.origin)) {
      return 'continue'
    }

    if (sample.speed < this.stallFloor) {
      return 'abort'
    }

    if (this.global.count < this.minGlobalSamples) {
      return 'continue'
    }
    const eFresh = this.global.score
    if (eFresh <= 0) {
      return 'continue'
    }

    if (sample.total > 0) {
      const remaining = sample.total - sample.received
      if (remaining <= 0) {
        return 'continue'
      }
      const overhead = this.reconnectOverheadMs / 1000
      const vMin = remaining / (overhead + remaining / eFresh)
      if (sample.speed < vMin * this.abortMargin) {
        return 'abort'
      }
    } else {
      if (sample.speed < eFresh * 0.4) {
        return 'abort'
      }
    }

    return 'continue'
  }

  shouldReroll(origin: string, error: unknown): boolean {
    if (!this.isReassignable(origin)) return false
    const status = (error as any)?.statusCode
    if (status === 404 || status === 410) return false
    return true
  }

  retryDelayMs(attempt: number): number {
    if (this.retryBaseDelayMs <= 0) return 0
    const exp = this.retryBaseDelayMs * Math.pow(2, Math.max(0, attempt - 1))
    const capped = Math.min(exp, this.retryMaxDelayMs)
    const jitter = capped * 0.25 * (Math.random() * 2 - 1)
    return Math.max(0, Math.round(capped + jitter))
  }

  isAbortable(origin: string): boolean {
    return this.isReassignable(origin)
  }

  shouldSkip(origin: string): boolean {
    if (!this.isReassignable(origin)) return false
    if (Date.now() >= Math.max(this.cbOpenUntil, this.slowOpenUntil)) return false
    this.cbProbeTick = (this.cbProbeTick + 1) % this.cbProbeEvery
    if (this.cbProbeTick === 0) return false
    this.telemetryWin.breakerSkips++
    return true
  }

  report(result: DownloadResult): void {
    if (result.abortReason === 'skip') {
      this.telemetryWin.abortSkip++
      return
    }
    const w = this.win
    if (result.outcome === 'completed') {
      w.completed++
      w.completedBytes += result.received
    } else if (result.outcome === 'aborted') {
      w.aborted++
      if (result.received < this.minMeasureBytes) w.abortedNoData++
    } else {
      w.failed++
    }

    const telemetry = this.telemetryWin
    const reassignable = this.isReassignable(result.origin)
    telemetry.attempts++
    telemetry.transferredBytes += result.received
    telemetry.durationMs += result.duration
    if (result.ranged) telemetry.rangedAttempts++
    if (result.resumed) telemetry.resumedAttempts++
    if (result.fallback) telemetry.fallbackAttempts++
    if (result.committed) telemetry.committedAttempts++
    if (reassignable) {
      telemetry.reassignableAttempts++
      if (result.host) telemetry.reassignableMirrors.add(result.host)
    } else {
      telemetry.fixedAttempts++
    }
    if (result.outcome === 'completed') {
      telemetry.completed++
      telemetry.completedBytes += result.received
      if (reassignable) {
        telemetry.reassignableCompletedBytes += result.received
        telemetry.reassignableCompletedDurationMs += result.duration
      } else {
        telemetry.fixedCompletedBytes += result.received
        telemetry.fixedCompletedDurationMs += result.duration
      }
    } else if (result.outcome === 'aborted') {
      telemetry.aborted++
      if (result.abortReason === 'ttfb') telemetry.abortTtfb++
      if (result.abortReason === 'stall') telemetry.abortStall++
      if (result.abortReason === 'slow') telemetry.abortSlow++
    } else {
      telemetry.failed++
    }
    if (result.failureReason === 'range-not-supported') telemetry.rangeUnsupported++
    if (result.failureReason === 'cancelled') telemetry.cancelled++
    if (result.failureReason === 'request') telemetry.requestFailures++

    if (reassignable) {
      if (
        result.received >= this.minMeasureBytes ||
        result.failureReason === 'range-not-supported'
      ) {
        this.cbFails = 0
        this.cbOpenUntil = 0
      } else if (result.failureReason !== 'cancelled') {
        this.cbFails++
        if (this.cbFails >= this.cbThreshold) {
          if (Date.now() >= this.cbOpenUntil) telemetry.breakerTrips++
          this.cbOpenUntil = Date.now() + this.cbCooldownMs
          this.cbFails = 0
        }
      }
    } else if (
      (this.cbOpenUntil > 0 || this.slowOpenUntil > 0) &&
      result.outcome !== 'completed' &&
      result.received < this.minMeasureBytes
    ) {
      this.cbOpenUntil = 0
      this.cbFails = 0
      this.slowOpenUntil = 0
      this.slowStrikes = 0
    }

    const now = Date.now()
    if (reassignable && result.outcome === 'aborted' && result.abortReason === 'slow') {
      if (now - this.lastSlowStrike > this.slowCbCooldownMs) this.slowStrikes = 0
      this.lastSlowStrike = now
      this.slowStrikes++
      if (this.slowStrikes >= this.slowCbThreshold) {
        if (now >= this.slowOpenUntil) telemetry.slowBreakerTrips++
        this.slowOpenUntil = now + this.slowCbCooldownMs
        this.slowStrikes = 0
      }
    } else if (
      reassignable &&
      result.outcome === 'completed' &&
      !result.committed &&
      result.received >= this.minMeasureBytes &&
      (this.global.count < this.minGlobalSamples || result.speed >= this.global.score * 0.5)
    ) {
      this.slowOpenUntil = 0
      this.slowStrikes = 0
    }

    if (result.received < this.minMeasureBytes) {
      return
    }
    if (!this.isReassignable(result.origin)) {
      return
    }
    const host = result.host
    if (result.outcome === 'completed') {
      if (host) this.update(this.host(host), result.speed, now)
      this.update(this.global, result.speed, now)
    } else if (result.outcome === 'aborted') {
      if (host) this.update(this.host(host), result.speed, now)
    } else {
      if (host) this.update(this.host(host), 0, now)
    }
    this.scheduleSave()
  }

  snapshot(): string | undefined {
    const w = this.win
    this.win = newWindow()
    const durS = Math.max(0.001, (Date.now() - w.start) / 1000)
    const hadActivity =
      w.samples > 0 || w.completed > 0 || w.aborted > 0 || w.failed > 0
    if (!hadActivity) return undefined

    const fmt = (bps: number) => `${(bps / 1024 / 1024).toFixed(2)}MB/s`
    const hostList = [...w.hosts.entries()]
      .map(([h, v]) => ({ host: h, avg: v.speedSum / Math.max(1, v.count), count: v.count }))
      .sort((a, b) => b.avg - a.avg)
    const avgConn = w.samples ? w.speedSum / w.samples : 0
    const agg = w.speedSum / durS
    const slow = hostList.filter((h) => h.avg < this.stallFloor)
    const now = Date.now()
    const cbOpen = now < this.cbOpenUntil
    const slowOpen = now < this.slowOpenUntil
    const cb = cbOpen
      ? `CDN-BREAKER-OPEN(${((this.cbOpenUntil - now) / 1000).toFixed(0)}s)`
      : slowOpen
        ? `CDN-SLOW-QUARANTINE(${((this.slowOpenUntil - now) / 1000).toFixed(0)}s)`
        : `cdnFails=${this.cbFails}/${this.cbThreshold}`

    return (
      `win=${durS.toFixed(0)}s sampledConns=${w.samples} agg~${fmt(agg)} avgConn=${fmt(avgConn)} ` +
      `stalled=${w.stalled}/${w.samples} abortsIssued=${w.abortsIssued} | ` +
      `done=${w.completed}(${(w.completedBytes / 1024 / 1024).toFixed(1)}MB) aborted=${w.aborted}(noData=${w.abortedNoData}) failed=${w.failed} | ` +
      `${cb} eFresh=${fmt(this.global.score)} hosts=${hostList.length} slowHosts=${slow.length} | ` +
      `fast: ${hostList.slice(0, 3).map((h) => `${h.host}=${fmt(h.avg)}x${h.count}`).join(' ')} | ` +
      `slow: ${slow.slice(0, 3).map((h) => `${h.host}=${fmt(h.avg)}x${h.count}`).join(' ')}`
    )
  }

  telemetrySnapshot(): BmclDownloadTelemetrySnapshot | undefined {
    const window = this.telemetryWin
    this.telemetryWin = newTelemetryWindow()
    const hadActivity =
      window.samples > 0 ||
      window.attempts > 0 ||
      window.abortSkip > 0 ||
      window.breakerSkips > 0 ||
      window.breakerTrips > 0 ||
      window.slowBreakerTrips > 0
    if (!hadActivity) return undefined

    const throughput = (bytes: number, durationMs: number) =>
      durationMs > 0 ? bytes / (durationMs / 1000) : 0
    return {
      properties: {
        schemaVersion: '1',
        breakerOpen: Date.now() < Math.max(this.cbOpenUntil, this.slowOpenUntil),
      },
      measurements: {
        windowDurationMs: Date.now() - window.start,
        samples: window.samples,
        averageSampleSpeedBps: window.samples
          ? window.sampleSpeedSum / window.samples
          : 0,
        stalledSamples: window.stalledSamples,
        abortDecisions: window.abortDecisions,
        attempts: window.attempts,
        completed: window.completed,
        aborted: window.aborted,
        failed: window.failed,
        abortTtfb: window.abortTtfb,
        abortStall: window.abortStall,
        abortSlow: window.abortSlow,
        abortSkip: window.abortSkip,
        rangedAttempts: window.rangedAttempts,
        resumedAttempts: window.resumedAttempts,
        fallbackAttempts: window.fallbackAttempts,
        committedAttempts: window.committedAttempts,
        rangeUnsupported: window.rangeUnsupported,
        cancelled: window.cancelled,
        requestFailures: window.requestFailures,
        reassignableAttempts: window.reassignableAttempts,
        fixedAttempts: window.fixedAttempts,
        attemptDurationMs: window.durationMs,
        transferredBytes: window.transferredBytes,
        completedBytes: window.completedBytes,
        reassignableCompletedThroughputBps: throughput(
          window.reassignableCompletedBytes,
          window.reassignableCompletedDurationMs,
        ),
        fixedCompletedThroughputBps: throughput(
          window.fixedCompletedBytes,
          window.fixedCompletedDurationMs,
        ),
        reassignableMirrors: window.reassignableMirrors.size,
        breakerSkips: window.breakerSkips,
        breakerTrips: window.breakerTrips,
        slowBreakerTrips: window.slowBreakerTrips,
        breakerRemainingMs: Math.max(0, Math.max(this.cbOpenUntil, this.slowOpenUntil) - Date.now()),
        rangeConcurrency: this.rangeConcurrency,
        rangeSplitThresholdBytes: this.rangeSplitThreshold,
        maxSlowRerolls: this.maxSlowRerolls,
        slowBreakerThreshold: this.slowCbThreshold,
        slowBreakerCooldownMs: this.slowCbCooldownMs,
        ttfbDeadlineMs: this.ttfbDeadline,
        stallTimeoutMs: this.stallTimeout,
      },
    }
  }

  async load(path: string): Promise<void> {
    this.persistPath = path
    const raw = await readJson(path).catch(() => undefined)
    if (!raw || typeof raw !== 'object') return
    const g = (raw as any).global
    if (isEwma(g)) {
      Object.assign(this.global, g)
    }
    const hosts = (raw as any).hosts
    if (hosts && typeof hosts === 'object') {
      for (const [k, v] of Object.entries(hosts)) {
        if (isEwma(v)) this.hosts.set(k, { ...(v as Ewma) })
      }
    }
  }

  async save(): Promise<void> {
    if (!this.persistPath || !this.dirty) return
    this.dirty = false
    const hosts: Record<string, Ewma> = {}
    for (const [k, v] of this.hosts.entries()) hosts[k] = v
    await writeJson(this.persistPath, { global: this.global, hosts }).catch(() => undefined)
  }

  private scheduleSave() {
    this.dirty = true
    if (!this.persistPath || this.saveTimer) return
    this.saveTimer = setTimeout(() => {
      this.saveTimer = undefined
      void this.save()
    }, 10_000)
    this.saveTimer.unref?.()
  }

  private isReassignable(origin: string): boolean {
    try {
      return this.reassignableHosts.has(new URL(origin).hostname)
    } catch {
      return false
    }
  }

  private host(name: string): Ewma {
    let e = this.hosts.get(name)
    if (!e) {
      e = { score: 0, weight: 0, lastUpdate: 0, count: 0 }
      this.hosts.set(name, e)
    }
    return e
  }

  private update(e: Ewma, value: number, now: number): void {
    const decay = e.lastUpdate ? Math.exp(-(now - e.lastUpdate) / this.tau) : 0
    const w = e.weight * decay
    e.score = w > 0 ? (e.score * w + value) / (w + 1) : value
    e.weight = w + 1
    e.lastUpdate = now
    e.count += 1
  }
}

function isEwma(v: unknown): v is Ewma {
  return (
    !!v &&
    typeof v === 'object' &&
    typeof (v as any).score === 'number' &&
    typeof (v as any).weight === 'number' &&
    typeof (v as any).lastUpdate === 'number' &&
    typeof (v as any).count === 'number'
  )
}

interface Window {
  start: number
  samples: number
  speedSum: number
  stalled: number
  abortsIssued: number
  completed: number
  aborted: number
  failed: number
  abortedNoData: number
  completedBytes: number
  hosts: Map<string, { count: number; speedSum: number }>
}

interface TelemetryWindow {
  start: number
  samples: number
  sampleSpeedSum: number
  stalledSamples: number
  abortDecisions: number
  attempts: number
  completed: number
  aborted: number
  failed: number
  abortTtfb: number
  abortStall: number
  abortSlow: number
  abortSkip: number
  rangedAttempts: number
  resumedAttempts: number
  fallbackAttempts: number
  committedAttempts: number
  rangeUnsupported: number
  cancelled: number
  requestFailures: number
  reassignableAttempts: number
  fixedAttempts: number
  transferredBytes: number
  completedBytes: number
  reassignableCompletedBytes: number
  reassignableCompletedDurationMs: number
  fixedCompletedBytes: number
  fixedCompletedDurationMs: number
  reassignableMirrors: Set<string>
  breakerSkips: number
  breakerTrips: number
  slowBreakerTrips: number
  durationMs: number
}

function newWindow(): Window {
  return {
    start: Date.now(),
    samples: 0,
    speedSum: 0,
    stalled: 0,
    abortsIssued: 0,
    completed: 0,
    aborted: 0,
    failed: 0,
    abortedNoData: 0,
    completedBytes: 0,
    hosts: new Map(),
  }
}

function newTelemetryWindow(): TelemetryWindow {
  return {
    start: Date.now(),
    samples: 0,
    sampleSpeedSum: 0,
    stalledSamples: 0,
    abortDecisions: 0,
    attempts: 0,
    completed: 0,
    aborted: 0,
    failed: 0,
    abortTtfb: 0,
    abortStall: 0,
    abortSlow: 0,
    abortSkip: 0,
    rangedAttempts: 0,
    resumedAttempts: 0,
    fallbackAttempts: 0,
    committedAttempts: 0,
    rangeUnsupported: 0,
    cancelled: 0,
    requestFailures: 0,
    reassignableAttempts: 0,
    fixedAttempts: 0,
    transferredBytes: 0,
    completedBytes: 0,
    reassignableCompletedBytes: 0,
    reassignableCompletedDurationMs: 0,
    fixedCompletedBytes: 0,
    fixedCompletedDurationMs: 0,
    reassignableMirrors: new Set(),
    breakerSkips: 0,
    breakerTrips: 0,
    slowBreakerTrips: 0,
    durationMs: 0,
  }
}

