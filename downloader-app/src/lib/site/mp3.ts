const ID3 = [0x49, 0x44, 0x33]
const FRAME_SYNC = 0xe0
// Zero in raw AAC, which starts with the same 11 bits.
const LAYER = 0x06

/** An ID3 tag, or the 11 set bits that start every MPEG frame. The first 3 bytes are enough. */
export function isMp3(body: Uint8Array): boolean {
  if (ID3.every((byte, index) => body[index] === byte)) return true
  return body[0] === 0xff && (body[1] & FRAME_SYNC) === FRAME_SYNC && (body[1] & LAYER) !== 0
}
