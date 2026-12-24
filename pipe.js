'use strict'
// Messages of any size over a WebRTC data channel: a note (JSON) plus optional bytes, in chunks that can interleave.
function makePipe(channel, hear, limit = () => 80e6) {
  const CHUNK = 32 * 1024
  const parts = new Map()
  let next = 1
  channel.binaryType = 'arraybuffer'
  channel.bufferedAmountLowThreshold = 256 * 1024
  const room = () => new Promise(go => {
    const look = () => (channel.bufferedAmount < 1024 * 1024 || channel.readyState !== 'open' ? go() : setTimeout(look, 8))
    look()
  })
  channel.addEventListener('message', event => {
    if (!(event.data instanceof ArrayBuffer) || event.data.byteLength < 5) return
    const id = new DataView(event.data).getUint32(0)
    const isLast = new Uint8Array(event.data)[4] === 1
    const got = parts.get(id) ?? { size: 0, list: [] }
    got.list.push(new Uint8Array(event.data, 5))
    got.size += event.data.byteLength - 5
    if (got.size > limit() || parts.size > 64) return channel.close()
    if (!isLast) return parts.set(id, got)
    parts.delete(id)
    const whole = new Uint8Array(got.size)
    let at = 0
    for (const one of got.list) {
      whole.set(one, at)
      at += one.length
    }
    try {
      const length = new DataView(whole.buffer).getUint32(0)
      hear(JSON.parse(new TextDecoder().decode(whole.subarray(4, 4 + length))), whole.slice(4 + length))
    } catch {
      channel.close()
    }
  })
  return async (note, bytes = new Uint8Array(0)) => {
    const words = new TextEncoder().encode(JSON.stringify(note))
    const whole = new Uint8Array(4 + words.length + bytes.length)
    new DataView(whole.buffer).setUint32(0, words.length)
    whole.set(words, 4)
    whole.set(bytes, 4 + words.length)
    const id = next++
    for (let at = 0; at < whole.length; at += CHUNK) {
      if (channel.bufferedAmount > 1024 * 1024) await room()
      if (channel.readyState !== 'open') throw new Error('gone')
      const piece = whole.subarray(at, at + CHUNK)
      const out = new Uint8Array(5 + piece.length)
      new DataView(out.buffer).setUint32(0, id)
      out[4] = at + CHUNK >= whole.length ? 1 : 0
      out.set(piece, 5)
      channel.send(out)
    }
  }
}
// The certificate fingerprints of both ends. Signed into the password check, so nobody can sit in the middle.
const fingerprint = sdp => (sdp?.match(/^a=fingerprint:(.+)$/m)?.[1] ?? '').trim().toLowerCase()
