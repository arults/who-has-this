import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, cpSync, readFileSync, mkdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { holderQuery, passQuery } from '../lib/queries.js'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const relate = process.env.RELATE || `${process.env.HOME}/.local/bin/relate`

function run(database, statement, params = {}, { readOnly = false } = {}) {
  const args = ['query', '--database', database, '--mode', 'envelope']
  if (readOnly) args.push('--read-only')
  for (const [key, value] of Object.entries(params)) {
    args.push('--param', `${key}=${JSON.stringify(value)}`)
  }
  const result = spawnSync(relate, args, {
    input: statement.trim() + ';\n',
    encoding: 'utf8',
  })
  if (result.status !== 0 && !result.stdout) {
    throw new Error(result.stderr || `relate exit ${result.status}`)
  }
  const line = result.stdout.trim().split('\n').filter(Boolean).at(-1)
  const envelope = line ? JSON.parse(line) : { rows: [] }
  return { envelope, stderr: result.stderr, status: result.status, stdout: result.stdout }
}

function freshStore() {
  const dir = mkdtempSync(join(tmpdir(), 'whohasthis-'))
  const dest = join(dir, 'kit.rl')
  const seed = run(dest, readFileSync(join(root, 'cypher/seed.cypher'), 'utf8'))
  return { dir, dest, seed }
}

test('the committed seed store is a real Relate file and can be reopened', () => {
  const committed = join(root, 'store/kit.rl')
  const { envelope } = run(committed, holderQuery, { id: 'front-door-key' }, { readOnly: true })
  assert.equal(envelope.rows.length, 1)
  assert.equal(envelope.rows[0].item, 'Front door key')
  assert.equal(envelope.rows[0].holder, 'Sam')
})

test('a new item with no handoff is still with the person who first held it', () => {
  const { dest, dir } = freshStore()
  try {
    const { envelope } = run(dest, holderQuery, { id: 'tool-bag' }, { readOnly: true })
    assert.equal(envelope.rows[0].holder, 'Mei')
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('after a recorded handoff, who has it is the end of the path', () => {
  const { dest, dir } = freshStore()
  try {
    const before = run(dest, holderQuery, { id: 'tool-bag' }, { readOnly: true })
    assert.equal(before.envelope.rows[0].holder, 'Mei')
    const pass = passQuery({
      fromKey: 'mei',
      toKey: 'noor',
      itemId: 'tool-bag',
      at: '2026-11-29T23:00:00+08:00',
    })
    const wrote = run(dest, pass.statement, pass.params)
    assert.equal(wrote.envelope.rows.length, 1)
    assert.equal(wrote.envelope.rows[0].to, 'Noor')
    const after = run(dest, holderQuery, { id: 'tool-bag' }, { readOnly: true })
    assert.equal(after.envelope.rows[0].holder, 'Noor')
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('a handoff from someone who does not have it is refused and writes nothing', () => {
  const { dest, dir } = freshStore()
  try {
    const pass = passQuery({
      fromKey: 'mei',
      toKey: 'noor',
      itemId: 'front-door-key',
      at: '2026-11-29T23:00:00+08:00',
    })
    const wrote = run(dest, pass.statement, pass.params)
    assert.equal(wrote.envelope.rows.length, 0)
    assert.match(wrote.stdout + wrote.stderr, /changed nothing|unchanged/i)
    const after = run(dest, holderQuery, { id: 'front-door-key' }, { readOnly: true })
    assert.equal(after.envelope.rows[0].holder, 'Sam')
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('a missing item is not guessed', () => {
  const committed = join(root, 'store/kit.rl')
  const { envelope } = run(committed, holderQuery, { id: 'van-keys' }, { readOnly: true })
  assert.equal(envelope.rows.length, 0)
})
