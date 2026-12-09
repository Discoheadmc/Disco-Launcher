import { describe, test, expect } from 'vitest'
import {
  getAutoOrManuallJava,
  getAutoSelectedJava,
  getVersionPreference,
  selectJavaByPreference,
  JavaCompatibleState,
} from './java'
import type { JavaRecord } from '../entities/java'

function rec(over: Partial<JavaRecord>): JavaRecord {
  return {
    path: '/j',
    version: '1.0',
    majorVersion: 8,
    valid: true,
    ...over,
  }
}

describe('Prism explicit Java compatibility', () => {
  const version = {
    javaVersion: { component: 'jre-legacy', majorVersion: 8 },
    compatibleJavaMajors: [17, 21, 23, 24, 25],
  }

  test.each([17, 21, 23, 24, 25])('accepts declared Java %i for Minecraft 1.7.10', (majorVersion) => {
    const { versionPref } = getVersionPreference('1.7.10', '10.13.4.1614', version)
    expect(versionPref.match(rec({ majorVersion }))).toBe(true)
  })

  test.each([8, 11, 16, 18, 22, 26])('rejects undeclared Java %i without forward-compat guessing', (majorVersion) => {
    const { versionPref } = getVersionPreference('1.7.10', '10.13.4.1614', version)
    expect(versionPref.match(rec({ majorVersion }))).toBe(false)
    expect(versionPref.okay(rec({ majorVersion }))).toBe(false)
  })

  test('auto-selects installed Java 21 over Java 8 and does not request Java 17', () => {
    const java21 = rec({ majorVersion: 21, path: '/java21' })
    const selected = getAutoSelectedJava([rec({ majorVersion: 8 }), java21], '1.7.10', undefined, version)
    expect(selected.java?.path).toBe(java21.path)
    expect(selected.preference.requirement).toBe('=17 || =21 || =23 || =24 || =25')
  })

  test('requests a compatible downloadable runtime when only Java 8 is installed', () => {
    const selected = getAutoSelectedJava([rec({ majorVersion: 8 })], '1.7.10', undefined, version)
    expect(selected.java).toBeUndefined()
    expect(selected.javaVersion).toEqual({ component: 'java-runtime-gamma', majorVersion: 17 })
  })

  test('manually selected Java 17 is matched, while pinned Java 8 stays incompatible', async () => {
    const java17 = rec({ majorVersion: 17, path: '/java17' })
    const java8 = rec({ majorVersion: 8, path: '/java8' })
    const selected = getAutoSelectedJava([java8, java17], '1.7.10', undefined, version)
    const compatible = await getAutoOrManuallJava(selected, async () => java17, java17.path)
    const incompatible = await getAutoOrManuallJava(selected, async () => java8, java8.path)
    expect(compatible.quality).toBe(JavaCompatibleState.Matched)
    expect(incompatible.quality).toBe(JavaCompatibleState.VeryLikelyIncompatible)
  })
})

describe('getVersionPreference - okay predicate for MC < 1.13', () => {
  test('Java 8 is the matched (best) version', () => {
    const { versionPref } = getVersionPreference('1.12.2', undefined)
    expect(versionPref.match(rec({ majorVersion: 8 }))).toBe(true)
  })

  test('Java 7 is not okay (cannot run modern MC)', () => {
    const { versionPref } = getVersionPreference('1.12.2', undefined)
    expect(versionPref.match(rec({ majorVersion: 7 }))).toBe(false)
    expect(versionPref.okay(rec({ majorVersion: 7 }))).toBe(false)
  })

  test('Java 6 is not okay', () => {
    const { versionPref } = getVersionPreference('1.7.10', undefined)
    expect(versionPref.okay(rec({ majorVersion: 6 }))).toBe(false)
  })

  test('Java 11 is okay (close-enough alternative when Java 8 absent)', () => {
    const { versionPref } = getVersionPreference('1.12.2', undefined)
    expect(versionPref.okay(rec({ majorVersion: 11 }))).toBe(true)
  })

  test('Java 17 is not okay for legacy MC (would require explicit user override)', () => {
    const { versionPref } = getVersionPreference('1.12.2', undefined)
    expect(versionPref.okay(rec({ majorVersion: 17 }))).toBe(false)
  })
})

