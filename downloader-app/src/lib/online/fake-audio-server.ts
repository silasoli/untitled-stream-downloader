import {
  createServer,
  type IncomingHttpHeaders,
  type IncomingMessage,
  type ServerResponse,
} from 'node:http'
import type { AddressInfo } from 'node:net'
import { basename } from 'node:path'

/** Part of every token: search for it to prove that no link leaked. */
export const FAKE_TOKEN_MARK = 'fake-signature-that-must-never-leak'

const AUDIO_PREFIX = '/storage/v1/object/sign/private-transcoded-audio/fake-owner/'
const REDIRECTED_PREFIX = '/redirected/'
const LINK_LIFETIME_MS = 3 * 60 * 60 * 1000
const BODY_SIZE = 64 * 1024

export type Answer =
  | 'complete'
  | 'no-size'
  | 'cut'
  | 'stuck'
  | 'silent'
  | 'empty'
  | 'refused'
  | 'not-mp3'
  | 'redirect'
  | 'verification'

export interface AudioRequest {
  file: string
  headers: IncomingHttpHeaders
  /** The other side left before the whole answer was sent. */
  isAborted: boolean
}

const encode = (value: unknown) => Buffer.from(JSON.stringify(value)).toString('base64url')

const createToken = (expiresAt: Date) =>
  [
    encode({ alg: 'HS256', typ: 'JWT' }),
    encode({ exp: Math.floor(expiresAt.getTime() / 1000) }),
    FAKE_TOKEN_MARK,
  ].join('.')

const isTokenValid = (token: string | null) => {
  const [, payload, signature] = token?.split('.') ?? []
  if (signature !== FAKE_TOKEN_MARK) return false
  const { exp } = JSON.parse(Buffer.from(payload, 'base64url').toString()) as { exp: number }
  return exp * 1000 > Date.now()
}

/** Serves any file name it is asked for, each one with its own body. */
export class FakeAudioServer {
  /** Every request received, whatever the answer. */
  readonly requests: AudioRequest[] = []

  private readonly answers = new Map<string, Answer>()
  private readonly server = createServer((request, response) => this.handle(request, response))

  private constructor() {}

  static async start(): Promise<FakeAudioServer> {
    const fake = new FakeAudioServer()
    await new Promise<void>((resolve, reject) => {
      fake.server.once('error', reject)
      fake.server.listen(0, '127.0.0.1', resolve)
    })
    return fake
  }

  get origin(): string {
    const { port } = this.server.address() as AddressInfo
    return `http://127.0.0.1:${port}`
  }

  linkTo(file: string, expiresAt = new Date(Date.now() + LINK_LIFETIME_MS)): string {
    return `${this.origin}${AUDIO_PREFIX}${file}?token=${createToken(expiresAt)}`
  }

  answer(file: string, answer: Answer): void {
    this.answers.set(file, answer)
  }

  audioOf(file: string): Buffer {
    return this.bodyWith('ID3\x04\0\0\0\0\0\0', file)
  }

  close(): Promise<void> {
    return new Promise((resolve, reject) => {
      this.server.close((error) => (error ? reject(error) : resolve()))
      this.server.closeAllConnections()
    })
  }

  private handle(request: IncomingMessage, response: ServerResponse): void {
    const { pathname, searchParams } = new URL(request.url!, this.origin)
    const file = basename(pathname)
    const received: AudioRequest = { file, headers: request.headers, isAborted: false }
    this.requests.push(received)
    response.on('close', () => (received.isAborted = !response.writableFinished))

    if (pathname.startsWith(REDIRECTED_PREFIX)) {
      this.sendAudio(response, this.audioOf(file))
    } else if (!pathname.startsWith(AUDIO_PREFIX)) {
      response.writeHead(404).end()
    } else if (!isTokenValid(searchParams.get('token'))) {
      response.writeHead(400).end()
    } else {
      this.sendAnswer(response, file)
    }
  }

  private sendAnswer(response: ServerResponse, file: string): void {
    const audio = this.audioOf(file)
    const half = audio.subarray(0, audio.length / 2)
    switch (this.answers.get(file) ?? 'complete') {
      case 'complete':
        return this.sendAudio(response, audio)
      case 'no-size':
        response.writeHead(200, { 'content-type': 'audio/mpeg' })
        response.write(half)
        response.end(audio.subarray(half.length))
        return
      case 'cut':
        response.writeHead(200, { 'content-length': audio.length })
        response.write(half, () => response.destroy())
        return
      case 'stuck':
        response.writeHead(200, { 'content-length': audio.length })
        response.write(half)
        return
      case 'silent':
        return
      case 'empty':
        return this.sendAudio(response, Buffer.alloc(0))
      case 'not-mp3':
        return this.sendAudio(response, this.bodyWith('\0\0\0\x20ftypM4A ', file))
      case 'refused':
        response.writeHead(403).end()
        return
      case 'redirect':
        response.writeHead(302, { location: `${REDIRECTED_PREFIX}${file}` }).end()
        return
      case 'verification':
        response.writeHead(403, { 'cf-mitigated': 'challenge' }).end()
        return
    }
  }

  private sendAudio(response: ServerResponse, body: Buffer): void {
    response
      .writeHead(200, { 'content-type': 'audio/mpeg', 'content-length': body.length })
      .end(body)
  }

  private bodyWith(header: string, file: string): Buffer {
    return Buffer.concat([Buffer.from(header, 'latin1'), Buffer.alloc(BODY_SIZE, `<${file}>`)])
  }
}
