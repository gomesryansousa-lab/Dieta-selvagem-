-- Execute after the access and personal migrations.
create table if not exists public.ds_administrators (
  user_id uuid primary key references auth.users(id) on delete cascade,
  added_at timestamptz not null default now()
);
create table if not exists public.affiliate_products (
  id uuid primary key default gen_random_uuid(),
  name text not null check(length(name) between 1 and 140),
  category text not null default '', description text not null default '',
  image text, packaging text, seller text, platform text,
  affiliate_url text check (affiliate_url is null or affiliate_url ~ '^https://'),
  alternative_url text check (alternative_url is null or alternative_url ~ '^https://'),
  active boolean not null default false, verified_at date, safety_notes text,
  constraint affiliate_verified check ((affiliate_url is null and alternative_url is null) or not active or verified_at is not null)
);
create table if not exists public.affiliate_clicks (
  id bigint generated always as identity primary key,
  product_id uuid not null references public.affiliate_products(id) on delete cascade,
  clicked_at timestamptz not null default now()
);
create index if not exists affiliate_clicks_product_time on public.affiliate_clicks(product_id,clicked_at);
create table if not exists public.ds_content_editions (
  id text primary key check(id in ('guia','jornada','receitas','pos','vitalidade','elixires','treinamento','nutrientes')),
  draft jsonb not null, published jsonb, updated_at timestamptz not null default now()
);
create table if not exists public.ds_support (
  id uuid primary key default gen_random_uuid(), user_id uuid references auth.users(id) on delete cascade,
  message text not null check (length(message) between 5 and 2500),
  status text not null default 'aberto' check(status in ('aberto','em andamento','resolvido')),
  created_at timestamptz not null default now()
);
create index if not exists ds_support_user on public.ds_support (user_id,created_at desc);
create table if not exists public.admin_audit_logs (
  id bigint generated always as identity primary key, actor uuid references auth.users(id) on delete set null,
  action text not null, resource text not null, created_at timestamptz not null default now()
);
do $$ declare t text; begin
  foreach t in array array['ds_administrators','affiliate_products','affiliate_clicks','ds_content_editions','ds_support','admin_audit_logs'] loop
    execute format('alter table public.%I enable row level security',t);
    execute format('revoke all on public.%I from public,anon,authenticated',t);
    execute format('grant all on public.%I to service_role',t);
  end loop;
end $$;
create or replace function public.ds_affiliate_click(p_id uuid) returns text
language plpgsql set search_path='' as $$
declare dest text;
begin
  select coalesce(affiliate_url, alternative_url) into dest from public.affiliate_products
  where id=p_id and active is true and verified_at is not null and verified_at<=current_date;
  if dest is not null then insert into public.affiliate_clicks(product_id) values(p_id); end if;
  return dest;
end $$;
create or replace function public.ds_affiliate_totals()
returns table(product_id uuid, name text, clicks bigint)
language sql set search_path='' as $$
 select p.id,p.name,count(c.id) from public.affiliate_products p left join public.affiliate_clicks c on p.id=c.product_id group by p.id order by count(c.id) desc;
$$;
revoke all on function public.ds_affiliate_click(uuid), public.ds_affiliate_totals() from public,anon,authenticated;
grant execute on function public.ds_affiliate_click(uuid), public.ds_affiliate_totals() to service_role;
create table if not exists public.ds_published_content(id text primary key, content jsonb not null);
alter table public.ds_published_content enable row level security;
revoke all on public.ds_published_content from public,anon,authenticated;
grant all on public.ds_published_content to service_role;
alter table public.ds_products add column if not exists price_cents integer check(price_cents>=0),
 add column if not exists checkout_url text check(checkout_url is null or checkout_url ~ '^https://'),
 add column if not exists ai_limit integer check(ai_limit between 0 and 10000),
 add column if not exists ai_days integer check(ai_days between 0 and 3650);
create or replace function public.ds_editorial_save(p_actor uuid,p_id text,p_doc jsonb,p_action text,p_revision text)
returns void language plpgsql set search_path='' as $$
declare previous timestamptz;
begin
 if not exists(select 1 from public.ds_administrators where user_id=p_actor) then raise exception 'forbidden'; end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtext(p_id));
 select updated_at into previous from public.ds_content_editions where id=p_id;
 if previous is distinct from nullif(p_revision,'')::timestamptz then raise sqlstate '23505' using message='revision conflict'; end if;
 insert into public.ds_content_editions(id,draft) values(p_id,p_doc)
 on conflict(id) do update set draft=excluded.draft, updated_at=now();
 if p_action='publish' then
   insert into public.ds_published_content(id,content) values(p_id,p_doc)
   on conflict(id) do update set content=excluded.content;
 elsif p_action='unpublish' then
   insert into public.ds_published_content(id,content) values(p_id,jsonb_build_object('title',p_doc->'title','items','[]'::jsonb))
   on conflict(id) do update set content=excluded.content;
 elsif p_action<>'draft' then raise exception 'invalid action';
 end if;
 insert into public.admin_audit_logs(actor,action,resource) values(p_actor,p_action,p_id);
end $$;
revoke all on function public.ds_editorial_save(uuid,text,jsonb,text,text) from public,anon,authenticated;
grant execute on function public.ds_editorial_save(uuid,text,jsonb,text,text) to service_role;
create or replace function public.ds_audit_changes() returns trigger language plpgsql set search_path='' as $$
declare actor_id uuid; r jsonb;
begin
 actor_id:=nullif(current_setting('request.headers',true)::jsonb->>'x-ds-actor','')::uuid;
 if actor_id is not null then
   r:=to_jsonb(new);
   insert into public.admin_audit_logs(actor,action,resource) values(actor_id,tg_op,tg_table_name||'/'||coalesce(r->>'id',r->>'cakto_id',''));
 end if;
 return new;
end $$;
drop trigger if exists ds_audit_offer on public.ds_products;
create trigger ds_audit_offer after insert or update on public.ds_products for each row execute function public.ds_audit_changes();
drop trigger if exists ds_audit_product on public.affiliate_products;
create trigger ds_audit_product after insert or update on public.affiliate_products for each row execute function public.ds_audit_changes();
drop trigger if exists ds_audit_support on public.ds_support;
create trigger ds_audit_support after update on public.ds_support for each row execute function public.ds_audit_changes();
create or replace function public.ds_usage_metrics()
returns table (metric text,value bigint) language sql set search_path='' as $$
 select 'Compradores com pedidos aprovados'::text,count(distinct email) from public.ds_orders where status='approved'
 union all select 'Pedidos aprovados',count(*) from public.ds_orders where status='approved'
 union all select 'Pedidos revogados',count(*) from public.ds_orders where status='revoked'
 union all select 'Interações de IA concluídas',count(*) from public.ai_usage where state='succeeded'
 union all select 'Cliques no Empório',count(*) from public.affiliate_clicks;
$$;
revoke all on function public.ds_usage_metrics() from public,anon,authenticated;
grant execute on function public.ds_usage_metrics() to service_role;