describe('selectJavaByPreference - OpenJ9 deprioritization', () => {
  test('HotSpot is preferred over OpenJ9 when both match (regardless of input order)', () => {
    const { versionPref } = getVersionPreference('1.21', undefined)
    const hotspot = rec({ majorVersion: 21, path: '/opt/temurin-21/bin/java' })
    const openj9 = rec({ majorVersion: 21, path: '/opt/openj9-21/bin/java' })

    const [pickedA] = selectJavaByPreference([hotspot, openj9], versionPref)
    expect(pickedA.path).toBe(hotspot.path)

    const [pickedB] = selectJavaByPreference([openj9, hotspot], versionPref)
    expect(pickedB.path).toBe(hotspot.path)
  })

  test('OpenJ9 is still selected when it is the only matched option', () => {
    const { versionPref } = getVersionPreference('1.21', undefined)
    const openj9 = rec({ majorVersion: 21, path: '/opt/openj9-21/bin/java' })
    const [picked] = selectJavaByPreference([openj9], versionPref)
    expect(picked.path).toBe(openj9.path)
  })
})

describe('selectJavaByPreference - global preferred path', () => {
  test('preferred path wins over other matched javas', () => {
    const { versionPref } = getVersionPreference('1.21', undefined)
    const a = rec({ majorVersion: 21, path: '/opt/temurin-21/bin/java' })
    const b = rec({ majorVersion: 21, path: '/opt/graal-21/bin/java' })
    const [picked] = selectJavaByPreference([a, b], versionPref, b.path)
    expect(picked.path).toBe(b.path)
  })

  test('preferred path is ignored when it is not compatible (fallback to auto)', () => {
    const { versionPref } = getVersionPreference('1.7.10', undefined)
    const java8 = rec({ majorVersion: 8, path: '/opt/java8/bin/java' })
    const preferred21 = rec({ majorVersion: 21, path: '/opt/java21/bin/java' })
    const [picked, quality] = selectJavaByPreference([java8, preferred21], versionPref, preferred21.path)
    expect(picked.path).toBe(java8.path)
    expect(quality).toBe(JavaCompatibleState.Matched)
  })

  test('getAutoSelectedJava honors preferred path when compatible', () => {
    const a = rec({ majorVersion: 21, path: '/opt/temurin-21/bin/java' })
    const b = rec({ majorVersion: 21, path: '/opt/graal-21/bin/java' })
    const result = getAutoSelectedJava([a, b], '1.21.1', undefined, undefined, b.path)
    expect(result.java?.path).toBe(b.path)
  })

  test('getAutoSelectedJava falls back to auto when preferred is incompatible', () => {
    const java21 = rec({ majorVersion: 21, path: '/opt/java21/bin/java' })
    const preferred8 = rec({ majorVersion: 8, path: '/opt/java8/bin/java' })
    const result = getAutoSelectedJava([java21, preferred8], '1.21.1', undefined, undefined, preferred8.path)
    expect(result.java?.path).toBe(java21.path)
  })
})

describe('getAutoOrManuallJava - stale / invalid pinned path', () => {
  test('invalid pinned java surfaces as { valid: false } and never as a fake valid record', async () => {
    const auto = rec({ majorVersion: 21, path: '/auto/java' })
    const criteria = getAutoSelectedJava([auto], '1.21.1', undefined)

    const result = await getAutoOrManuallJava(
      criteria,
      async () => ({
        path: '/pinned/stale/java',
        version: '21',
        majorVersion: 21,
        valid: false,
      } as any),
      '/pinned/stale/java',
    )

    expect(result.java?.valid).toBe(false)
  })

  test('unresolvable pinned path returns { valid: false } (already covered, kept as regression guard)', async () => {
    const auto = rec({ majorVersion: 21, path: '/auto/java' })
    const criteria = getAutoSelectedJava([auto], '1.21.1', undefined)

    const result = await getAutoOrManuallJava(
      criteria,
      async () => undefined,
      '/deleted/java',
    )

    expect(result.java?.valid).toBe(false)
    expect(result.java?.path).toBe('/deleted/java')
  })

  test('callers using the valid-aware fallback get the working auto java when pin is broken', async () => {
    const autoJava = rec({ majorVersion: 21, path: '/auto/java' })
    const criteria = getAutoSelectedJava([autoJava], '1.21.1', undefined)
    const result = await getAutoOrManuallJava(
      criteria,
      async () => undefined,
      '/deleted/java',
    )

    const picked = (result.java?.valid ? result.java : undefined) || result.auto.java
    expect(picked?.path).toBe(autoJava.path)
    expect(picked?.valid).toBe(true)
  })
})

