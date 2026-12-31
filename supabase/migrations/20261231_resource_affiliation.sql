-- Apply after the resources schema. Keep explicit roles separate from academic affiliation.
begin;
alter table iras_private.resource_members add column affiliation text
  check (affiliation in ('인턴','석사과정','박사과정','교수','행정직원'));

-- No inference from email, client metadata or an unclassified legacy account.
create function public.resource_affiliation() returns text
language sql stable security definer set search_path = '' as $$
  select m.affiliation from iras_private.resource_members m join auth.users u on u.id=m.uid
  where m.uid=auth.uid() and m.active and public.resource_role() is not null
    and u.email_confirmed_at is not null and u.deleted_at is null and not coalesce(u.is_anonymous,false)
$$;

create function public.resource_can_manage_accounts() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(public.resource_role()='owner' or
    public.resource_affiliation() in ('박사과정','교수'), false)
$$;

-- Reevaluate at every operation, including file cleanup. Equipment continues to use resource_role().
create function public.resource_can_edit_files() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(public.resource_role()='manager' or public.resource_can_manage_accounts(), false)
$$;
alter policy resource_write on public.lab_resources
  using ((select public.resource_can_edit_files()))
  with check ((select public.resource_can_edit_files()));
alter policy resource_upload on storage.objects
  with check (bucket_id='iras-resources' and (select public.resource_can_edit_files())
    and name ~ '^[0-9a-f-]{36}[.](pdf|docx|pptx|zip)$');
alter policy resource_cleanup_read on storage.objects
  using (bucket_id='iras-resources' and (select public.resource_can_edit_files()));
alter policy resource_cleanup on storage.objects
  using (bucket_id='iras-resources' and (select public.resource_can_edit_files())
    and not exists (select 1 from public.lab_resources f where f.object_name=storage.objects.name));

create function public.resource_member_list()
returns table(uid uuid,email text,role text,active boolean,confirmed boolean,affiliation text,pending boolean)
language sql stable security definer set search_path = '' as $$
  select m.uid,u.email::text,m.role,m.active,u.email_confirmed_at is not null,m.affiliation,
    (to_jsonb(m) ? 'password_set_at' and to_jsonb(m)->>'password_set_at' is null)
  from iras_private.resource_members m join auth.users u on u.id=m.uid
  where u.deleted_at is null and not coalesce(u.is_anonymous,false)
    and (public.resource_role()='owner' or
      (public.resource_can_manage_accounts() and m.uid<>auth.uid()
       and m.role='member' and m.affiliation in ('인턴','석사과정')))
  order by u.email
$$;

create function public.resource_invite_allowed(address text, target_affiliation text) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(public.resource_can_manage_accounts()
    and target_affiliation in ('인턴','석사과정','박사과정','교수','행정직원')
    and (public.resource_role()='owner' or target_affiliation in ('인턴','석사과정'))
    and not exists (select 1 from auth.users u where lower(u.email)=lower(trim(address)) and u.deleted_at is null),false)
$$;

create function public.resource_assign_member(address text, new_role text, enabled boolean, target_affiliation text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  target uuid;
  is_owner boolean := coalesce(public.resource_role()='owner',false);
begin
  if not public.resource_can_manage_accounts() or enabled is null or new_role is null
    or new_role not in ('member','manager')
    or (target_affiliation is null and not is_owner)
    or (not is_owner and (new_role<>'member' or target_affiliation not in ('인턴','석사과정'))) then
    raise exception '권한이 없습니다';
  end if;
  select u.id into target from auth.users u
    where lower(u.email)=lower(trim(address)) and u.deleted_at is null and not coalesce(u.is_anonymous,false);
  if target is null or target=auth.uid() then raise exception '대상 계정을 확인하세요'; end if;
  -- Check both the requested assignment and the existing row under the upsert lock.
  insert into iras_private.resource_members as m(uid,role,active,affiliation)
    values (target,new_role,enabled,target_affiliation)
    on conflict (uid) do update set role=excluded.role, active=excluded.active,
      affiliation=coalesce(excluded.affiliation,m.affiliation)
    where m.role<>'owner' and (is_owner or
      (m.role='member' and m.affiliation in ('인턴','석사과정')));
  if not found then raise exception '변경할 수 없는 계정입니다'; end if;
end;
$$;

revoke all on function public.resource_affiliation(), public.resource_can_manage_accounts(),
  public.resource_can_edit_files(), public.resource_member_list(), public.resource_invite_allowed(text,text),
  public.resource_assign_member(text,text,boolean,text) from public,anon;
grant execute on function public.resource_affiliation(), public.resource_can_manage_accounts(),
  public.resource_can_edit_files(), public.resource_member_list(), public.resource_invite_allowed(text,text),
  public.resource_assign_member(text,text,boolean,text) to authenticated;
notify pgrst, 'reload schema';
commit;
