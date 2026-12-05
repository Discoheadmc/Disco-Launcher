/* eslint-disable camelcase */
import { setHandler } from '@xmcl/worker/helper'
import * as iconv from 'iconv-lite'
import { detect } from 'jschardet'
import { getSerializedError } from '~/infra/errors/error_serialize'
import { EncodingWorker } from './encodingWorker'

const AUTO_ENCODING_GUESS_MAX_BYTES = 512 * 128

const handler: EncodingWorker = {
  async decode(buffer: Buffer, encoding: string): Promise<string> {
    return iconv.decode(buffer, toNodeEncoding(encoding))
  },
  async guessEncodingByBuffer(buffer: Buffer): Promise<string | null> {
    const guessed = detect(Buffer.from(buffer).subarray(0, AUTO_ENCODING_GUESS_MAX_BYTES))
    if (!guessed || !guessed.encoding) {
      return null
    }

    return toIconvLiteEncoding(guessed.encoding)
  },
}

setHandler(handler, getSerializedError)

const UTF8 = 'utf8'
const UTF8_with_bom = 'utf8bom'

function toNodeEncoding(enc: string | null): string {
  if (enc === UTF8_with_bom || enc === null) {
    return UTF8
  }

  if (enc === 'xmaccyrillic') {
    return 'maccyrillic'
  }

  return enc
}

const JSCHARDET_TO_ICONV_ENCODINGS: { [name: string]: string } = {
  ibm866: 'cp866',
  big5: 'cp950',
}

function toIconvLiteEncoding(encodingName: string): string {
  const normalizedEncodingName = encodingName.replace(/[^a-zA-Z0-9]/g, '').toLowerCase()
  const mapped = JSCHARDET_TO_ICONV_ENCODINGS[normalizedEncodingName]

  return mapped || normalizedEncodingName
}
