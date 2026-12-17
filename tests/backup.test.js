// Memastikan tombol "Backup data" mencakup semua tabel.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { BACKUP_TABLES, columnsOf, toCell } from '../src/lib/backupTables.js'

const root = fileURLToPath(new URL('..', import.meta.url))
const listed = new Set(BACKUP_TABLES.map((t) => t.name))

function filesIn(dir, ext) {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f)
    return statSync(p).isDirectory() ? filesIn(p, ext) : p.endsWith(ext) ? [p] : []
  })
}

test('semua tabel yang dipakai aplikasi ada di daftar backup', () => {
  const used = new Set()
  for (const f of [...filesIn(join(root, 'src'), '.js'), ...filesIn(join(root, 'src'), '.jsx')]) {
    for (const m of readFileSync(f, 'utf8').matchAll(/\.from\(['"`]([a-z_]+)['"`]\)/g)) used.add(m[1])
  }
  assert.ok(used.size > 5)
  assert.deepEqual([...used].filter((t) => !listed.has(t)), [])
})

test('semua tabel di supabase/*.sql ada di daftar backup', () => {
  const created = new Set()
  for (const f of filesIn(join(root, 'supabase'), '.sql')) {
    for (const m of readFileSync(f, 'utf8').matchAll(/create table (?:if not exists )?(?:public\.)?([a-z_]+)/gi)) created.add(m[1])
  }
  assert.ok(created.size > 5)
  assert.deepEqual([...created].filter((t) => !listed.has(t)), [])
})

test('nama tabel unik dan muat jadi nama sheet Excel', () => {
  assert.equal(listed.size, BACKUP_TABLES.length)
  for (const t of BACKUP_TABLES) assert.ok(t.name.length <= 31, t.name)
})

test('objek dan array disimpan sebagai teks JSON', () => {
  assert.equal(toCell({ a: 1 }), '{"a":1}')
  assert.equal(toCell([1, 2]), '[1,2]')
  assert.equal(toCell(null), null)
  assert.equal(toCell(12.5), 12.5)
  assert.deepEqual(columnsOf([{ a: 1 }, { b: 2, a: 3 }]), ['a', 'b'])
})
