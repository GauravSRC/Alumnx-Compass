-- Compass 001. Server writes only. Aggregate roots own the bounded message,
-- evidence, preference, feedback and immutable job snapshots inside body.
begin;
create table if not exists public.conversations(
 id uuid primary key, owner_user_id uuid not null references auth.users on delete cascade,
 body jsonb not null, updated_at timestamptz default now(), unique(id,owner_user_id)
);
create index if not exists history_idx on public.conversations(owner_user_id,updated_at desc);
create table if not exists public.agent_runs(
 id uuid primary key, conversation uuid not null, owner_user_id uuid not null, state text not null,
 stage text, started timestamptz default now(), expires timestamptz not null, calls int default 0,
 reserved_tokens int default 0, steps jsonb default '[]',
 foreign key (conversation,owner_user_id) references public.conversations(id,owner_user_id) on delete cascade,
 unique(id,conversation,owner_user_id)
);
create unique index if not exists running on public.agent_runs(conversation) where state='running';
create index if not exists recent on public.agent_runs(started,owner_user_id);
create table if not exists public.usage_events(
 run uuid, conversation uuid not null, owner_user_id uuid not null, stage text, attempt int, event jsonb not null,
 primary key(run,stage,attempt),
 foreign key(run,conversation,owner_user_id) references public.agent_runs(id,conversation,owner_user_id) on delete cascade
);
create table if not exists public.rate_counters(
 slot timestamptz, scope text, requests int default 0, calls int default 0, tokens int default 0, primary key(slot,scope)
);
create table if not exists public.source_versions(
 hash text primary key, metadata jsonb not null, retrieved_at timestamptz default now(), active boolean default false
);
create unique index if not exists only_active on public.source_versions(active) where active;
create table if not exists public.source_sections(
 hash text references public.source_versions, id text, section jsonb not null, primary key(hash,id)
);
do $$
declare t text;
begin
 foreach t in array array['conversations','agent_runs','usage_events','rate_counters','source_versions','source_sections'] loop
 execute format('alter table public.%I enable row level security',t);
 execute format('revoke all on public.%I from anon,authenticated,public',t);
 execute format('grant all on public.%I to service_role',t);
 if t in ('conversations','agent_runs','usage_events') then
 execute format('grant select on public.%I to authenticated',t);
 execute format('drop policy if exists own on public.%I',t);
 execute format('create policy own on public.%I for select to authenticated using ((select auth.uid())=owner_user_id)',t);
 end if;
 end loop;
end $$;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
 values ('compass-private','compass-private',false,5242880,array['application/pdf','application/vnd.openxmlformats-officedocument.wordprocessingml.document'])
 on conflict(id) do update set public=false,file_size_limit=excluded.file_size_limit,allowed_mime_types=excluded.allowed_mime_types;
drop policy if exists compass_read on storage.objects;
drop policy if exists compass_write on storage.objects;
drop policy if exists compass_delete on storage.objects;
create policy compass_read on storage.objects for select to authenticated using(bucket_id='compass-private' and split_part(name,'/',1)=(select auth.uid())::text);
create policy compass_write on storage.objects for insert to authenticated with check(bucket_id='compass-private' and split_part(name,'/',1)=(select auth.uid())::text and name ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}[.](pdf|docx)$');
create policy compass_delete on storage.objects for delete to authenticated using(bucket_id='compass-private' and split_part(name,'/',1)=(select auth.uid())::text);

create or replace function public.register_sources(h text, meta jsonb, sections jsonb) returns void language plpgsql set search_path='' as $$
begin
 perform pg_advisory_xact_lock(72901);
 if jsonb_array_length(sections)<3 then raise exception 'sources'; end if;
 insert into public.source_versions(hash,metadata) values(h,meta) on conflict do nothing;
 insert into public.source_sections select h,s->>'id',s from jsonb_array_elements(sections) s on conflict do nothing;
 update public.source_versions set active=false where active;
 update public.source_versions set active=true where hash=h;
end $$;

