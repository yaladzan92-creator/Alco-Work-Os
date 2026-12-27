create table public.work (
 owner uuid not null default auth.uid() references auth.users(id) on delete cascade,
 id uuid not null, kind text not null, parent uuid, data jsonb not null,
 rev int not null default 1,
 expected text generated always as (case kind when 'Proyek' then 'Area' when 'Milestone' then 'Proyek' when 'Tugas' then 'Proyek' when 'Sesi' then 'Tugas' end) stored,
 primary key(owner,id), unique(owner,id,kind),
 check ((kind='Area' and parent is null) or (kind in ('Proyek','Milestone','Tugas','Sesi') and parent is not null)),
 foreign key(owner,parent,expected) references public.work(owner,id,kind) on delete cascade
);
create unique index one_active on public.work(owner) where kind='Sesi' and data->>'end' is null;
create index children on public.work(owner,parent);
alter table public.work enable row level security;
revoke all on public.work from public,anon,authenticated;
grant select,insert,update,delete on public.work to authenticated;
create policy own on public.work for all to authenticated using(owner=auth.uid()) with check(owner=auth.uid());
