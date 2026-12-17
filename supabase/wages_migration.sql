-- Upah produksi (fee pegawai per kg): run in Supabase SQL Editor after the main schema
-- and payment_methods_migration.sql.
--
-- Aturan: satu baris pekerjaan = tanggal, step, kg, dan pegawai yang mengerjakan.
-- Fee per orang = kg × tarif step (yang berlaku di tanggal itu) ÷ jumlah pegawai di pekerjaan itu.
-- Fee dihitung di aplikasi (src/lib/wages.js), tidak disimpan per baris, supaya perubahan
-- pegawai atau kg langsung ikut terhitung ulang.

-- Pegawai produksi
create table if not exists public.employees (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  phone text,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Tarif per kg per step, berlaku mulai tanggal tertentu.
-- Tarif yang dipakai = baris dengan effective_from terbaru yang <= tanggal pekerjaan.
create table if not exists public.wage_rates (
  id uuid primary key default gen_random_uuid(),
  step smallint not null check (step between 1 and 3),
  rate_per_kg numeric(18, 2) not null check (rate_per_kg >= 0),
  effective_from date not null,
  created_at timestamptz not null default now(),
  unique (step, effective_from)
);

-- Satu pekerjaan: tanggal, step, kg.
create table if not exists public.work_jobs (
  id uuid primary key default gen_random_uuid(),
  work_date date not null,
  step smallint not null check (step between 1 and 3),
  kg numeric(10, 3) not null check (kg > 0),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Pegawai yang mengerjakan satu pekerjaan.
create table if not exists public.work_job_workers (
  job_id uuid not null references public.work_jobs(id) on delete cascade,
  employee_id uuid not null references public.employees(id),
  primary key (job_id, employee_id)
);

-- Pembayaran upah untuk satu periode, tercatat juga sebagai pengeluaran.
create table if not exists public.wage_payouts (
  id uuid primary key default gen_random_uuid(),
  period_start date not null,
  period_end date not null check (period_end >= period_start),
  total numeric(18, 2) not null check (total >= 0),
  purchase_transaction_id uuid references public.purchase_transactions(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.wage_payout_lines (
  payout_id uuid not null references public.wage_payouts(id) on delete cascade,
  employee_id uuid not null references public.employees(id),
  amount numeric(18, 2) not null check (amount >= 0),
  primary key (payout_id, employee_id)
);

create index if not exists idx_work_jobs_date on public.work_jobs(work_date desc);
create index if not exists idx_work_job_workers_employee on public.work_job_workers(employee_id);
create index if not exists idx_wage_payouts_period on public.wage_payouts(period_start, period_end);

-- RLS: sama seperti tabel lain (admin app). Catatan: selama pendaftaran akun di Supabase
-- masih terbuka, siapa pun yang mendaftar bisa membaca tabel ini. Tutup pendaftaran
-- (Auth → Providers → Email → matikan "Allow new users to sign up") sebelum aplikasi
-- dibuka untuk pegawai.
alter table public.employees enable row level security;
alter table public.wage_rates enable row level security;
alter table public.work_jobs enable row level security;
alter table public.work_job_workers enable row level security;
alter table public.wage_payouts enable row level security;
alter table public.wage_payout_lines enable row level security;

create policy "Authenticated full access on employees"
  on public.employees for all to authenticated using (true) with check (true);
create policy "Authenticated full access on wage_rates"
  on public.wage_rates for all to authenticated using (true) with check (true);
create policy "Authenticated full access on work_jobs"
  on public.work_jobs for all to authenticated using (true) with check (true);
create policy "Authenticated full access on work_job_workers"
  on public.work_job_workers for all to authenticated using (true) with check (true);
create policy "Authenticated full access on wage_payouts"
  on public.wage_payouts for all to authenticated using (true) with check (true);
create policy "Authenticated full access on wage_payout_lines"
  on public.wage_payout_lines for all to authenticated using (true) with check (true);

-- Tarif awal (aturan final Jan 2026): step 1 Rp 15.000, step 2 Rp 20.000, step 3 Rp 25.000 per kg.
insert into public.wage_rates (step, rate_per_kg, effective_from) values
  (1, 15000, '2026-01-01'),
  (2, 20000, '2026-01-01'),
  (3, 25000, '2026-01-01')
on conflict (step, effective_from) do nothing;

-- Kategori pengeluaran untuk pembayaran upah.
insert into public.purchase_categories (name)
select 'Upah produksi'
where not exists (select 1 from public.purchase_categories where lower(name) = 'upah produksi');

-- Simpan pekerjaan beserta pegawainya dalam satu transaksi.
create or replace function public.save_work_job(
  p_id uuid,
  p_work_date date,
  p_step smallint,
  p_kg numeric,
  p_notes text,
  p_employee_ids uuid[]
)
returns uuid
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_id uuid := p_id;
begin
  if coalesce(array_length(p_employee_ids, 1), 0) = 0 then
    raise exception 'Pilih minimal satu pegawai';
  end if;
  if exists (
    select 1 from public.wage_payouts
    where p_work_date between period_start and period_end
  ) then
    raise exception 'Tanggal ini sudah masuk periode yang dibayar';
  end if;

  if v_id is null then
    insert into public.work_jobs (work_date, step, kg, notes)
    values (p_work_date, p_step, p_kg, nullif(trim(p_notes), ''))
    returning id into v_id;
  else
    if exists (
      select 1 from public.work_jobs j
      join public.wage_payouts p on j.work_date between p.period_start and p.period_end
      where j.id = v_id
    ) then
      raise exception 'Pekerjaan ini sudah masuk periode yang dibayar';
    end if;
    update public.work_jobs
      set work_date = p_work_date, step = p_step, kg = p_kg,
          notes = nullif(trim(p_notes), ''), updated_at = now()
      where id = v_id;
    delete from public.work_job_workers where job_id = v_id;
  end if;

  insert into public.work_job_workers (job_id, employee_id)
  select v_id, e from unnest(p_employee_ids) as e
  on conflict do nothing;

  return v_id;
end;
$$;
grant execute on function public.save_work_job(uuid, date, smallint, numeric, text, uuid[]) to authenticated;

-- Catat pembayaran upah satu periode: pengeluaran "Upah produksi" + rincian per pegawai.
-- p_lines: [{"employee_id": "...", "amount": 123000}, ...]
create or replace function public.record_wage_payout(
  p_period_start date,
  p_period_end date,
  p_paid_on date,
  p_payment_method_id uuid,
  p_lines jsonb
)
returns uuid
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_total numeric(18, 2);
  v_category uuid;
  v_purchase uuid;
  v_payout uuid;
begin
  if exists (
    select 1 from public.wage_payouts
    where period_start <= p_period_end and period_end >= p_period_start
  ) then
    raise exception 'Sebagian periode ini sudah pernah dibayar';
  end if;

  select coalesce(sum((l->>'amount')::numeric), 0) into v_total
  from jsonb_array_elements(p_lines) l;
  if v_total <= 0 then
    raise exception 'Tidak ada upah untuk dibayar di periode ini';
  end if;

  select id into v_category from public.purchase_categories
  where lower(name) = 'upah produksi' order by created_at limit 1;
  if v_category is null then
    insert into public.purchase_categories (name) values ('Upah produksi') returning id into v_category;
  end if;

  insert into public.purchase_transactions (category_id, description, amount, transaction_date, payment_method_id)
  values (
    v_category,
    'Upah produksi ' || to_char(p_period_start, 'DD/MM/YYYY') || '–' || to_char(p_period_end, 'DD/MM/YYYY'),
    v_total,
    p_paid_on,
    p_payment_method_id
  )
  returning id into v_purchase;

  insert into public.wage_payouts (period_start, period_end, total, purchase_transaction_id)
  values (p_period_start, p_period_end, v_total, v_purchase)
  returning id into v_payout;

  insert into public.wage_payout_lines (payout_id, employee_id, amount)
  select v_payout, (l->>'employee_id')::uuid, (l->>'amount')::numeric
  from jsonb_array_elements(p_lines) l
  where (l->>'amount')::numeric > 0;

  return v_payout;
end;
$$;
grant execute on function public.record_wage_payout(date, date, date, uuid, jsonb) to authenticated;

-- Batalkan pembayaran (mis. salah catat): hapus rincian dan pengeluarannya.
create or replace function public.cancel_wage_payout(p_payout_id uuid)
returns void
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_purchase uuid;
begin
  select purchase_transaction_id into v_purchase from public.wage_payouts where id = p_payout_id;
  delete from public.wage_payouts where id = p_payout_id;
  if v_purchase is not null then
    delete from public.purchase_transactions where id = v_purchase;
  end if;
end;
$$;
grant execute on function public.cancel_wage_payout(uuid) to authenticated;

-- Pekerjaan di periode yang sudah dibayar tidak boleh dihapus (ubah lewat save_work_job juga ditolak).
create or replace function public.guard_paid_work_job()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if exists (
    select 1 from public.wage_payouts
    where old.work_date between period_start and period_end
  ) then
    raise exception 'Pekerjaan ini sudah masuk periode yang dibayar';
  end if;
  return old;
end;
$$;

drop trigger if exists trg_guard_paid_work_job on public.work_jobs;
create trigger trg_guard_paid_work_job
  before delete on public.work_jobs
  for each row execute function public.guard_paid_work_job();
