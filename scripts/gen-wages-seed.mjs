// Membuat supabase/seed/upah-2026-q1.sql dari supabase/seed/upah-2026-q1.json.
// Jalankan: node scripts/gen-wages-seed.mjs
import { readFileSync, writeFileSync } from 'node:fs'

const src = new URL('../supabase/seed/upah-2026-q1.json', import.meta.url)
const out = new URL('../supabase/seed/upah-2026-q1.sql', import.meta.url)
const data = JSON.parse(readFileSync(src))

const q = (s) => `'${String(s).replace(/'/g, "''")}'`
const rows = data.jobs
  .map((j) => `    (${q(j.date)}::date, ${j.step}::smallint, ${j.kg}::numeric, array[${j.workers.map(q).join(', ')}])`)
  .join(',\n')

const sql = `-- Impor catatan kerja Jan–Mar 2026 (dibuat otomatis oleh scripts/gen-wages-seed.mjs, jangan diedit manual).
-- Jalankan sekali di Supabase SQL Editor setelah supabase/wages_migration.sql.
-- Pegawai dibuat dengan nama ${data.employees.join(', ')}; ganti namanya nanti di Master → Pegawai.
-- Hasil yang diharapkan (aturan kg × tarif ÷ jumlah pegawai):
${Object.entries(data.expected)
  .map(([m, e]) => `--   ${m}: ${data.employees.map((n) => `${n} Rp ${e[n].toLocaleString('id-ID')}`).join(', ')}, total Rp ${e.total.toLocaleString('id-ID')}`)
  .join('\n')}

do $$
declare
  r record;
  v_job uuid;
begin
  if exists (select 1 from public.work_jobs where work_date between '2026-01-01' and '2026-03-31') then
    raise notice 'Sudah ada catatan kerja Jan–Mar 2026, impor dilewati.';
    return;
  end if;

  insert into public.employees (name)
  select n from unnest(array[${data.employees.map(q).join(', ')}]) as n
  where not exists (select 1 from public.employees e where e.name = n);

  for r in
    select * from (values
${rows}
    ) as t(work_date, step, kg, workers)
  loop
    insert into public.work_jobs (work_date, step, kg, notes)
    values (r.work_date, r.step, r.kg, 'Impor handoff Jan–Mar 2026')
    returning id into v_job;

    insert into public.work_job_workers (job_id, employee_id)
    select v_job, e.id from public.employees e where e.name = any (r.workers);
  end loop;
end $$;
`
writeFileSync(out, sql)
console.log(`Ditulis ${data.jobs.length} pekerjaan ke ${out.pathname}`)
