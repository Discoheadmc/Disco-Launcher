export function splitCommandLine(command: string): string[] {
  const args: string[] = []
  const regex = /[^\s"']+|"([^"]*)"|'([^']*)'/g
  let match

  while ((match = regex.exec(command)) !== null) {
    if (match[1]) {
      args.push(match[1])
    } else if (match[2]) {
      args.push(match[2])
    } else {
      args.push(match[0])
    }
  }

  return args
}

export function normalizeCommandLine(cmd?: string[] | string) {
  return cmd ? typeof cmd === 'string' ? splitCommandLine(cmd) : cmd : cmd
}
