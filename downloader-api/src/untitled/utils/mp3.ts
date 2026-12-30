const FRAME_SYNC = 0xe0;
// Zero in raw AAC, which starts with the same 11 bits.
const LAYER = 0x06;

/** An ID3 tag, or the 11 set bits that start every MPEG frame. */
export function isMp3(body: Buffer): boolean {
  if (body.subarray(0, 3).equals(Buffer.from('ID3'))) return true;
  return (
    body[0] === 0xff &&
    (body[1] & FRAME_SYNC) === FRAME_SYNC &&
    (body[1] & LAYER) !== 0
  );
}