describe('getVersionPreference - forward compatibility from Java 16', () => {
  test('Java 25 satisfies a Java 21 requirement', () => {
    const { versionPref } = getVersionPreference('1.20.5', undefined, {
      javaVersion: { component: 'java-runtime-delta', majorVersion: 21 },
    } as any)
    expect(versionPref.match(rec({ majorVersion: 25 }))).toBe(true)
  })

  test('Java 25 satisfies a Java 17 requirement', () => {
    const { versionPref } = getVersionPreference('1.20.1', undefined, {
      javaVersion: { component: 'java-runtime-gamma', majorVersion: 17 },
    } as any)
    expect(versionPref.match(rec({ majorVersion: 25 }))).toBe(true)
  })

  test('Java 21 satisfies a Java 16 requirement', () => {
    const { versionPref } = getVersionPreference('1.17.1', undefined, {
      javaVersion: { component: 'java-runtime-alpha', majorVersion: 16 },
    } as any)
    expect(versionPref.match(rec({ majorVersion: 21 }))).toBe(true)
  })

  test('Java 8 requirement is still strict (no forward-compat for legacy MC)', () => {
    const { versionPref } = getVersionPreference('1.12.2', undefined, {
      javaVersion: { component: 'jre-legacy', majorVersion: 8 },
    } as any)
    expect(versionPref.match(rec({ majorVersion: 8 }))).toBe(true)
    expect(versionPref.match(rec({ majorVersion: 17 }))).toBe(false)
    expect(versionPref.match(rec({ majorVersion: 25 }))).toBe(false)
  })

  test('getAutoSelectedJava picks Java 25 when requirement is Java 17', () => {
    const java25 = rec({ majorVersion: 25, path: '/opt/jdk-25/bin/java' })
    const result = getAutoSelectedJava([java25], '1.20.1', undefined, {
      javaVersion: { component: 'java-runtime-gamma', majorVersion: 17 },
    } as any)
    expect(result.java?.path).toBe(java25.path)
  })
})

describe('getVersionPreference - version buckets (auto mode, no explicit javaVersion)', () => {
  test('legacy MC (<1.13) requires Java 8, tolerates 9–11, rejects newer', () => {
    const { versionPref, javaVersion } = getVersionPreference('1.12.2', undefined)
    expect(versionPref.requirement).toBe('=8')
    expect(javaVersion).toEqual({ component: 'jre-legacy', majorVersion: 8 })
    expect(versionPref.match(rec({ majorVersion: 8 }))).toBe(true)
    expect(versionPref.match(rec({ majorVersion: 11 }))).toBe(false)
    expect(versionPref.okay(rec({ majorVersion: 9 }))).toBe(true)
    expect(versionPref.okay(rec({ majorVersion: 11 }))).toBe(true)
    expect(versionPref.okay(rec({ majorVersion: 12 }))).toBe(false)
    expect(versionPref.okay(rec({ majorVersion: 17 }))).toBe(false)
  })

  test('mid MC (1.13–1.16) matches Java 8–16 and tolerates anything else', () => {
    const { versionPref, javaVersion } = getVersionPreference('1.16.5', undefined)
    expect(versionPref.requirement).toBe('>=8,<=16')
    expect(javaVersion).toEqual({ component: 'jre-legacy', majorVersion: 8 })
    expect(versionPref.match(rec({ majorVersion: 8 }))).toBe(true)
    expect(versionPref.match(rec({ majorVersion: 16 }))).toBe(true)
    expect(versionPref.match(rec({ majorVersion: 17 }))).toBe(false)
    expect(versionPref.okay(rec({ majorVersion: 21 }))).toBe(true)
    expect(versionPref.okay(rec({ majorVersion: 7 }))).toBe(true)
  })

  test('modern MC (1.17+) matches Java >=16 and tolerates anything', () => {
    const { versionPref, javaVersion } = getVersionPreference('1.21.1', undefined)
    expect(versionPref.requirement).toBe('>=16')
    expect(javaVersion).toEqual({ component: 'java-runtime-alpha', majorVersion: 16 })
    expect(versionPref.match(rec({ majorVersion: 16 }))).toBe(true)
    expect(versionPref.match(rec({ majorVersion: 21 }))).toBe(true)
    expect(versionPref.match(rec({ majorVersion: 8 }))).toBe(false)
    expect(versionPref.okay(rec({ majorVersion: 8 }))).toBe(true)
  })

  test('the 1.13 lower boundary uses the mid bucket, 1.12 uses legacy', () => {
    expect(getVersionPreference('1.13', undefined).versionPref.requirement).toBe('>=8,<=16')
    expect(getVersionPreference('1.12.2', undefined).versionPref.requirement).toBe('=8')
  })

  test('the 1.17 lower boundary uses the modern bucket', () => {
    expect(getVersionPreference('1.17', undefined).versionPref.requirement).toBe('>=16')
    expect(getVersionPreference('1.16.5', undefined).versionPref.requirement).toBe('>=8,<=16')
  })
})

