;(() => {
  const VERSION = 3
  const PROGRESS_EVERY = 10
  const NAMED_MISSING = 10
  console.log(`Script da lista, versão ${VERSION}.`)

  performance.setResourceTimingBufferSize(10000)

  const state = {
    abort: false,
    linkCache: new Map(),
  }

  window.__stopCollection = () => {
    state.abort = true
    console.warn('Parando. A lista sai com os links que já chegaram.')
  }

  const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

  const normalizeKey = (u) => {
    try {
      const url = new URL(u, location.href)
      const file = decodeURIComponent(url.pathname).split('/').pop()
      return file ? file.toLowerCase() : null
    } catch {
      return null
    }
  }

  const recordEntry = (entry) => {
    try {
      const url = new URL(entry.name)
      const isAudioHost = url.host.includes('untitled.stream')
      const looksLikeAudio = /\.(mp3|m4a|aac|wav|ogg)(\?|$)/i.test(url.pathname + url.search)
      if (isAudioHost && looksLikeAudio) {
        const key = normalizeKey(entry.name)
        if (key && !state.linkCache.has(key)) {
          state.linkCache.set(key, entry.name)
        }
      }
    } catch {}
  }

  if (!window.__untitledPerfObserver) {
    try {
      const obs = new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) recordEntry(entry)
      })
      obs.observe({ type: 'resource', buffered: true })
      window.__untitledPerfObserver = obs
    } catch {}
  }

  const syncFromPerformance = () => {
    for (const r of performance.getEntriesByType('resource')) recordEntry(r)
  }

  const getProjectData = () => {
    const loaderData = window.__remixContext?.state?.loaderData || {}
    const routeKey =
      Object.keys(loaderData).find(
        (k) => k.includes('library.project') && loaderData[k]?.project,
      ) || 'routes/library.project.$projectSlug'
    return loaderData[routeKey]?.project ?? null
  }

  // After moving to another project without a reload, the site keeps the data of
  // the first one, whose tracks would go under the new project's id.
  const isOtherProject = () => {
    const slug = getProjectData()?.project?.slug
    return Boolean(slug) && slug !== location.pathname.split('/').pop()
  }

  const buildTracksReport = () => {
    syncFromPerformance()
    const projectData = getProjectData()
    if (!projectData?.tracks) {
      return { projectTitle: null, tracks: [], ready: [], missing: [] }
    }

    const { project, tracks } = projectData
    const formatted = tracks.map((t, i) => {
      const audio = t.audio_fallback_url ? normalizeKey(t.audio_fallback_url) : null
      // Any other value would make the app refuse the whole list.
      const key = audio?.endsWith('.mp3') ? audio : null
      const url = (key && state.linkCache.get(key)) || null
      return {
        position: i + 1,
        id: t.id,
        title: t.title ?? '',
        file: key,
        url,
      }
    })

    return {
      projectTitle: project?.title ?? null,
      tracks: formatted,
      ready: formatted.filter((t) => t.url),
      missing: formatted.filter((t) => !t.url),
    }
  }

  const describeMissing = (missing) => {
    if (!missing.length) return ''
    const names = missing
      .slice(0, NAMED_MISSING)
      .map(({ position, title }) => `${position} - ${title.trim() || `Faixa ${position}`}`)
    const others = missing.length - names.length
    return `. Sem link: ${names.join(', ')}${others ? ` e mais ${others}` : ''}`
  }

  const printJson = () => {
    if (isOtherProject()) {
      console.warn(
        'Recarregue a página (F5), clique na capa do projeto e cole o script de novo. Você mudou de projeto sem recarregar, e a página ainda tem os dados do anterior.',
      )
      return { ready: 0, total: 0 }
    }

    const { projectTitle, tracks, ready, missing } = buildTracksReport()
    if (!tracks.length) {
      console.warn(
        'Recarregue a página (F5), clique na capa do projeto e cole o script de novo. A página ainda não tem os dados deste projeto. Se o aviso continuar depois disso, o site pode ter mudado.',
      )
      return { ready: 0, total: 0 }
    }

    const payload = {
      project: projectTitle,
      id: location.pathname.split('/').pop(),
      collectedAt: new Date().toISOString(),
      scriptVersion: VERSION,
      tracks,
    }

    console.log(`Com link: ${ready.length} de ${tracks.length}${describeMissing(missing)}`)
    console.log('Copie a linha inteira abaixo e cole na página do app:')
    // In one line, so that the user copies it whole, and last, so that it is easy to find.
    console.log(JSON.stringify(payload))
    return { ready: ready.length, total: tracks.length, missing: missing.length }
  }

  // The browser records an audio only once it has loaded. A new link may be the
  // next track's, loaded in advance, so it counts only when the key is unknown.
  const waitForTrackKey = (key, prevCacheSize, timeoutMs = 20000) =>
    new Promise((resolve) => {
      const start = performance.now()
      const check = () => {
        syncFromPerformance()
        const foundSpecific = key && state.linkCache.has(key)
        const foundAnyNew = !key && state.linkCache.size > prevCacheSize
        if (foundSpecific || foundAnyNew || state.abort || performance.now() - start >= timeoutMs) {
          resolve(Boolean(foundSpecific || foundAnyNew))
          return
        }
        setTimeout(check, 200)
      }
      check()
    })

  const clickTracks = async ({
    minDelayMs = 900,
    timeoutPerTrackMs = 20000,
    retriesForMissing = 1,
    onlyMissing = true,
  } = {}) => {
    const tracksMeta = getProjectData()?.tracks || []
    // The site fills the data only when the page loads, so who moved to the
    // project has none. Without it, no audio can be matched to its track.
    if (isOtherProject() || !tracksMeta.length) return printJson()

    let buttons = []

    const hasButtons = document.querySelectorAll(
      'button[data-testid="project-detail-track-button"]',
    ).length
    if (!hasButtons) {
      console.warn(
        'Clique na capa do projeto (“click anywhere to open”), espere as faixas aparecerem e cole o script de novo.',
      )
      return { ready: 0, total: 0 }
    }

    for (let attempt = 0; attempt <= retriesForMissing; attempt++) {
      if (state.abort || isOtherProject()) break

      buttons = Array.from(
        document.querySelectorAll('button[data-testid="project-detail-track-button"]'),
      )

      const queue = buttons
        .map((btn) => {
          const trackId = btn.getAttribute('data-project-track-id')
          const meta = tracksMeta.find((t) => t.id === trackId)
          const key = meta?.audio_fallback_url ? normalizeKey(meta.audio_fallback_url) : null
          const hasLink = Boolean(key && state.linkCache.has(key))
          return { btn, key, hasLink }
        })
        .filter((item) => !(onlyMissing && item.hasLink))

      if (!queue.length) break

      const count = `${queue.length} ${queue.length === 1 ? 'faixa' : 'faixas'}`
      console.log(
        attempt
          ? `Tentando de novo: ${count}.`
          : `Clicando em ${count}. Para parar, digite __stopCollection() e aperte Enter.`,
      )

      for (let i = 0; i < queue.length; i++) {
        if (state.abort || isOtherProject()) break
        const { btn, key } = queue[i]
        const prevSize = state.linkCache.size

        btn.scrollIntoView({ behavior: 'instant', block: 'center' })
        btn.click()

        await waitForTrackKey(key, prevSize, timeoutPerTrackMs)
        await sleep(minDelayMs)

        const clicked = i + 1
        if (clicked % PROGRESS_EVERY === 0 || clicked === queue.length) {
          console.log(`${clicked} de ${queue.length}`)
        }
      }
    }

    // Safety check for the last track before printing
    if (!buttons.length) {
      buttons = Array.from(
        document.querySelectorAll('button[data-testid="project-detail-track-button"]'),
      )
    }
    const lastBtn = buttons[buttons.length - 1]
    if (lastBtn && !state.abort && !isOtherProject()) {
      const trackId = lastBtn.getAttribute('data-project-track-id')
      const meta = tracksMeta.find((t) => t.id === trackId)
      const key = meta?.audio_fallback_url ? normalizeKey(meta.audio_fallback_url) : null

      if (key && !state.linkCache.has(key)) {
        const prevSize = state.linkCache.size
        lastBtn.scrollIntoView({ behavior: 'instant', block: 'center' })
        lastBtn.click()
        await waitForTrackKey(key, prevSize)
      }
    }

    return printJson()
  }

  window.__untitledCollector = {
    printJson,
    clickTracks,
    stop: window.__stopCollection,
    cache: state.linkCache,
  }
  clickTracks({ onlyMissing: true })
})()
