export function normalizeForgeVersion(minecraftVersion: string, forgeVersion: string) {
  const dash = forgeVersion.indexOf('-')
  if (dash <= 0) return forgeVersion

  const embeddedMinecraft = forgeVersion.slice(0, dash)
  if (
    /^\d+\.\d+$/.test(embeddedMinecraft) &&
    minecraftVersion.startsWith(`${embeddedMinecraft}.`)
  ) {
    return `${minecraftVersion}${forgeVersion.slice(dash)}`
  }
  return forgeVersion
}

export function isBrokenJavaRuntimeError(error: unknown) {
  if (!(error instanceof Error)) return false
  return error.message.includes("missing `server' JVM") ||
    /(?:jvm\.dll|libjvm\.(?:so|dylib)).*(?:missing|not found)/i.test(error.message) ||
    /could not create the java virtual machine/i.test(error.message)
}