-- Reserve at most four 60k-input / 3.2k-output calls per generative workflow.
-- Committed attempts remain metered even when a conversation is erased.
create or replace function public.begin_compass(u uuid,c uuid,k uuid,initial_body jsonb,n int) returns text language plpgsql set search_path='' as $$
declare t timestamptz:=date_trunc('hour',now()); s text; prev text; r record;
begin
 perform pg_advisory_xact_lock(72902);
 if n<0 or n>4 then raise exception 'calls'; end if;
 for r in update public.agent_runs set state='expired' where state='running' and expires<=now() returning * loop
 perform public.settle_compass(r.id,r.owner_user_id);
 end loop;
 select state into prev from public.agent_runs where id=k and conversation=c and owner_user_id=u;
 if found then return prev; end if;
 if exists(select from public.conversations where id=c and owner_user_id<>u) then return 'denied'; end if;
 if exists(select from public.agent_runs where conversation=c and state='running') then return 'busy'; end if;
 delete from public.rate_counters where slot<t-interval '2 hours';
 foreach s in array array['app',u::text] loop
 insert into public.rate_counters(slot,scope) values(t,s) on conflict do nothing;
 update public.rate_counters set requests=requests+1,calls=calls+n,tokens=tokens+n*64000
 where slot=t and scope=s and requests<case when s='app' then 1500 else 120 end
 and calls+n<=case when s='app' then 320 else 48 end
 and tokens+n*64000<=case when s='app' then 12000000 else 1600000 end;
 if not found then raise exception 'quota'; end if;
 end loop;
 insert into public.conversations(id,owner_user_id,body) values(c,u,initial_body) on conflict(id) do nothing;
 insert into public.agent_runs(id,conversation,owner_user_id,state,expires,calls,reserved_tokens)
 values(k,c,u,'running',now()+interval '115 seconds',n,n*64000);
 return 'acquired';
end $$;
create or replace function public.settle_compass(k uuid,u uuid) returns void language plpgsql set search_path='' as $$
declare r record; a int; b int;
begin
 select * into r from public.agent_runs where id=k and owner_user_id=u and reserved_tokens>0 and state<>'running' for update;
 if not found then return; end if;
 select count(*),coalesce(sum(coalesce((event->>'total')::int,64000)),0) into a,b from public.usage_events where run=k;
 update public.rate_counters set calls=calls-r.calls+a,tokens=tokens-r.reserved_tokens+b
 where slot=date_trunc('hour',r.started) and scope in ('app',u::text);
 update public.agent_runs set calls=a,reserved_tokens=0 where id=k;
end $$;
create or replace function public.finish_compass(u uuid,c uuid,k uuid,body_value jsonb,step_log jsonb,outcome text) returns boolean language plpgsql set search_path='' as $$
begin
 perform pg_advisory_xact_lock(72902);
 update public.agent_runs set state=outcome,steps=step_log where id=k and owner_user_id=u and conversation=c and state='running' and expires>now();
 if not found then return false; end if;
 perform public.settle_compass(k,u);
 if outcome='deleted' then delete from public.conversations where owner_user_id=u and id=c;
 elsif body_value is not null then update public.conversations set body=body_value,updated_at=now() where id=c and owner_user_id=u;
 end if;
 return true;
end $$;
create or replace function public.compass_ready() returns boolean language sql set search_path='' as $$
 select count(*)=3 and (select count(*)=3 from pg_policies where schemaname='storage' and policyname in ('compass_read','compass_write','compass_delete'))
 from pg_policies where schemaname='public' and policyname='own' and tablename in ('conversations','usage_events','agent_runs')
$$;
do $$ declare f record; begin
 for f in select oid::regprocedure as sig from pg_proc where pronamespace='public'::regnamespace and proname in ('register_sources','begin_compass','settle_compass','finish_compass','compass_ready') loop
 execute format('revoke all on function %s from public,anon,authenticated',f.sig);
 execute format('grant execute on function %s to service_role',f.sig);
 end loop;
end $$;
commit;
