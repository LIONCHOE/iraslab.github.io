-- Apply in a separate test project first. Bootstrap one owner via trusted SQL.
begin;
create schema if not exists iras_private;
create table iras_private.resource_members (
  uid uuid primary key references auth.users(id) on delete cascade,
  role text not null check (role in ('member','manager','owner')),
  active boolean not null default true
);
revoke all on iras_private.resource_members from public, anon, authenticated;
alter table iras_private.resource_members enable row level security;

create function public.resource_role() returns text
language sql stable security definer set search_path = '' as $$
  select role from iras_private.resource_members
  where uid = auth.uid() and active and not coalesce((auth.jwt()->>'is_anonymous')::boolean,false)
$$;
revoke all on function public.resource_role() from public;
grant execute on function public.resource_role() to anon, authenticated;

create table public.lab_resources (
  id uuid primary key default gen_random_uuid(),
  title text not null check (length(trim(title)) between 1 and 100),
  description text not null check (length(trim(description)) between 1 and 180),
  category text not null check (category in ('Lab Guide','Software','Research','Templates')),
  step smallint not null default 1 check (step between 1 and 4),
  in_kit boolean not null default false,
  is_public boolean not null default false,
  object_name text not null unique check (object_name ~ '^[0-9a-f-]{36}[.](pdf|docx|pptx|zip)$'),
  bytes integer not null check (bytes between 1 and 26214400),
  revision integer not null default 1,
  updated_at timestamptz not null default now()
);
alter table public.lab_resources enable row level security;
revoke all on public.lab_resources from public, anon, authenticated;
grant select on public.lab_resources to anon, authenticated;
grant insert, update, delete on public.lab_resources to authenticated;
create policy resource_read on public.lab_resources for select
  using (is_public or (select public.resource_role()) is not null);
create policy resource_write on public.lab_resources for all to authenticated
  using ((select public.resource_role()) in ('manager','owner'))
  with check ((select public.resource_role()) in ('manager','owner'));

insert into storage.buckets(id,name,public,file_size_limit)
values ('iras-resources','iras-resources',false,26214400);
create policy resource_download on storage.objects for select to anon,authenticated
  using (bucket_id='iras-resources' and exists (
    select 1 from public.lab_resources f where f.object_name = storage.objects.name
  ));
create policy resource_upload on storage.objects for insert to authenticated
  with check (bucket_id='iras-resources' and (select public.resource_role()) in ('manager','owner')
    and name ~ '^[0-9a-f-]{36}[.](pdf|docx|pptx|zip)$');
-- Storage deletion requires both SELECT and DELETE. Only unpublished objects can be removed.
create policy resource_cleanup_read on storage.objects for select to authenticated
  using (bucket_id='iras-resources' and (select public.resource_role()) in ('manager','owner'));
create policy resource_cleanup on storage.objects for delete to authenticated
  using (bucket_id='iras-resources' and (select public.resource_role()) in ('manager','owner')
    and not exists (select 1 from public.lab_resources f where f.object_name=storage.objects.name));

create function iras_private.check_resource() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from storage.objects where bucket_id='iras-resources'
      and name=new.object_name and (metadata->>'size')::bigint=new.bytes) then
    raise exception '파일을 확인할 수 없습니다';
  end if;
  if tg_op='UPDATE' then
    new.id:=old.id;
    new.revision:=old.revision+1;
  else
    new.revision:=1;
  end if;
  new.updated_at:=clock_timestamp();
  return new;
end;
$$;
create trigger resource_guard before insert or update on public.lab_resources
  for each row execute function iras_private.check_resource();

create function public.resource_accounts()
returns table(uid uuid,email text,role text,active boolean,confirmed boolean)
language sql stable security definer set search_path = '' as $$
  select m.uid,u.email::text,m.role,m.active,u.email_confirmed_at is not null
  from iras_private.resource_members m join auth.users u on u.id=m.uid
  where public.resource_role()='owner' order by u.email
$$;
create function public.resource_set_account(address text, new_role text, enabled boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare target uuid;
begin
  if public.resource_role() is distinct from 'owner' or new_role not in ('member','manager') then
    raise exception '권한이 없습니다';
  end if;
  select id into target from auth.users where lower(email)=lower(trim(address))
    and email is not null and deleted_at is null and not coalesce(is_anonymous,false);
  if target is null or target=auth.uid() then raise exception '대상 계정을 확인하세요'; end if;
  insert into iras_private.resource_members as m(uid,role,active)
    values (target,new_role,enabled)
    on conflict (uid) do update set role=excluded.role,active=excluded.active where m.role<>'owner';
  if not found then raise exception '소유자는 변경할 수 없습니다'; end if;
end;
$$;
revoke all on function public.resource_accounts(), public.resource_set_account(text,text,boolean) from public, anon;
grant execute on function public.resource_accounts(), public.resource_set_account(text,text,boolean) to authenticated;
commit;
