-- Apply after the live league, organizer aliases and resource affiliation migrations.
-- Keep the original single organizer and alias registration unchanged.
begin;
alter table iras_private.resource_members
  add column badminton boolean not null default false;

create function iras_private.league_can_organize() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from iras_private.organizers where uid = auth.uid())
    or exists (
      select 1 from iras_private.resource_members m join auth.users u on u.id=m.uid
      where m.uid=auth.uid() and m.badminton and m.active and public.resource_role() is not null
        and u.deleted_at is null and u.email_confirmed_at is not null and not coalesce(u.is_anonymous,false)
    )
$$;
revoke all on function iras_private.league_can_organize() from public,anon,authenticated;

create or replace function public.league_organizer_profile() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(
    (select jsonb_build_object('alias',login_alias) from iras_private.organizers where uid=auth.uid()),
    case when iras_private.league_can_organize() then jsonb_build_object('delegated',true) end
  )
$$;

-- Reuse the existing filtered list. A delegated account manager cannot see or edit grants.
create function public.resource_account_permissions()
returns table(uid uuid,email text,role text,active boolean,confirmed boolean,affiliation text,
  pending boolean,badminton boolean,original_organizer boolean)
language sql stable security definer set search_path = '' as $$
  select r.*,m.badminton,o.uid is not null
  from public.resource_member_list() r join iras_private.resource_members m on m.uid=r.uid
    left join iras_private.organizers o on o.uid=r.uid
  where public.resource_role()='owner' order by r.email
$$;

-- Apply the complete permissions form atomically. Never reactivate a suspended account here.
create function public.resource_update_permissions(
  target_uid uuid,address text,new_role text,target_affiliation text,
  allow_badminton boolean,previous_badminton boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if public.resource_role() is distinct from 'owner' or target_uid=auth.uid()
    or new_role is null or new_role not in ('member','manager')
    or target_affiliation not in ('인턴','석사과정','박사과정','교수','행정직원')
    or allow_badminton is null then raise exception '권한이 없습니다'; end if;
  update iras_private.resource_members as m
    set role=new_role,affiliation=coalesce(target_affiliation,m.affiliation),badminton=allow_badminton
    from auth.users u
    where m.uid=target_uid and u.id=m.uid and lower(u.email)=lower(trim(address))
      and m.role<>'owner' and u.deleted_at is null and not coalesce(u.is_anonymous,false)
      and m.badminton=previous_badminton
      and (not allow_badminton or m.badminton or
        (m.active and u.email_confirmed_at is not null and
         not exists (select 1 from iras_private.organizers where uid=m.uid)));
  if not found then raise exception '계정 상태 또는 권한이 변경되었습니다. 새로고침 후 다시 확인하세요.'; end if;
end $$;

revoke all on function public.resource_account_permissions(),
  public.resource_update_permissions(uuid,text,text,text,boolean,boolean) from public,anon;
grant execute on function public.resource_account_permissions(),
  public.resource_update_permissions(uuid,text,text,text,boolean,boolean) to authenticated;

create or replace function public.league_open(s jsonb, entry_code text) returns text
language plpgsql security definer set search_path='' as $$
declare mid text := s->>'id';
begin
  if not iras_private.league_can_organize() then raise exception '관리자 권한이 필요합니다'; end if;
  if mid is null or mid !~ '^meet-[a-zA-Z0-9-]{1,74}$' or entry_code is null or entry_code !~ '^[0-9a-f]{16}$'
    or octet_length(s::text)>120000 or jsonb_array_length(s->'matches') not between 1 and 21 then raise exception '모임 형식을 확인하세요'; end if;
  if exists(select 1 from iras_private.hosts where meeting=mid and owner_id=auth.uid()) then return mid; end if;
  insert into public.league_meetings(id,session) values(mid,s);
  insert into iras_private.hosts values(mid,auth.uid(),entry_code);
  return mid;
end $$;

create or replace function public.league_host_code(mid text) returns text language sql stable security definer set search_path='' as $$
  select code from iras_private.hosts where meeting=mid and owner_id=auth.uid() and iras_private.league_can_organize()
$$;

create or replace function public.league_score(mid text, game text, a integer, b integer, expected integer)
returns void language plpgsql security definer set search_path='' as $$
declare rowdata public.league_meetings; idx integer; m jsonb; hi integer:=greatest(a,b); lo integer:=least(a,b);
begin
  if exists(select 1 from iras_private.hosts where meeting=mid and owner_id=auth.uid()) then
    if not iras_private.league_can_organize() then raise exception '개설 권한을 확인하세요'; end if;
  elsif not exists(select 1 from iras_private.writers where meeting=mid and uid=auth.uid()) then
    raise exception '모임 코드를 입력하세요';
  end if;
  if a is null or b is null or lo<0 or not ((hi=21 and lo<=19) or (hi between 22 and 29 and hi-lo=2) or (hi=30 and lo in (28,29))) then raise exception '최종 점수를 확인하세요'; end if;
  select * into strict rowdata from public.league_meetings where id=mid for update;
  if rowdata.closed then raise exception '마감된 모임입니다'; end if;
  select (ord-1)::integer,v into strict idx,m from jsonb_array_elements(rowdata.session->'matches') with ordinality as x(v,ord) where v->>'id'=game;
  if expected is distinct from coalesce((m->>'version')::integer,0) then raise exception '다른 기기에서 변경했습니다. 최신 점수를 확인하고 다시 입력하세요'; end if;
  m:=m || jsonb_build_object('result',jsonb_build_array(a,b),'finished',true,'lineups',null,'events','[]'::jsonb,'version',expected+1);
  update public.league_meetings set session=jsonb_set(session,array['matches',idx::text],m),revision=revision+1 where id=mid;
end $$;

create or replace function public.league_close(mid text) returns void language plpgsql security definer set search_path='' as $$
begin
  if not iras_private.league_can_organize() or not exists(select 1 from iras_private.hosts where meeting=mid and owner_id=auth.uid()) then raise exception '개설자만 마감할 수 있습니다'; end if;
  perform 1 from public.league_meetings where id=mid for update;
  if exists(select 1 from public.league_meetings m,jsonb_array_elements(m.session->'matches') v where m.id=mid and (v->>'finished')::boolean is not true) then raise exception '모든 경기 결과를 입력하세요'; end if;
  update public.league_meetings set closed=true,revision=revision+1 where id=mid and not closed;
end $$;

create or replace function public.league_cancel(mid text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  is_closed boolean;
begin
  select m.closed into is_closed from public.league_meetings m
    join iras_private.hosts h on h.meeting = m.id
    where m.id = mid and h.owner_id = auth.uid() and iras_private.league_can_organize() for update of m, h;
  if not found then
    raise exception '진행 중인 모임의 개설자만 취소할 수 있습니다.';
  end if;
  if is_closed then
    raise exception '마감된 모임은 취소할 수 없습니다.';
  end if;
  delete from iras_private.writers where meeting = mid;
  delete from iras_private.hosts where meeting = mid;
  delete from public.league_meetings where id = mid;
end;
$$;

notify pgrst, 'reload schema';
commit;
