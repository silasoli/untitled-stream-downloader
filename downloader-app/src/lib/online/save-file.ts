// A browser may start reading the file only after the click, and gives no sign of the end.
const KEPT_FOR_MS = 60_000

/** Hands a file to the browser, which saves it where it saves every download. */
export function saveFile(file: Blob, name: string): void {
  const address = URL.createObjectURL(file)
  const link = document.createElement('a')
  link.href = address
  link.download = name
  document.body.append(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(address), KEPT_FOR_MS)
}