describe('getVersionPreference - explicit javaVersion overrides the bucket default', () => {
  test('a modern requirement (>=16) is forward-compatible', () => {
    const { versionPref, javaVersion } = getVersionPreference('1.20.1', undefined, {
      javaVersion: { component: 'java-runtime-gamma', majorVersion: 17 },
    } as any)
    expect(versionPref.requirement).toBe('>=17')
    expect(javaVersion).toEqual({ component: 'java-runtime-gamma', majorVersion: 17 })
    expect(versionPref.match(rec({ majorVersion: 17 }))).toBe(true)
    expect(versionPref.match(rec({ majorVersion: 21 }))).toBe(true)
    expect(versionPref.match(rec({ majorVersion: 16 }))).toBe(false)
  })

  test('a legacy requirement (<16) stays an exact match', () => {
    const { versionPref } = getVersionPreference('1.12.2', undefined, {
      javaVersion: { component: 'jre-legacy', majorVersion: 8 },
    } as any)
    expect(versionPref.requirement).toBe('=8')
    expect(versionPref.match(rec({ majorVersion: 8 }))).toBe(true)
    expect(versionPref.match(rec({ majorVersion: 9 }))).toBe(false)
    expect(versionPref.match(rec({ majorVersion: 11 }))).toBe(false)
  })
})

describe('selectJavaByPreference - bucket priority and filtering', () => {
  test('a matched java always beats a merely-okay one', () => {
    const { versionPref } = getVersionPreference('1.16.5', undefined)
    const okayOnly = rec({ majorVersion: 21, path: '/okay' })
    const matched = rec({ majorVersion: 16, path: '/matched' })
    const [picked, quality] = selectJavaByPreference([okayOnly, matched], versionPref)
    expect(picked.path).toBe(matched.path)
    expect(quality).toBe(JavaCompatibleState.Matched)
  })

  test('falls back to an okay java when nothing matches', () => {
    const { versionPref } = getVersionPreference('1.12.2', undefined)
    const okayOnly = rec({ majorVersion: 11, path: '/okay' })
    const [picked, quality] = selectJavaByPreference([okayOnly], versionPref)
    expect(picked.path).toBe(okayOnly.path)
    expect(quality).toBe(JavaCompatibleState.MayIncompatible)
  })

  test('falls back to a bad java as the last resort', () => {
    const { versionPref } = getVersionPreference('1.12.2', undefined)
    const bad = rec({ majorVersion: 21, path: '/bad' })
    const [picked, quality] = selectJavaByPreference([bad], versionPref)
    expect(picked.path).toBe(bad.path)
    expect(quality).toBe(JavaCompatibleState.VeryLikelyIncompatible)
  })

  test('invalid java records are ignored during selection', () => {
    const { versionPref } = getVersionPreference('1.21.1', undefined)
    const invalidMatch = rec({ majorVersion: 21, path: '/invalid', valid: false })
    const validMatch = rec({ majorVersion: 17, path: '/valid' })
    const [picked] = selectJavaByPreference([invalidMatch, validMatch], versionPref)
    expect(picked.path).toBe(validMatch.path)
  })

  test('a preferred path that is only "okay" (not a match) is NOT forced', () => {
    const { versionPref } = getVersionPreference('1.12.2', undefined)
    const okayA = rec({ majorVersion: 9, path: '/a' })
    const okayPreferred = rec({ majorVersion: 11, path: '/preferred' })
    const [picked, quality] = selectJavaByPreference([okayA, okayPreferred], versionPref, okayPreferred.path)
    expect(picked.path).toBe(okayA.path)
    expect(quality).toBe(JavaCompatibleState.MayIncompatible)
  })

  test('a preferred path that does not exist is ignored (normal selection)', () => {
    const { versionPref } = getVersionPreference('1.21.1', undefined)
    const a = rec({ majorVersion: 17, path: '/a' })
    const b = rec({ majorVersion: 21, path: '/b' })
    const [picked] = selectJavaByPreference([a, b], versionPref, '/does/not/exist')
    expect(picked.path).toBe(a.path)
  })
})

