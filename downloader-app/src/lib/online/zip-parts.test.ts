// @vitest-environment node
import { beforeEach, describe, expect, it } from 'vitest'
import { readZip } from './read-zip'
import { PART_LIMIT_BYTES, ZipParts } from './zip-parts'

const LIMIT = 100

describe('ZipParts', () => {
  let saved: { name: string; zip: Blob }[]
  let parts: ZipParts

  const start = (limit?: number) =>
    new ZipParts('Verão', (zip, name) => void saved.push({ zip, name }), limit)
  const contentOf = (position: number, size: number) => `${position}`.repeat(size)
  const add = (position: number, size = 40) =>
    parts.add({
      position,
      name: `Faixa ${position}.mp3`,
      audio: new Blob([contentOf(position, size)]),
    })
  const savedNames = () => saved.map(({ name }) => name)
  const filesOf = async (index: number) =>
    (await readZip(saved[index].zip)).map(({ name }) => Number(/\d+/.exec(name)![0]))

  beforeEach(() => {
    saved = []
    parts = start(LIMIT)
  })

  it('should limit a part to 300 MB of audio by default', () => {
    expect(PART_LIMIT_BYTES).toBe(300_000_000)
  })

  describe('a project that fits in one file', () => {
    it('should keep the name and the content of each track, accents included', async () => {
      const names = ['Ação.mp3', 'Ação (2).mp3', '夜 🎵.mp3']
      parts = start()
      for (const [index, name] of names.entries()) {
        await parts.add({ position: index + 1, name, audio: new Blob([contentOf(index, 9)]) })
      }
      expect(saved).toEqual([])
      expect(parts.waiting).toBe(3)
      await parts.save()

      expect(savedNames()).toEqual(['Verão.zip'])
      expect(saved[0].zip.type).toBe('application/zip')
      const files = await readZip(saved[0].zip)
      expect(files.map(({ name, content }) => [name, content.toString()])).toEqual(
        names.map((name, index) => [name, contentOf(index, 9)]),
      )
      expect(parts).toMatchObject({ waiting: 0, savedParts: 0, canSaveAgain: true })
    })

    it('should take exactly the limit', async () => {
      await add(1, 60)
      await add(2, 40)
      await parts.save()
      expect(savedNames()).toEqual(['Verão.zip'])
    })

    it('should follow the order of the project, not of arrival', async () => {
      await add(2)
      await add(1)
      await parts.save()
      expect(await filesOf(0)).toEqual([1, 2])
    })

    it('should save nothing when nothing arrived', async () => {
      await parts.save()
      expect(saved).toEqual([])
      expect(parts).toMatchObject({ waiting: 0, savedParts: 0, canSaveAgain: false })
    })

    it('should save the same file again', async () => {
      await add(1)
      await parts.save()
      await parts.save()
      expect(savedNames()).toEqual(['Verão.zip', 'Verão.zip'])
      expect(await filesOf(1)).toEqual([1])
    })

    it('should join a track of a new try with the ones already saved', async () => {
      await add(1)
      await parts.save()
      await add(2)
      expect(parts).toMatchObject({ waiting: 2, canSaveAgain: false })
      await parts.save()

      expect(savedNames()).toEqual(['Verão.zip', 'Verão.zip'])
      expect(await filesOf(1)).toEqual([1, 2])
    })
  })

  describe('a project that is split', () => {
    it('should save a full part by itself, before the track that would pass the limit', async () => {
      await add(1)
      await add(2)
      expect(saved).toEqual([])

      await add(3)
      expect(savedNames()).toEqual(['Verão (parte 1).zip'])
      expect(await filesOf(0)).toEqual([1, 2])
      expect(parts).toMatchObject({ waiting: 1, savedParts: 1, canSaveAgain: false })
    })

    it('should put every track in exactly one part', async () => {
      for (const position of [1, 2, 3, 4, 5, 6]) await add(position)
      await parts.save()

      expect(savedNames()).toEqual([
        'Verão (parte 1).zip',
        'Verão (parte 2).zip',
        'Verão (parte 3).zip',
      ])
      expect([await filesOf(0), await filesOf(1), await filesOf(2)]).toEqual([
        [1, 2],
        [3, 4],
        [5, 6],
      ])
      expect(parts.savedParts).toBe(3)
    })

    it('should give a track over the limit a part of its own', async () => {
      await add(1)
      await add(2, 500)
      await add(3)
      await parts.save()
      expect([await filesOf(0), await filesOf(1), await filesOf(2)]).toEqual([[1], [2], [3]])
    })

    it('should save only the last part again', async () => {
      for (const position of [1, 2, 3]) await add(position)
      await parts.save()
      await parts.save()
      expect(savedNames().slice(1)).toEqual(['Verão (parte 2).zip', 'Verão (parte 2).zip'])
      expect(parts.savedParts).toBe(2)
    })

    it('should put the tracks of a new try in the next part', async () => {
      for (const position of [1, 2, 4]) await add(position, 45)
      await parts.save()
      await add(3, 1)
      await parts.save()

      expect(savedNames().at(-1)).toBe('Verão (parte 3).zip')
      expect(await filesOf(2)).toEqual([3])
    })

    it('should not save again what the visitor saved before the split', async () => {
      await add(1)
      await add(2)
      await parts.save()
      await add(3)
      await parts.save()

      expect(savedNames()).toEqual(['Verão.zip', 'Verão (parte 2).zip'])
      expect(await filesOf(1)).toEqual([3])
    })
  })

  it('should keep a track that arrives while a file is saved for the next one', async () => {
    await add(1)
    const saving = parts.save()
    await add(2)
    await saving

    expect(await filesOf(0)).toEqual([1])
    expect(parts).toMatchObject({ waiting: 2, canSaveAgain: false })
  })

  it('should save nothing more once dropped, not even what was on its way', async () => {
    await add(1)
    const saving = parts.save()
    parts.drop()
    await saving
    await add(2)
    await parts.save()

    expect(saved).toEqual([])
    expect(parts).toMatchObject({ waiting: 0, canSaveAgain: false })
  })
})
