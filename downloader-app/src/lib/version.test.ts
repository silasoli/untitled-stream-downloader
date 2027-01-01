// @vitest-environment node
import { build, type Rollup } from 'vite'
import { expect, it } from 'vitest'

async function isOnlineIn(mode: string): Promise<unknown> {
  const [bundle] = (await build({
    mode,
    logLevel: 'silent',
    build: { write: false, lib: { entry: 'src/lib/version.ts', formats: ['es'] } },
  })) as Array<Rollup.RollupOutput>
  const { code } = bundle.output[0]
  const version = await import(
    /* @vite-ignore */ `data:text/javascript,${encodeURIComponent(code)}`
  )
  return version.IS_ONLINE
}

it('is the local app in the default build', async () => {
  expect(await isOnlineIn('production')).toBe(false)
})

it('is the online version in the online build', async () => {
  expect(await isOnlineIn('online')).toBe(true)
})