describe('getAutoSelectedJava - auto detection states', () => {
  test('reports noJava when nothing is installed', () => {
    const result = getAutoSelectedJava([], '1.21.1', undefined)
    expect(result.noJava).toBe(true)
    expect(result.java).toBeUndefined()
  })

  test('returns undefined java (install pending) when installed javas do not match', () => {
    const java8 = rec({ majorVersion: 8, path: '/opt/java8' })
    const result = getAutoSelectedJava([java8], '1.21.1', undefined)
    expect(result.java).toBeUndefined()
    expect(result.noJava).toBeUndefined()
  })

  test('sets noVersion when the resolved version is not provided', () => {
    const java21 = rec({ majorVersion: 21, path: '/opt/java21' })
    const withoutVersion = getAutoSelectedJava([java21], '1.21.1', undefined)
    expect(withoutVersion.noVersion).toBe(true)
    const withVersion = getAutoSelectedJava([java21], '1.21.1', undefined, {
      javaVersion: { component: 'java-runtime-gamma', majorVersion: 17 },
    } as any)
    expect(withVersion.noVersion).toBe(false)
  })

  test('returns the matched java as a valid record', () => {
    const java21 = rec({ majorVersion: 21, path: '/opt/java21' })
    const result = getAutoSelectedJava([java21], '1.21.1', undefined)
    expect(result.java?.path).toBe(java21.path)
    expect(result.java?.valid).toBe(true)
  })
})

describe('getAutoOrManuallJava - pinned java quality classification', () => {
  const criteriaFor = (mc: string, all: JavaRecord[]) => getAutoSelectedJava(all, mc, undefined)

  test('no java installed short-circuits to { auto } only', async () => {
    const criteria = getAutoSelectedJava([], '1.21.1', undefined)
    const result = await getAutoOrManuallJava(criteria, async () => undefined, '/pinned')
    expect(result.java).toBeUndefined()
    expect(result.auto).toBe(criteria)
  })

  test('no pin returns { auto } only', async () => {
    const auto = rec({ majorVersion: 21, path: '/auto' })
    const criteria = criteriaFor('1.21.1', [auto])
    const result = await getAutoOrManuallJava(criteria, async () => { throw new Error('should not resolve') }, undefined)
    expect(result.java).toBeUndefined()
    expect(result.auto).toBe(criteria)
  })

  test('pinned java that matches is classified Matched', async () => {
    const auto = rec({ majorVersion: 21, path: '/auto' })
    const criteria = criteriaFor('1.21.1', [auto])
    const pinned = rec({ majorVersion: 17, path: '/pinned' })
    const result = await getAutoOrManuallJava(criteria, async () => pinned, pinned.path)
    expect(result.java?.path).toBe(pinned.path)
    expect(result.quality).toBe(JavaCompatibleState.Matched)
  })

  test('pinned java that is okay-but-not-match is MayIncompatible', async () => {
    const auto = rec({ majorVersion: 21, path: '/auto' })
    const criteria = criteriaFor('1.21.1', [auto])
    const pinned = rec({ majorVersion: 8, path: '/pinned' })
    const result = await getAutoOrManuallJava(criteria, async () => pinned, pinned.path)
    expect(result.java?.path).toBe(pinned.path)
    expect(result.quality).toBe(JavaCompatibleState.MayIncompatible)
  })

  test('pinned java that is neither match nor okay is VeryLikelyIncompatible', async () => {
    const auto = rec({ majorVersion: 8, path: '/auto' })
    const criteria = criteriaFor('1.12.2', [auto])
    const pinned = rec({ majorVersion: 21, path: '/pinned' })
    const result = await getAutoOrManuallJava(criteria, async () => pinned, pinned.path)
    expect(result.java?.path).toBe(pinned.path)
    expect(result.quality).toBe(JavaCompatibleState.VeryLikelyIncompatible)
  })
})

