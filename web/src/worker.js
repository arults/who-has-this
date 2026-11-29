// Official Relate WASM engine in a dedicated module worker.
// See https://relatedb.ai/docs/get-started/browser/
const engine = (file) => new URL(`/relate/${file}`, self.location.origin).href

const ready = (async () => {
  const relate = await import(/* @vite-ignore */ engine('relate.js'))
  await relate.default()
  return new relate.RelateDb()
})()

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
