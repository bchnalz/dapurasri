-- Step produksi yang bisa diatur (sebelumnya terkunci 3 step) + step 4 Frozen.
-- Jalankan di Supabase SQL Editor setelah supabase/wages_migration.sql.

create table if not exists public.wage_steps (
  step smallint primary key check (step >= 1),
  label text not null,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

alter table public.wage_steps enable row level security;
drop policy if exists "Authenticated full access on wage_steps" on public.wage_steps;
create policy "Authenticated full access on wage_steps"
  on public.wage_steps for all to authenticated using (true) with check (true);

insert into public.wage_steps (step, label) values
  (1, 'Bikin bumbu'),
  (2, 'Bumbui + jemur'),
  (3, 'Goreng + packing'),
  (4, 'Frozen')
on conflict (step) do nothing;

-- Lepas batas 1–3, ganti dengan rujukan ke wage_steps.
alter table public.wage_rates drop constraint if exists wage_rates_step_check;
alter table public.work_jobs drop constraint if exists work_jobs_step_check;
alter table public.wage_rates drop constraint if exists wage_rates_step_fkey;
alter table public.work_jobs drop constraint if exists work_jobs_step_fkey;
alter table public.wage_rates add constraint wage_rates_step_fkey foreign key (step) references public.wage_steps(step);
alter table public.work_jobs add constraint work_jobs_step_fkey foreign key (step) references public.wage_steps(step);

-- Tarif Frozen Rp 2.000/kg, berlaku mulai 1 Jan 2026 (sama dengan step lain).
insert into public.wage_rates (step, rate_per_kg, effective_from) values
  (4, 2000, '2026-01-01')
on conflict (step, effective_from) do nothing;
-- Versi awal migrasi ini memasang tanggal 17 Des 2026; baris itu tidak diperlukan lagi.
delete from public.wage_rates where step = 4 and rate_per_kg = 2000 and effective_from = '2026-12-17';
