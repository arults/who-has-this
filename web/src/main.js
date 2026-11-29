import { holderQuery, itemsQuery, trailQuery, peopleQuery, passQuery } from './queries.js'

const worker = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' })
const pending = new Map()
let nextId = 0

worker.onmessage = (event) => {
  const { id, envelope, error } = event.data
  const job = pending.get(id)
  if (!job) return
  pending.delete(id)
  if (error) job.reject(new Error(error))
  else job.resolve(envelope)
}

function run(statement, params) {
  const id = ++nextId
  return new Promise((resolve, reject) => {
    pending.set(id, { resolve, reject })
    worker.postMessage({ id, statement, params: params || null })
  })
}

const itemsEl = document.getElementById('items')
const itemEl = document.getElementById('item')
const glance = document.getElementById('glance')
const itemNameEl = document.getElementById('itemName')
const heroEl = document.getElementById('hero')
const pathEl = document.getElementById('path')
const hintEl = document.getElementById('hint')
const fromEl = document.getElementById('from')
const toEl = document.getElementById('to')
const formEl = document.getElementById('handoff-form')
const resetEl = document.getElementById('reset')

function option(value, label) {
  const el = document.createElement('option')
  el.value = value
  el.textContent = label
  return el
}

function renderGlance({ state, item, holder, names, hint }) {
  glance.dataset.state = state
  itemNameEl.textContent = item || ''
  heroEl.textContent = holder || '—'
  pathEl.replaceChildren()
  if (names && names.length) {
    names.forEach((name, i) => {
      if (i) {
        const arrow = document.createElement('span')
        arrow.className = 'arrow'
        arrow.textContent = '→'
        pathEl.append(arrow)
      }
      const step = document.createElement('span')
      step.className = 'step'
      step.textContent = name
      pathEl.append(step)
    })
  }
  hintEl.textContent = hint || ''
}

async function seedCommittedRecord() {
  const source = await fetch('/seed.cypher').then((r) => {
    if (!r.ok) throw new Error('Could not load the starting record.')
    return r.text()
  })
  const statement = source.replace(/\/\/.*$/gm, '').trim().replace(/;+\s*$/, '')
  await run('MATCH (n) DETACH DELETE n')
  await run(statement)
}

async function showItem(id) {
  if (!id) {
    renderGlance({ state: 'idle', holder: '—', hint: '' })
    return
  }
  const holder = await run(holderQuery, { id })
  const trail = await run(trailQuery, { id })
  if (!holder.rows.length) {
    renderGlance({ state: 'empty', holder: '—', hint: 'not in the record' })
    return
  }
  const names = [trail.rows[0].first, ...(trail.rows[0].later || [])].filter(Boolean)
  renderGlance({
    state: 'ready',
    item: holder.rows[0].item,
    holder: holder.rows[0].holder,
    names,
    hint: '',
  })
  if ([...fromEl.options].some((o) => o.value === holder.rows[0].holderKey)) {
    fromEl.value = holder.rows[0].holderKey
  }
}

function refreshChips(items, selected) {
  itemsEl.replaceChildren()
  itemEl.value = selected || ''
  for (const row of items) {
    const btn = document.createElement('button')
    btn.type = 'button'
    btn.className = 'chip'
    btn.classList.toggle('is-selected', row.id === selected)
    btn.textContent = row.item
    btn.dataset.id = row.id
    btn.addEventListener('click', () => {
      void selectItem(row.id)
    })
    itemsEl.append(btn)
  }
}

async function selectItem(id) {
  itemEl.value = id
  for (const btn of itemsEl.querySelectorAll('.chip')) {
    btn.classList.toggle('is-selected', btn.dataset.id === id)
  }
  await showItem(id)
}

async function refresh({ keepHint } = {}) {
  const selected = itemEl.value
  const [items, people] = await Promise.all([run(itemsQuery), run(peopleQuery)])
  const next = items.rows.some((row) => row.id === selected)
    ? selected
    : (items.rows[0] && items.rows[0].id) || ''
  refreshChips(items.rows, next)
  const keepFrom = fromEl.value
  const keepTo = toEl.value
  fromEl.replaceChildren()
  toEl.replaceChildren()
  for (const row of people.rows) {
    fromEl.append(option(row.key, row.name))
    toEl.append(option(row.key, row.name))
  }
  if ([...fromEl.options].some((o) => o.value === keepFrom)) fromEl.value = keepFrom
  if ([...toEl.options].some((o) => o.value === keepTo)) toEl.value = keepTo
  else if (toEl.options[1]) toEl.selectedIndex = 1
  await showItem(next)
  if (keepHint) hintEl.textContent = keepHint.text
  if (keepHint) glance.dataset.state = keepHint.state
}

formEl.addEventListener('submit', async (event) => {
  event.preventDefault()
  const itemId = itemEl.value
  const fromKey = fromEl.value
  const toKey = toEl.value
  if (!itemId) {
    renderGlance({ state: 'empty', holder: '—', hint: 'choose an item' })
    return
  }
  if (fromKey === toKey) {
    await showItem(itemId)
    glance.dataset.state = 'refused'
    hintEl.textContent = 'a person cannot pass it to themselves'
    return
  }
  const pass = passQuery({
    fromKey,
    toKey,
    itemId,
    at: new Date().toISOString(),
  })
  try {
    const wrote = await run(pass.statement, pass.params)
    if (!wrote.rows.length) {
      const holder = await run(holderQuery, { id: itemId })
      const who = holder.rows[0] ? holder.rows[0].holder : 'someone else'
      await refresh({ keepHint: { state: 'refused', text: `only ${who} can pass this` } })
    } else {
      await refresh({
        keepHint: { state: 'ok', text: `${wrote.rows[0].from} passed it to ${wrote.rows[0].to}` },
      })
    }
  } catch (error) {
    glance.dataset.state = 'refused'
    hintEl.textContent = 'the record could not be updated'
    console.error(error)
  }
})

resetEl.addEventListener('click', async () => {
  try {
    await seedCommittedRecord()
    await refresh()
  } catch (error) {
    renderGlance({ state: 'empty', holder: '—', hint: 'the starting record could not be loaded' })
    console.error(error)
  }
})

async function start() {
  renderGlance({ state: 'loading', holder: '—', hint: '' })
  try {
    await seedCommittedRecord()
    await refresh()
  } catch (error) {
    renderGlance({ state: 'empty', holder: '—', hint: 'the record could not be opened' })
    console.error(error)
  }
}

void start()
