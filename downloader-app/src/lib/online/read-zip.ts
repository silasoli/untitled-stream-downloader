import { crc32 } from 'node:zlib'

const END = 0x06054b50
const ENTRY = 0x02014b50
const LOCAL_HEADER_SIZE = 30
const UTF8_NAME = 0x0800

export interface ZippedFile {
  name: string
  content: Buffer
}

/** For the tests: opens a .zip without compression, and fails on anything that does not add up. */
export async function readZip(zip: Blob): Promise<ZippedFile[]> {
  const bytes = Buffer.from(await zip.arrayBuffer())
  const end = bytes.length - 22
  if (bytes.readUInt32LE(end) !== END) throw new Error('not a .zip')

  const files: ZippedFile[] = []
  let at = bytes.readUInt32LE(end + 16)
  for (let left = bytes.readUInt16LE(end + 10); left > 0; left--) {
    if (bytes.readUInt32LE(at) !== ENTRY) throw new Error('broken list of files')
    if (!(bytes.readUInt16LE(at + 8) & UTF8_NAME)) throw new Error('name not marked as UTF-8')
    if (bytes.readUInt16LE(at + 10) !== 0) throw new Error('compressed')
    const size = bytes.readUInt32LE(at + 24)
    const nameEnd = at + 46 + bytes.readUInt16LE(at + 28)
    const name = bytes.toString('utf8', at + 46, nameEnd)

    const header = bytes.readUInt32LE(at + 42)
    const start =
      header + LOCAL_HEADER_SIZE + bytes.readUInt16LE(header + 26) + bytes.readUInt16LE(header + 28)
    const content = bytes.subarray(start, start + size)
    if (crc32(content) !== bytes.readUInt32LE(at + 16)) throw new Error(`broken file: ${name}`)

    files.push({ name, content })
    at = nameEnd + bytes.readUInt16LE(at + 30) + bytes.readUInt16LE(at + 32)
  }
  return files
}
