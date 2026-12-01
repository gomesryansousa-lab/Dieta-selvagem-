begin;
create table if not exists public.ds_products (
  cakto_id text primary key,
  plan text check (plan in ('essencial','plus')),
  modules text[] not null default '{}'
);
create table if not exists public.ds_orders (
  order_id text primary key, ref_id text, parent_id text, subscription_id text,
  email text not null, product_id text, offer_id text,
  status text not null check (status in ('approved','revoked')), paid_at timestamptz
);
create index if not exists ds_orders_email on public.ds_orders(email);
create table if not exists public.ds_canceled_subscriptions (id text primary key);
create table if not exists public.ds_events (event_key text primary key, created_at timestamptz not null default now());
create table if not exists public.ds_access_sessions (digest text primary key, email text not null, expires_at timestamptz not null);
create index if not exists ds_session_expiry on public.ds_access_sessions(expires_at);
create table if not exists public.ds_rate_windows (bucket text primary key, hits int not null, expires_at timestamptz not null);
create index if not exists ds_rate_expiry on public.ds_rate_windows(expires_at);
do $$
declare t text;
begin
  foreach t in array array['ds_products','ds_orders','ds_canceled_subscriptions','ds_events','ds_access_sessions','ds_rate_windows'] loop
    execute format('alter table public.%I enable row level security',t);
    execute format('revoke all on public.%I from public, anon, authenticated',t);
    execute format('grant select, insert, update, delete on public.%I to service_role',t);
  end loop;
end $$;

create or replace function public.ds_take_attempt(p_key text,p_limit int,p_seconds int)
returns boolean language plpgsql set search_path = '' as $$
declare result int;
begin
  if random() < 0.015 then
    delete from public.ds_rate_windows where expires_at < now();
    delete from public.ds_access_sessions where expires_at < now();
  end if;
  insert into public.ds_rate_windows as r values(p_key, 1, now()+make_interval(secs=>p_seconds))
  on conflict (bucket) do update set
    hits=case when r.expires_at <= now() then 1 else least(p_limit+1,r.hits+1) end,
    expires_at=case when r.expires_at <= now() then excluded.expires_at else r.expires_at end
  returning hits into result;
  return result <= p_limit;
end $$;

create or replace function public.ds_process_event(p_event text,p_rows jsonb)
returns void language plpgsql set search_path = '' as $$
declare r jsonb;
begin
  for r in select value from jsonb_array_elements(p_rows) order by value->>'order_id' loop
    insert into public.ds_events(event_key) values (p_event || '/' || (r->>'order_id')) on conflict do nothing;
    if not found then continue; end if;
    if p_event = 'subscription_canceled' and r->>'subscription_id' is not null then
      insert into public.ds_canceled_subscriptions values(r->>'subscription_id') on conflict do nothing;
    end if;
    insert into public.ds_orders as o(order_id,ref_id,parent_id,subscription_id,email,product_id,offer_id,status,paid_at)
    values(r->>'order_id',r->>'ref_id',r->>'parent_id',r->>'subscription_id',r->>'email',r->>'product_id',r->>'offer_id',r->>'status',(r->>'paid_at')::timestamptz)
    on conflict(order_id) do update set status=excluded.status where o.status <> 'revoked';
  end loop;
end $$;

create or replace function public.ds_entitlements(p_email text)
returns jsonb stable language sql set search_path = '' as $$
  with eligible as (
    select p.plan,p.modules,o.paid_at from public.ds_orders o
    cross join lateral (
      select p.* from public.ds_products p where p.cakto_id in (o.offer_id,o.product_id)
      order by (p.cakto_id=o.offer_id) desc nulls last limit 1
    ) p where o.email=p_email and o.status='approved'
      and not exists(select from public.ds_canceled_subscriptions c where c.id=o.subscription_id)
      and (o.parent_id is null or exists(
        select from public.ds_orders parent where parent.email=o.email
          and o.parent_id in (parent.ref_id,parent.order_id) and parent.status='approved'
          and not exists(select from public.ds_canceled_subscriptions c where c.id=parent.subscription_id)
      ))
  )
  select jsonb_build_object(
    'plan',case when bool_or(plan='plus') then 'plus' when bool_or(plan='essencial') then 'essencial' end,
    'modules',coalesce((select jsonb_agg(distinct m) from eligible,unnest(modules) m),'[]'),
    'plusStartedAt',max(paid_at) filter (where plan='plus')
  ) from eligible;
$$;
revoke all on function public.ds_take_attempt(text,int,int),public.ds_process_event(text,jsonb),public.ds_entitlements(text) from public,anon,authenticated;
grant execute on function public.ds_take_attempt(text,int,int),public.ds_process_event(text,jsonb),public.ds_entitlements(text) to service_role;
commit;
