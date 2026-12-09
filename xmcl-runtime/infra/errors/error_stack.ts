class _StackFrame {
  public static regex = /^(\s+at)?(.*?)(@|\s\(|\s)([^(\n]+):(\d+):(\d+)(\)?)$/
  public static baseSize = 58
  public sizeInBytes = 0
  public level: number
  public method: string
  public assembly: string
  public fileName = ''
  public line = 0

  constructor(frame: string, level: number) {
    this.level = level
    this.method = '<no_method>'
    this.assembly = frame.trim()
    const matches = frame.match(_StackFrame.regex)
    if (matches && matches.length >= 5) {
      this.method = (matches[2])?.trim() || this.method
      this.fileName = (matches[4])?.trim() || '<no_filename>'
      this.line = parseInt(matches[5]) || 0
    }

    this.sizeInBytes += this.method.length
    this.sizeInBytes += this.fileName.length
    this.sizeInBytes += this.assembly.length

    this.sizeInBytes += _StackFrame.baseSize
    this.sizeInBytes += this.level.toString().length
    this.sizeInBytes += this.line.toString().length
  }
}

export const parseStack = (stack: any) => {
  let parsedStack: _StackFrame[] | undefined
  if (typeof stack === 'string') {
    const frames = stack.split('\n')
    parsedStack = []
    let level = 0

    let totalSizeInBytes = 0
    for (let i = 0; i <= frames.length; i++) {
      const frame = frames[i]
      if (_StackFrame.regex.test(frame)) {
        const parsedFrame = new _StackFrame(frames[i], level++)
        totalSizeInBytes += parsedFrame.sizeInBytes
        parsedStack.push(parsedFrame)
      }
    }

    const exceptionParsedStackThreshold = 32 * 1024
    if (totalSizeInBytes > exceptionParsedStackThreshold) {
      let left = 0
      let right = parsedStack.length - 1
      let size = 0
      let acceptedLeft = left
      let acceptedRight = right

      while (left < right) {
        const lSize = parsedStack[left].sizeInBytes
        const rSize = parsedStack[right].sizeInBytes
        size += lSize + rSize

        if (size > exceptionParsedStackThreshold) {
          const howMany = acceptedRight - acceptedLeft + 1
          parsedStack.splice(acceptedLeft, howMany)
          break
        }

        acceptedLeft = left
        acceptedRight = right

        left++
        right--
      }
    }
  }

  return parsedStack
}
