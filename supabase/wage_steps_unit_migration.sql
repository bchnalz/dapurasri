-- Satuan per step upah (kg, kotak, ...). Jalankan setelah supabase/wage_steps_migration.sql.
-- Kolom work_jobs.kg dan wage_rates.rate_per_kg tetap dipakai, artinya menjadi
-- "jumlah dalam satuan step" dan "tarif per satuan step".

alter table public.wage_steps add column if not exists unit text not null default 'kg';

-- Frozen dihitung per kotak.
update public.wage_steps set unit = 'kotak' where step = 4 and lower(label) = 'frozen';

comment on column public.work_jobs.kg is 'Jumlah pekerjaan dalam satuan step (wage_steps.unit), mis. kg atau kotak';
comment on column public.wage_rates.rate_per_kg is 'Tarif per satuan step (wage_steps.unit)';
