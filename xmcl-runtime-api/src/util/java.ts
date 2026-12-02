import { Java } from '../entities/java.schema'
import { JavaRecord } from '../entities/java'
import type { JavaVersion, ResolvedVersion } from '@xmcl/core'
import { getCompatibleJavaVersion } from '@xmcl/core'
import { parseVersion } from './mavenVersion'

export enum JavaCompatibleState {
  Matched,
  MayIncompatible,
  VeryLikelyIncompatible,
}

export interface AutoDetectedJava {
  preference: VersionPreference
  javaVersion: JavaVersion
  java: JavaRecord | undefined
  noJava?: boolean
  noVersion?: boolean
}

export interface VersionPreference {
  match: (v: Java) => boolean
  okay: (v: Java) => boolean
  requirement: string
}

export function selectJavaByPreference(allJava: JavaRecord[], { match, okay }: VersionPreference, preferredPath?: string) {
  const records = allJava.filter(v => v.valid)
  const bestMatched: JavaRecord[] = []
  const fine: JavaRecord[] = []
  const bad: JavaRecord[] = []
  for (const j of records) {
    if (match(j)) {
      bestMatched.push(j)
    } else if (okay(j)) {
      fine.push(j)
    } else {
      bad.push(j)
    }
  }
  if (bestMatched.length > 0) {
    if (preferredPath) {
      const preferred = bestMatched.find(j => j.path === preferredPath)
      if (preferred) {
        return [preferred, JavaCompatibleState.Matched] as const
      }
    }
    if (bestMatched.length > 1) {
      bestMatched.sort((a, b) => {
        const ao = a.path.toLowerCase().includes('openj9')
        const bo = b.path.toLowerCase().includes('openj9')
        return ao === bo ? 0 : ao ? 1 : -1
      })
    }
    return [bestMatched[0], JavaCompatibleState.Matched] as const
  }
  if (fine.length > 0) {
    return [fine[0], JavaCompatibleState.MayIncompatible] as const
  }
  return [bad[0], JavaCompatibleState.VeryLikelyIncompatible] as const
}

type InstanceResolvedVersion<T extends object> = T | (ResolvedVersion & T)

export function getVersionPreference<T extends object>(
  minecraft: string,
  forge: string | undefined,
  selectedVersion?: InstanceResolvedVersion<T>,
) {
  const JAVA_FORWARD_COMPAT_THRESHOLD = 16

  let javaVersion = selectedVersion && 'javaVersion' in selectedVersion ? selectedVersion?.javaVersion : undefined
  const compatibleJavaMajors = selectedVersion && 'compatibleJavaMajors' in selectedVersion
    ? selectedVersion.compatibleJavaMajors
    : undefined
  if (compatibleJavaMajors) {
    javaVersion = getCompatibleJavaVersion(compatibleJavaMajors, javaVersion)
    const match = (java: Java) => compatibleJavaMajors.includes(java.majorVersion)
    return {
      javaVersion,
      versionPref: {
        match,
        okay: match,
        requirement: [...new Set(compatibleJavaMajors)].sort((a, b) => a - b).map(major => `=${major}`).join(' || '),
      },
    }
  }
  const resolvedMcVersion = parseVersion(minecraft)
  const minecraftMinor = resolvedMcVersion.minorVersion!

  const getBuilderNumber = (v: string) => {
    const [, build] = v.split('_')
    const buildNumber = Number(build)
    return buildNumber
  }

  let preferredMatchedVersion: undefined | ((j: Java) => boolean)

  if (javaVersion) {
    const v = javaVersion
    preferredMatchedVersion = v.majorVersion >= JAVA_FORWARD_COMPAT_THRESHOLD
      ? (j) => j.majorVersion >= v.majorVersion
      : (j) => j.majorVersion === v.majorVersion
  }

  const getRequirement = (version: number) => {
    return version >= JAVA_FORWARD_COMPAT_THRESHOLD ? `>=${version}` : `=${version}`
  }

  let versionPref: VersionPreference
  if (minecraftMinor < 13) {
    versionPref = {
      match: preferredMatchedVersion || ((j) => j.majorVersion === 8),
      okay: j => j.majorVersion >= 8 && j.majorVersion <= 11,
      requirement: javaVersion ? getRequirement(javaVersion.majorVersion) : '=8',
    }
    if (!javaVersion) {
      javaVersion = {
        component: 'jre-legacy',
        majorVersion: 8,
      }
    }
  } else if (minecraftMinor >= 13 && minecraftMinor < 17) {
    versionPref = {
      match: preferredMatchedVersion || (j => j.majorVersion >= 8 && j.majorVersion <= 16),
      okay: _ => true,
      requirement: javaVersion ? getRequirement(javaVersion.majorVersion) : '>=8,<=16',
    }
    if (!javaVersion) {
      javaVersion = {
        component: 'jre-legacy',
        majorVersion: 8,
      }
    }
    // }
  } else {
    versionPref = {
      match: preferredMatchedVersion || (j => j.majorVersion >= 16),
      okay: _ => true,
      requirement: javaVersion ? getRequirement(javaVersion.majorVersion) : '>=16',
    }
    if (!javaVersion) {
      javaVersion = {
        component: 'java-runtime-alpha',
        majorVersion: 16,
      }
    }
  }

  return {
    javaVersion,
    versionPref,
  }
}

export function getAutoSelectedJava<T extends object>(
  all: JavaRecord[],
  minecraft: string,
  forge: string | undefined,
  selectedVersion?: InstanceResolvedVersion<T>,
  preferredPath?: string,
): AutoDetectedJava {
  const { javaVersion, versionPref } = getVersionPreference(minecraft, forge, selectedVersion)

  if (all.length === 0) {
    return {
      preference: versionPref,
      javaVersion,
      java: undefined,
      noJava: true,
      noVersion: !selectedVersion,
    }
  }

  const [computedJava, computedQuality] = selectJavaByPreference(all, versionPref, preferredPath)

  return computedQuality !== JavaCompatibleState.Matched
    ? {
      preference: versionPref,
      javaVersion,
      java: undefined,
      noVersion: !selectedVersion,
    }
    : {
      preference: versionPref,
      javaVersion,
      noVersion: !selectedVersion,
      java: {
        ...computedJava,
        valid: true,
      } as JavaRecord,
    }
}

export async function getAutoOrManuallJava(
  criteria: AutoDetectedJava,
  resolveJava: (path: string) => Promise<Java | undefined>,
  javaPath: string | undefined,
) {
  if (criteria.noJava) {
    return {
      auto: criteria,
    }
  }

  const userAssigned = javaPath && javaPath !== ''
  if (userAssigned) {
    const record = await resolveJava(javaPath)

    if (!record) {
      return {
        auto: criteria,
        java: {
          valid: false,
          path: javaPath,
          version: '',
          majorVersion: -1,
        } as JavaRecord,
      }
    }

    const resolvedValid = (record as Partial<JavaRecord>).valid !== false

    let resultQuality: JavaCompatibleState
    if (criteria.preference.match(record)) {
      resultQuality = JavaCompatibleState.Matched
    } else if (criteria.preference.okay(record)) {
      resultQuality = JavaCompatibleState.MayIncompatible
    } else {
      resultQuality = JavaCompatibleState.VeryLikelyIncompatible
    }

    return {
      auto: criteria,
      java: {
        ...record,
        valid: resolvedValid,
      } as JavaRecord,
      quality: resultQuality,
    }
  }

  return {
    auto: criteria,
  }
}
