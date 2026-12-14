
-- RUPEE LEDGER: Supabase schema + per-user security
-- Run once in Supabase SQL Editor. Uses the existing Supabase Auth project.
create extension if not exists pgcrypto;

create table if not exists public.businesses (
 id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade,
 name text not null, business_type text default 'Other', currency text default 'INR', description text default ''
);
create table if not exists public.clients (
 id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade,
 name text not null, company text default '', phone text default '', email text default '', address text default '', notes text default '', status text default 'Active'
);
create table if not exists public.accounts (
 id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade,
 name text not null, account_type text default 'Bank Account', bank_name text default '', account_no text default '', opening_balance numeric(14,2) default 0
);
create table if not exists public.projects (
 id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade,
 business_id uuid, client_id uuid, name text not null, client_name text default '', description text default '',
 start_date date, end_date date, budget numeric(14,2) default 0, status text default 'Active'
);
create table if not exists public.employees (
 id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade,
 business_id uuid, name text not null, role text default '', monthly_salary numeric(14,2) default 0,
 join_date date, phone text default '', status text default 'Active'
);
create table if not exists public.expenses (
 id uuid primary key, user_id uuid not null references auth.users(id) on delete cascade,
 title text not null, amount numeric(14,2) not null check(amount >= 0), expense_date date not null,
 expense_type text not null, category text not null, payment_method text default '', notes text default '',
 receipt_path text default '', business_id uuid, project_id uuid, account_id uuid, employee_id uuid
);
create table if not exists public.income (
 id uuid primary key, user_id uuid not null references auth.users(id) on delete cascade,
 source text not null, amount numeric(14,2) not null check(amount >= 0), income_date date not null,
 note text default '', business_id uuid, project_id uuid, account_id uuid, client_id uuid
);
create table if not exists public.categories (
 id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade,
 name text not null, expense_type text not null,
 constraint categories_user_name_type_unique unique(user_id,name,expense_type)
);
create table if not exists public.budgets (
 id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade,
 month_start date not null, scope text not null, category text default '', amount numeric(14,2) not null check(amount >= 0)
);
create table if not exists public.transfers (
 id uuid primary key, user_id uuid not null references auth.users(id) on delete cascade,
 from_account_id uuid not null, to_account_id uuid not null, amount numeric(14,2) not null check(amount > 0),
 transfer_date date not null, note text default '', check(from_account_id <> to_account_id)
);

create index if not exists expenses_user_date_idx on public.expenses(user_id,expense_date);
create index if not exists income_user_date_idx on public.income(user_id,income_date);
create index if not exists budgets_user_month_idx on public.budgets(user_id,month_start);
create index if not exists projects_user_business_idx on public.projects(user_id,business_id);
create index if not exists employees_user_business_idx on public.employees(user_id,business_id);
create unique index if not exists budgets_user_period_scope_category_uidx
 on public.budgets(user_id,month_start,scope,category);

-- Enable RLS and enforce that each account can access only its own rows.
do $$
declare t text;
begin
 foreach t in array array['businesses','clients','accounts','projects','employees','expenses','income','categories','budgets','transfers']
 loop
   execute format('alter table public.%I enable row level security',t);
   execute format('drop policy if exists "rls_owner_all" on public.%I',t);
   execute format('create policy "rls_owner_all" on public.%I for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id)',t);
 end loop;
end $$;

grant select,insert,update,delete on
 public.businesses,public.clients,public.accounts,public.projects,public.employees,
 public.expenses,public.income,public.categories,public.budgets,public.transfers
to authenticated;
