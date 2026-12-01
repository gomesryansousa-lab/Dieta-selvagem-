create table if not exists public.habit_entries (
 user_id uuid not null references auth.users on delete cascade,
 kind text not null check(kind in ('profile','water','goal','complete','favorite','shopping','note')),
 key text not null, value jsonb not null, created_at timestamptz not null default now(),
 primary key(user_id,kind,key)
);
create table if not exists public.ai_usage (
 id uuid primary key, user_id uuid not null references auth.users on delete cascade,
 state text not null check(state in ('reserved','succeeded')),created_at timestamptz not null default now()
);
create index if not exists ai_usage_member_time on public.ai_usage(user_id,created_at);
create table if not exists public.mentor_exchanges (
 id uuid primary key references public.ai_usage on delete cascade, user_id uuid not null references auth.users on delete cascade,
 conversation_id uuid not null, question text not null, answer text not null, image_path text, created_at timestamptz not null default now()
);
alter table public.habit_entries enable row level security;
alter table public.ai_usage enable row level security;
alter table public.mentor_exchanges enable row level security;
revoke all on public.habit_entries,public.ai_usage,public.mentor_exchanges from anon,authenticated;
grant all on public.habit_entries,public.ai_usage,public.mentor_exchanges to service_role;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('meal-photos','meal-photos',false,1048576,array['image/jpeg'])
on conflict(id) do update set public=false,file_size_limit=1048576,allowed_mime_types=array['image/jpeg'];

create or replace function public.ds_reserve_ai(member uuid, request_id uuid, allowance int, since_at timestamptz)
returns text language plpgsql set search_path = '' as $$
begin
 perform pg_advisory_xact_lock(hashtextextended(member::text,0));
 delete from public.ai_usage where user_id=member and state='reserved' and created_at<now()-interval '5 minutes';
 if exists(select 1 from public.ai_usage where id=request_id) then return 'duplicate'; end if;
 if (select count(*) from public.ai_usage where user_id=member and created_at>=since_at)>=allowance then return 'quota'; end if;
 if (select count(*) from public.ai_usage where user_id=member and created_at>now()-interval '1 minute')>=4 then return 'rate'; end if;
 insert into public.ai_usage(id,user_id,state) values(request_id,member,'reserved');return 'ok';
end;$$;
create or replace function public.ds_finish_ai(member uuid,request_id uuid,thread_id uuid,prompt_text text,response_text text,photo text)
returns void language plpgsql set search_path = '' as $$
begin
 update public.ai_usage set state='succeeded' where user_id=member and id=request_id and state='reserved';
 if not found then raise exception 'expired reservation'; end if;
 insert into public.mentor_exchanges(id,user_id,conversation_id,question,answer,image_path)
 values(request_id,member,thread_id,prompt_text,response_text,photo);
end;$$;
revoke all on function public.ds_reserve_ai(uuid,uuid,int,timestamptz),public.ds_finish_ai(uuid,uuid,uuid,text,text,text) from public,anon,authenticated;
grant execute on function public.ds_reserve_ai(uuid,uuid,int,timestamptz),public.ds_finish_ai(uuid,uuid,uuid,text,text,text) to service_role;
