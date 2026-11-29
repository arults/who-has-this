// Official Relate WASM engine in a dedicated module worker.
// See https://relatedb.ai/docs/get-started/browser/
// Local `npm run dev` / `npm run build` copies the official package into
// /relate. The public site falls back to the same official 1.4.0 files on
// the npm CDN if those local files are not served.
const localEngine = (file) => new URL(`/relate/${file}`, self.location.origin).href
const CDN = 'https://cdn.jsdelivr.net/npm/@relate/relate-wasm@1.4.0/relate.js'

async function openRelate() {
  const sources = [localEngine('relate.js'), CDN]
  let lastError
  for (const href of sources) {
    try {
      const relate = await import(/* @vite-ignore */ href)
      await relate.default()
      return new relate.RelateDb()
    } catch (error) {
      lastError = error
    }
  }
  throw lastError || new Error('Relate could not start')
}

const ready = openRelate()

self.onmessage = async (event) => {
  const { id, statement, params } = event.data
  try {
    const db = await ready
    const envelope = JSON.parse(db.execute(statement, params ? JSON.stringify(params) : null))
    self.postMessage({ id, envelope })
  } catch (error) {
    self.postMessage({ id, error: String(error && error.message ? error.message : error) })
  }
}
