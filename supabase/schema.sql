create extension if not exists pgcrypto;

create table if not exists public.subjects (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) between 2 and 100),
  code text not null default '',
  color text not null default '#a5dcbd' check (color ~ '^#[0-9A-Fa-f]{6}$'),
  created_at timestamptz not null default now()
);

create table if not exists public.topics (
  id uuid primary key default gen_random_uuid(),
  subject_id uuid not null references public.subjects(id) on delete cascade,
  name text not null check (length(trim(name)) between 2 and 120),
  created_at timestamptz not null default now(),
  unique(subject_id, name)
);

create table if not exists public.questions (
  id uuid primary key default gen_random_uuid(),
  subject_id uuid not null references public.subjects(id) on delete cascade,
  topic_id uuid references public.topics(id) on delete set null,
  prompt text not null check (length(trim(prompt)) between 5 and 5000),
  options jsonb not null check (jsonb_typeof(options) = 'array' and jsonb_array_length(options) = 3),
  correct_index integer not null check (correct_index between 0 and 2),
  explanation text not null default '',
  created_at timestamptz not null default now()
);

create index if not exists questions_subject_idx on public.questions(subject_id);
create unique index if not exists questions_subject_prompt_uidx on public.questions(subject_id, prompt);
create index if not exists questions_topic_idx on public.questions(topic_id);
create index if not exists topics_subject_idx on public.topics(subject_id);

create or replace function public.check_question_topic() returns trigger
language plpgsql as $$
begin
  if new.topic_id is not null and not exists (
    select 1 from public.topics where id = new.topic_id and subject_id = new.subject_id
  ) then
    raise exception 'O tema deve pertencer à cadeira da pergunta';
  end if;
  return new;
end;
$$;

drop trigger if exists check_question_topic_trigger on public.questions;
create trigger check_question_topic_trigger before insert or update on public.questions
for each row execute function public.check_question_topic();

alter table public.subjects enable row level security;
alter table public.topics enable row level security;
alter table public.questions enable row level security;

grant select, insert, update, delete on public.subjects, public.topics, public.questions to anon;
create policy "Leitura pública de cadeiras" on public.subjects for select to anon using (true);
create policy "Criar cadeiras" on public.subjects for insert to anon with check (true);
create policy "Editar cadeiras" on public.subjects for update to anon using (true) with check (true);
create policy "Apagar cadeiras" on public.subjects for delete to anon using (true);
create policy "Leitura pública de temas" on public.topics for select to anon using (true);
create policy "Criar temas" on public.topics for insert to anon with check (true);
create policy "Editar temas" on public.topics for update to anon using (true) with check (true);
create policy "Apagar temas" on public.topics for delete to anon using (true);
create policy "Leitura pública de perguntas" on public.questions for select to anon using (true);
create policy "Criar perguntas" on public.questions for insert to anon with check (true);
create policy "Editar perguntas" on public.questions for update to anon using (true) with check (true);
create policy "Apagar perguntas" on public.questions for delete to anon using (true);
