import { createHash } from 'crypto'

export const getUUID = (input: string) => {
  input = `OfflinePlayer:${input}`
  const md5Bytes = createHash('md5').update(input).digest()
  md5Bytes[6] &= 0x0f
  md5Bytes[6] |= 0x30
  md5Bytes[8] &= 0x3f
  md5Bytes[8] |= 0x80
  return md5Bytes.toString('hex').replace(/(\w{8})(\w{4})(\w{4})(\w{4})(\w{12})/, '$1-$2-$3-$4-$5')
}
