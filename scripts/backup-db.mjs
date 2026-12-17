// Backup semua data Supabase dapurasri ke folder backups/<tanggal-jam>/.
// Jalankan: npm run backup   (panduan lengkap: BACKUP.md)
//
// Yang disimpan:
//   - setiap tabel & view di schema public  → <nama>.json (semua baris)
//   - akun login (Authentication → Users)   → auth-users.json
//   - ringkasan jumlah baris                → manifest.json
//   - kalau SUPABASE_DB_URL diisi dan pg_dump terpasang:
//     dump SQL lengkap (struktur + data) schema public → public-schema-dan-data.sql
//
// Daftar tabel dibaca langsung dari Supabase, jadi tabel baru ikut terbackup tanpa ubah skrip ini.
// Butuh service role / secret key (BUKAN anon key). Simpan di .env.local, jangan pernah di-commit.
import { mkdirSync, writeFileSync, readFileSync, existsSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const PAGE_SIZE = 1000
const ROOT = fileURLToPath(new URL('..', import.meta.url))

function loadEnvFiles() {
  for (const name of ['.env.local', '.env']) {
    const file = join(ROOT, name)
    if (!existsSync(file)) continue
    for (const line of readFileSync(file, 'utf8').split(/\r?\n/)) {
      const m = line.match(/^\s*(?:export\s+)?([A-Z0-9_]+)\s*=\s*(.*)\s*$/)
      if (!m || process.env[m[1]] !== undefined) continue
      process.env[m[1]] = m[2].replace(/^(['"])(.*)\1$/, '$2')
    }
  }
}

function fail(msg) {
  console.error(`\n✗ ${msg}\n  Lihat BACKUP.md untuk langkah pengaturannya.\n`)
  process.exit(1)
}

loadEnvFiles()
const baseUrl = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').replace(/\/+$/, '')
const key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY
const dbUrl = process.env.SUPABASE_DB_URL
const outRoot = process.env.BACKUP_DIR || join(ROOT, 'backups')

if (!baseUrl) fail('VITE_SUPABASE_URL belum diisi di .env.local.')
if (!key) fail('SUPABASE_SERVICE_ROLE_KEY belum diisi di .env.local.')
if (key === process.env.VITE_SUPABASE_ANON_KEY) fail('SUPABASE_SERVICE_ROLE_KEY berisi anon key. Pakai service_role / secret key.')

// Kunci lama (JWT, diawali "eyJ") dikirim juga sebagai Bearer; kunci baru (sb_secret_...) cukup di header apikey.
const headers = { apikey: key, ...(key.startsWith('eyJ') ? { Authorization: `Bearer ${key}` } : {}) }

async function getJson(path, extraHeaders = {}) {
  const res = await fetch(`${baseUrl}${path}`, { headers: { ...headers, ...extraHeaders } })
  if (!res.ok) {
    const body = await res.text().catch(() => '')
    throw new Error(`${res.status} ${res.statusText} pada ${path}: ${body.slice(0, 300)}`)
  }
  return { data: await res.json(), res }
}

async function listTables() {
  const { data: spec } = await getJson('/rest/v1/', { Accept: 'application/openapi+json' })
  const defs = spec.definitions || {}
  return Object.keys(spec.paths || {})
    .filter((p) => p !== '/' && !p.startsWith('/rpc/'))
    .map((p) => p.slice(1))
    .sort()
    .map((name) => {
      const props = defs[name]?.properties || {}
      const pk = Object.keys(props).filter((c) => /<pk\/>/.test(props[c].description || ''))
      return { name, pk }
    })
}

async function dumpTable({ name, pk }) {
  // Urutkan berdasarkan primary key supaya halaman tidak saling tumpang tindih.
  const order = pk.length ? `&order=${pk.map(encodeURIComponent).join(',')}` : ''
  const rows = []
  let expected = null
  // Maju sebanyak baris yang benar-benar diterima: Supabase bisa membatasi tiap halaman di bawah PAGE_SIZE.
  for (let offset = 0; ; offset = rows.length) {
    const { data, res } = await getJson(
      `/rest/v1/${encodeURIComponent(name)}?select=*${order}&limit=${PAGE_SIZE}&offset=${offset}`,
      offset === 0 ? { Prefer: 'count=exact' } : {},
    )
    if (offset === 0) {
      const total = res.headers.get('content-range')?.split('/')[1]
      if (total && total !== '*') expected = Number(total)
    }
    rows.push(...data)
    if (!data.length || (expected === null ? data.length < PAGE_SIZE : rows.length >= expected)) break
  }
  if (expected !== null && expected !== rows.length) {
    throw new Error(`jumlah baris ${name} tidak cocok (dapat ${rows.length}, seharusnya ${expected}). Coba ulangi saat aplikasi sedang tidak dipakai.`)
  }
  return rows
}

async function dumpAuthUsers() {
  const users = []
  for (let page = 1; ; page++) {
    const { data } = await getJson(`/auth/v1/admin/users?page=${page}&per_page=${PAGE_SIZE}`)
    const batch = data.users || []
    users.push(...batch)
    if (batch.length < PAGE_SIZE) break
  }
  return users
}

function runPgDump(dir) {
  if (!dbUrl) return { status: 'dilewati', reason: 'SUPABASE_DB_URL tidak diisi' }
  const probe = spawnSync('pg_dump', ['--version'], { encoding: 'utf8' })
  if (probe.error) return { status: 'dilewati', reason: 'pg_dump belum terpasang' }
  const file = 'public-schema-dan-data.sql'
  const r = spawnSync(
    'pg_dump',
    ['--dbname', dbUrl, '--schema=public', '--no-owner', '--no-privileges', '--file', join(dir, file)],
    { encoding: 'utf8' },
  )
  if (r.status !== 0) return { status: 'gagal', reason: (r.stderr || '').trim().split('\n').pop(), version: probe.stdout.trim() }
  return { status: 'ok', file, version: probe.stdout.trim() }
}

function stamp() {
  // Waktu WIB (UTC+7) agar nama folder sesuai jam dapur.
  const d = new Date(Date.now() + 7 * 3600 * 1000).toISOString()
  return `${d.slice(0, 10)}_${d.slice(11, 13)}${d.slice(14, 16)}${d.slice(17, 19)}`
}

const manifest = { dibuat: new Date().toISOString(), supabase: baseUrl, tabel: {}, auth_users: null, pg_dump: null }
let errors = 0

let tables = []
try {
  tables = await listTables()
} catch (e) {
  fail(`Tidak bisa membaca daftar tabel: ${e.message}`)
}
if (!tables.length) fail('Tidak ada tabel yang terbaca. Pastikan kuncinya service_role / secret key.')

const dir = join(outRoot, stamp())
mkdirSync(dir, { recursive: true })
console.log(`Backup ke ${dir}\n`)

for (const t of tables) {
  try {
    const rows = await dumpTable(t)
    writeFileSync(join(dir, `${t.name}.json`), JSON.stringify(rows, null, 2))
    manifest.tabel[t.name] = rows.length
    console.log(`  ✓ ${t.name.padEnd(32)} ${String(rows.length).padStart(7)} baris`)
  } catch (e) {
    errors++
    manifest.tabel[t.name] = `GAGAL: ${e.message}`
    console.log(`  ✗ ${t.name.padEnd(32)} ${e.message}`)
  }
}

try {
  const users = await dumpAuthUsers()
  writeFileSync(join(dir, 'auth-users.json'), JSON.stringify(users, null, 2))
  manifest.auth_users = users.length
  console.log(`  ✓ ${'auth-users (akun login)'.padEnd(32)} ${String(users.length).padStart(7)} akun`)
} catch (e) {
  errors++
  manifest.auth_users = `GAGAL: ${e.message}`
  console.log(`  ✗ auth-users: ${e.message}`)
}

manifest.pg_dump = runPgDump(dir)
const pg = manifest.pg_dump
console.log(`  ${pg.status === 'ok' ? '✓' : pg.status === 'gagal' ? '✗' : '–'} dump SQL lengkap: ${pg.status === 'ok' ? pg.file : `${pg.status} (${pg.reason})`}`)
if (pg.status === 'gagal') errors++

writeFileSync(join(dir, 'manifest.json'), JSON.stringify(manifest, null, 2))

if (errors) {
  console.error(`\n✗ Backup selesai dengan ${errors} kesalahan. Cek daftar di atas.\n`)
  process.exit(1)
}
console.log(`\n✓ Backup selesai: ${tables.length} tabel. Simpan folder ini di tempat aman (Google Drive / flashdisk).\n`)