describe('global Java preference - end-to-end selection & fallback', () => {
  // globally preferred java first, and only falls back to auto-detection /
  const preferredPathFor = (globalJava: string) => globalJava || undefined

  test('preferred java is used when it is compatible with the version', () => {
    const graal = rec({ majorVersion: 21, path: '/opt/graal-21/bin/java' })
    const temurin = rec({ majorVersion: 21, path: '/opt/temurin-21/bin/java' })
    const result = getAutoSelectedJava([temurin, graal], '1.21.1', undefined, undefined, preferredPathFor(graal.path))
    expect(result.java?.path).toBe(graal.path)
  })

  test('preferred java wins even over the HotSpot-vs-OpenJ9 tie-breaker', () => {
    const hotspot = rec({ majorVersion: 21, path: '/opt/temurin-21/bin/java' })
    const openj9 = rec({ majorVersion: 21, path: '/opt/openj9-21/bin/java' })
    const result = getAutoSelectedJava([hotspot, openj9], '1.21.1', undefined, undefined, preferredPathFor(openj9.path))
    expect(result.java?.path).toBe(openj9.path)
  })

  test('incompatible preferred java falls back to a compatible one', () => {
    const java8 = rec({ majorVersion: 8, path: '/opt/java8/bin/java' })
    const java21 = rec({ majorVersion: 21, path: '/opt/java21/bin/java' })
    const result = getAutoSelectedJava([java8, java21], '1.21.1', undefined, undefined, preferredPathFor(java8.path))
    expect(result.java?.path).toBe(java21.path)
  })

  test('incompatible preferred java with no compatible alternative => install pending', () => {
    const java8 = rec({ majorVersion: 8, path: '/opt/java8/bin/java' })
    const result = getAutoSelectedJava([java8], '1.21.1', undefined, undefined, preferredPathFor(java8.path))
    expect(result.java).toBeUndefined()
    expect(result.noJava).toBeUndefined()
  })

  test('empty global preference behaves exactly like plain auto-selection', () => {
    const a = rec({ majorVersion: 17, path: '/a' })
    const b = rec({ majorVersion: 21, path: '/b' })
    const withEmpty = getAutoSelectedJava([a, b], '1.21.1', undefined, undefined, preferredPathFor(''))
    const plain = getAutoSelectedJava([a, b], '1.21.1', undefined)
    expect(withEmpty.java?.path).toBe(plain.java?.path)
  })

  test('a per-instance pin still overrides the global preference', async () => {
    // global-preference auto-detection; launch.ts prefers the valid pin.
    const globalPreferred = rec({ majorVersion: 21, path: '/opt/global-21/bin/java' })
    const instancePinned = rec({ majorVersion: 17, path: '/opt/instance-17/bin/java' })
    const criteria = getAutoSelectedJava(
      [globalPreferred, instancePinned], '1.21.1', undefined, undefined, globalPreferred.path,
    )
    expect(criteria.java?.path).toBe(globalPreferred.path)
    const result = await getAutoOrManuallJava(criteria, async () => instancePinned, instancePinned.path)
    const picked = (result.java?.valid ? result.java : undefined) || result.auto.java
    expect(picked?.path).toBe(instancePinned.path)
  })
})
