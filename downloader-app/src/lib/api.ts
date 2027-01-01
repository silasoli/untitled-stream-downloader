import type { ProjectList } from './project-list'
import type { LocalRun } from './run'

const NO_CONTACT =
  'Não foi possível falar com o aplicativo. Confira se ele está aberto e tente de novo.'

/** What is missing takes the default of the API. */
export interface Destination {
  place?: string
  folderName?: string
}

/** Fails with a message ready to be shown, and the error's id as its cause. */
export async function startDownload(
  list: ProjectList,
  selected: string[],
  destination: Destination = {},
): Promise<LocalRun> {
  const answer = await post('/api/downloads', { ...list, selected, ...destination })
  if (answer?.ok && answer.body) return answer.body as LocalRun
  const { id } = (answer?.body ?? {}) as { id?: unknown }
  throw new Error(messageOf(answer?.body) ?? NO_CONTACT, { cause: id })
}

/** Empty when it cannot be read: the API uses it all the same. */
export async function readDefaultPlace(): Promise<string> {
  try {
    const { place } = await (await fetch('/api/downloads/place')).json()
    return typeof place === 'string' ? place : ''
  } catch {
    return ''
  }
}

/** Every track that allows it, without a position. Fails with a message ready to be shown. */
export async function retryTracks(position?: number): Promise<void> {
  const answer = await post('/api/downloads/retry', { position })
  if (!answer?.ok) throw new Error(messageOf(answer?.body) ?? NO_CONTACT)
}

/** Fails with a message ready to be shown. */
export async function clearRun(): Promise<void> {
  const response = await fetch('/api/downloads', { method: 'DELETE' }).catch(() => null)
  if (response?.ok) return
  throw new Error(messageOf(await response?.json().catch(() => null)) ?? NO_CONTACT)
}

async function post(path: string, body: unknown): Promise<{ ok: boolean; body: unknown } | null> {
  try {
    const response = await fetch(path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })
    return { ok: response.ok, body: await response.json() }
  } catch {
    return null
  }
}

function messageOf(body: unknown): string | null {
  const message = (body as { message?: unknown } | null | undefined)?.message
  return typeof message === 'string' ? message : null
}
