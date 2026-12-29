// Untitled Downloader. It only reads what this page already loaded, and copies
// the list when you type listar(). It never plays a track nor makes a request.
;(() => {
  const NO_PROJECT =
    'Não encontrei um projeto nesta página. Abra o projeto no untitled.stream, recarregue e tente de novo.'
  const AUDIO_LINK =
    /^https:\/\/sb\.untitled\.stream\/storage\/v1\/object\/sign\/private-transcoded-audio\/[^/?#]+\/([^/?#]+)\?/

  const fileOf = (address) => {
    try {
      const file = decodeURIComponent(address.split(/[?#]/)[0].split('/').pop())
      return /^[^/\\]+\.mp3$/i.test(file) ? file : null
    } catch {
      return null
    }
  }

  const readProject = () => {
    try {
      const { project, tracks } =
        window.__remixContext.state.loaderData['routes/library.project.$projectSlug'].project
      const id = location.pathname.match(/^\/library\/project\/([\w-]+)\/?$/)[1]
      // The data stays that of the first page after moving to another project.
      if (project.slug !== id) return null
      const ids = new Set(tracks.map((track) => track.id))
      if (ids.size !== tracks.length) return null
      if (![...ids].every((trackId) => trackId && typeof trackId === 'string')) return null
      return { id, name: typeof project.title === 'string' ? project.title : null, tracks }
    } catch {
      return null
    }
  }

  const readLinks = () => {
    const links = new Map()
    for (const { name } of performance.getEntriesByType('resource')) {
      const file = AUDIO_LINK.test(name) && fileOf(name)
      // In the order they were loaded, so the newest link wins.
      if (file) links.set(file.toLowerCase(), name)
    }
    return links
  }

  const listar = () => {
    const project = readProject()
    if (!project) return console.log(NO_PROJECT)

    const links = readLinks()
    const files = new Set()
    const toPlay = []
    const unidentified = []
    const tracks = project.tracks.map((track, index) => {
      const position = index + 1
      const title = typeof track.title === 'string' ? track.title : ''
      const file = fileOf(track.audio_fallback_url)
      const key = file?.toLowerCase()
      const url = links.get(key) ?? null
      const shownTitle = title.trim() || `Faixa ${position}`
      if (!file || files.has(key)) unidentified.push(shownTitle)
      else if (!url) toPlay.push(shownTitle)
      files.add(key)
      return { position, id: track.id, title, file, url }
    })

    const list = { project: project.name, id: project.id, collectedAt: new Date(), tracks }
    try {
      copy(JSON.stringify(list, null, 2))
    } catch {
      return console.log(
        'Não consegui copiar a lista. Clique no console e digite listar() de novo.',
      )
    }

    // The site wraps console.log: only counts and titles, never a link.
    const total = tracks.length
    const linked = tracks.filter(({ url }) => url).length
    const noun = total === 1 ? 'faixa' : 'faixas'
    console.log(`Lista copiada: ${linked} de ${total} ${noun} com link.`)
    if (toPlay.length) console.log(`Faltam tocar:\n${toPlay.join('\n')}`)
    if (unidentified.length) console.log(`Sem áudio identificado:\n${unidentified.join('\n')}`)
  }

  if (!readProject()) return console.log(NO_PROJECT)
  // The browser keeps 250 loads by default, and a long page fills that.
  performance.setResourceTimingBufferSize(10000)
  window.listar = listar
  console.log('Pronto. Toque as faixas e depois digite listar().')
})()
