export interface Platform {
  os: 'osx' | 'linux' | 'windows' | 'unknown'
  osRelease: string
  arch: 'x64' | 'arm' | 'arm64' | 'ia32' | 'loong64' | 'mips' | 'mipsel' | 'ppc' | 'ppc64' | 'riscv64' | 's390' | 's390x'
}
