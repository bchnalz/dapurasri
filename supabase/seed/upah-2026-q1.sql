-- Impor catatan kerja Jan–Mar 2026 (dibuat otomatis oleh scripts/gen-wages-seed.mjs, jangan diedit manual).
-- Jalankan sekali di Supabase SQL Editor setelah supabase/wages_migration.sql.
-- Pegawai dibuat dengan nama A, B, F; ganti namanya nanti di Master → Pegawai.
-- Hasil yang diharapkan (aturan kg × tarif ÷ jumlah pegawai):
--   2026-01: A Rp 1.416.667, B Rp 1.829.167, F Rp 291.667, total Rp 3.537.500
--   2026-02: A Rp 2.429.458, B Rp 2.420.833, F Rp 1.471.958, total Rp 6.322.250
--   2026-03: A Rp 306.833, B Rp 393.833, F Rp 45.833, total Rp 746.500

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
  select n from unnest(array['A', 'B', 'F']) as n
  where not exists (select 1 from public.employees e where e.name = n);

  for r in
    select * from (values
    ('2026-01-03'::date, 3::smallint, 1.5::numeric, array['A', 'B']),
    ('2026-01-04'::date, 3::smallint, 0.5::numeric, array['A', 'B']),
    ('2026-01-06'::date, 1::smallint, 4::numeric, array['A']),
    ('2026-01-06'::date, 2::smallint, 4::numeric, array['B']),
    ('2026-01-06'::date, 3::smallint, 3::numeric, array['B', 'F']),
    ('2026-01-07'::date, 1::smallint, 3.5::numeric, array['A']),
    ('2026-01-07'::date, 2::smallint, 3.5::numeric, array['B']),
    ('2026-01-07'::date, 3::smallint, 1::numeric, array['A', 'B', 'F']),
    ('2026-01-08'::date, 3::smallint, 4::numeric, array['A', 'B', 'F']),
    ('2026-01-09'::date, 1::smallint, 4::numeric, array['A']),
    ('2026-01-09'::date, 2::smallint, 4::numeric, array['B']),
    ('2026-01-09'::date, 1::smallint, 4::numeric, array['A']),
    ('2026-01-09'::date, 2::smallint, 4::numeric, array['B']),
    ('2026-01-10'::date, 1::smallint, 4::numeric, array['A']),
    ('2026-01-10'::date, 2::smallint, 4::numeric, array['B']),
    ('2026-01-12'::date, 3::smallint, 3.5::numeric, array['A', 'B', 'F']),
    ('2026-01-13'::date, 1::smallint, 4::numeric, array['A']),
    ('2026-01-13'::date, 2::smallint, 4::numeric, array['B']),
    ('2026-01-13'::date, 3::smallint, 0.5::numeric, array['A', 'B', 'F']),
    ('2026-01-14'::date, 3::smallint, 1::numeric, array['A', 'B', 'F']),
    ('2026-01-15'::date, 1::smallint, 4::numeric, array['A']),
    ('2026-01-15'::date, 2::smallint, 4::numeric, array['B']),
    ('2026-01-16'::date, 3::smallint, 1::numeric, array['A', 'B', 'F']),
    ('2026-01-18'::date, 1::smallint, 4::numeric, array['A']),
    ('2026-01-18'::date, 2::smallint, 4::numeric, array['B']),
    ('2026-01-18'::date, 3::smallint, 0.5::numeric, array['A', 'B']),
    ('2026-01-19'::date, 1::smallint, 4::numeric, array['A']),
    ('2026-01-19'::date, 2::smallint, 4::numeric, array['B']),
    ('2026-01-19'::date, 3::smallint, 0.5::numeric, array['A', 'B']),
    ('2026-01-20'::date, 1::smallint, 4::numeric, array['A']),
    ('2026-01-20'::date, 2::smallint, 4::numeric, array['B']),
    ('2026-01-21'::date, 1::smallint, 4::numeric, array['A']),
    ('2026-01-21'::date, 2::smallint, 4::numeric, array['B']),
    ('2026-01-21'::date, 3::smallint, 4.5::numeric, array['A', 'B', 'F']),
    ('2026-01-22'::date, 3::smallint, 4.5::numeric, array['A', 'B', 'F']),
    ('2026-01-23'::date, 3::smallint, 2::numeric, array['A', 'B', 'F']),
    ('2026-01-24'::date, 1::smallint, 4::numeric, array['A']),
    ('2026-01-24'::date, 2::smallint, 4::numeric, array['B']),
    ('2026-01-24'::date, 1::smallint, 4::numeric, array['A']),
    ('2026-01-24'::date, 2::smallint, 4::numeric, array['B']),
    ('2026-01-26'::date, 1::smallint, 4::numeric, array['A']),
    ('2026-01-26'::date, 2::smallint, 4::numeric, array['B']),
    ('2026-01-26'::date, 1::smallint, 4::numeric, array['A']),
    ('2026-01-26'::date, 2::smallint, 4::numeric, array['B']),
    ('2026-01-26'::date, 3::smallint, 5::numeric, array['A', 'B', 'F']),
    ('2026-01-28'::date, 1::smallint, 4::numeric, array['A']),
    ('2026-01-28'::date, 2::smallint, 4::numeric, array['B']),
    ('2026-01-28'::date, 3::smallint, 3.5::numeric, array['A', 'B', 'F']),
    ('2026-01-29'::date, 1::smallint, 3.5::numeric, array['A']),
    ('2026-01-29'::date, 2::smallint, 3.5::numeric, array['B']),
    ('2026-01-30'::date, 1::smallint, 4::numeric, array['A']),
    ('2026-01-30'::date, 2::smallint, 4::numeric, array['B']),
    ('2026-01-30'::date, 1::smallint, 4::numeric, array['A']),
    ('2026-01-30'::date, 2::smallint, 4::numeric, array['B']),
    ('2026-02-01'::date, 1::smallint, 3.5::numeric, array['A']),
    ('2026-02-01'::date, 2::smallint, 3.5::numeric, array['A']),
    ('2026-02-01'::date, 1::smallint, 3.5::numeric, array['A']),
    ('2026-02-01'::date, 2::smallint, 3.5::numeric, array['B']),
    ('2026-02-02'::date, 3::smallint, 5::numeric, array['A', 'B', 'F']),
    ('2026-02-03'::date, 1::smallint, 3.5::numeric, array['A']),
    ('2026-02-03'::date, 2::smallint, 3.5::numeric, array['B']),
    ('2026-02-04'::date, 1::smallint, 3.5::numeric, array['A']),
    ('2026-02-04'::date, 2::smallint, 3.5::numeric, array['B']),
    ('2026-02-04'::date, 3::smallint, 5::numeric, array['A', 'B', 'F']),
    ('2026-02-05'::date, 1::smallint, 4::numeric, array['A']),
    ('2026-02-05'::date, 2::smallint, 4::numeric, array['B']),
    ('2026-02-05'::date, 3::smallint, 1.5::numeric, array['A', 'B', 'F']),
    ('2026-02-06'::date, 1::smallint, 4::numeric, array['A']),
    ('2026-02-06'::date, 2::smallint, 4::numeric, array['B']),
    ('2026-02-07'::date, 3::smallint, 5::numeric, array['A', 'B', 'F']),
    ('2026-02-11'::date, 1::smallint, 4::numeric, array['A']),
    ('2026-02-11'::date, 2::smallint, 4::numeric, array['B']),
    ('2026-02-12'::date, 1::smallint, 4::numeric, array['A']),
    ('2026-02-12'::date, 2::smallint, 4::numeric, array['B']),
    ('2026-02-13'::date, 1::smallint, 4::numeric, array['A']),
    ('2026-02-13'::date, 2::smallint, 4::numeric, array['B']),
    ('2026-02-13'::date, 1::smallint, 1::numeric, array['A']),
    ('2026-02-13'::date, 2::smallint, 1::numeric, array['A']),
    ('2026-02-13'::date, 1::smallint, 1::numeric, array['F']),
    ('2026-02-13'::date, 2::smallint, 1::numeric, array['F']),
    ('2026-02-15'::date, 1::smallint, 3.5::numeric, array['A']),
    ('2026-02-15'::date, 2::smallint, 3.5::numeric, array['B']),
    ('2026-02-15'::date, 1::smallint, 5::numeric, array['A']),
    ('2026-02-15'::date, 2::smallint, 5::numeric, array['B']),
    ('2026-02-16'::date, 3::smallint, 3.7::numeric, array['A', 'B', 'F']),
    ('2026-02-17'::date, 3::smallint, 1::numeric, array['A', 'B', 'F']),
    ('2026-02-17'::date, 1::smallint, 5::numeric, array['A']),
    ('2026-02-17'::date, 2::smallint, 5::numeric, array['B']),
    ('2026-02-19'::date, 1::smallint, 4::numeric, array['A']),
    ('2026-02-19'::date, 2::smallint, 4::numeric, array['F']),
    ('2026-02-20'::date, 3::smallint, 15::numeric, array['A', 'B', 'F']),
    ('2026-02-21'::date, 3::smallint, 5::numeric, array['A', 'B', 'F']),
    ('2026-02-21'::date, 3::smallint, 16.5::numeric, array['A', 'B', 'F']),
    ('2026-02-22'::date, 1::smallint, 5::numeric, array['A']),
    ('2026-02-22'::date, 2::smallint, 5::numeric, array['B']),
    ('2026-02-22'::date, 3::smallint, 10::numeric, array['A', 'B', 'F']),
    ('2026-02-23'::date, 3::smallint, 14.7::numeric, array['A', 'B', 'F']),
    ('2026-02-24'::date, 3::smallint, 15::numeric, array['A', 'B', 'F']),
    ('2026-02-25'::date, 3::smallint, 18.3::numeric, array['A', 'B', 'F']),
    ('2026-02-25'::date, 3::smallint, 15.5::numeric, array['A', 'B', 'F']),
    ('2026-02-26'::date, 1::smallint, 4::numeric, array['A']),
    ('2026-02-26'::date, 2::smallint, 4::numeric, array['B']),
    ('2026-02-27'::date, 1::smallint, 1.05::numeric, array['A']),
    ('2026-02-27'::date, 2::smallint, 1.05::numeric, array['A']),
    ('2026-02-27'::date, 1::smallint, 1.05::numeric, array['F']),
    ('2026-02-27'::date, 2::smallint, 1.05::numeric, array['F']),
    ('2026-02-27'::date, 3::smallint, 10::numeric, array['A', 'B', 'F']),
    ('2026-02-28'::date, 1::smallint, 4::numeric, array['A']),
    ('2026-02-28'::date, 2::smallint, 4::numeric, array['B']),
    ('2026-02-28'::date, 1::smallint, 1.125::numeric, array['A']),
    ('2026-02-28'::date, 2::smallint, 1.125::numeric, array['A']),
    ('2026-02-28'::date, 1::smallint, 1.125::numeric, array['F']),
    ('2026-02-28'::date, 2::smallint, 1.125::numeric, array['F']),
    ('2026-02-28'::date, 3::smallint, 12.5::numeric, array['A', 'B', 'F']),
    ('2026-03-01'::date, 1::smallint, 4.5::numeric, array['A']),
    ('2026-03-01'::date, 2::smallint, 4.5::numeric, array['B']),
    ('2026-03-02'::date, 1::smallint, 4.2::numeric, array['A']),
    ('2026-03-02'::date, 2::smallint, 4.2::numeric, array['B']),
    ('2026-03-05'::date, 1::smallint, 4.2::numeric, array['A']),
    ('2026-03-05'::date, 2::smallint, 4.2::numeric, array['B']),
    ('2026-03-06'::date, 3::smallint, 3.5::numeric, array['A', 'B', 'F']),
    ('2026-03-08'::date, 1::smallint, 4.5::numeric, array['A']),
    ('2026-03-08'::date, 2::smallint, 4.5::numeric, array['B']),
    ('2026-03-14'::date, 3::smallint, 2::numeric, array['A', 'B', 'F'])
    ) as t(work_date, step, kg, workers)
  loop
    insert into public.work_jobs (work_date, step, kg, notes)
    values (r.work_date, r.step, r.kg, 'Impor handoff Jan–Mar 2026')
    returning id into v_job;

    insert into public.work_job_workers (job_id, employee_id)
    select v_job, e.id from public.employees e where e.name = any (r.workers);
  end loop;
end $$;
