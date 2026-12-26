-- =====================================================================
-- TRADEON ACADEMY — escola de mercado financeiro e trading (curso livre, com certificado privado de conclusão).
--  * Conteúdo (módulos, aulas, recursos, questões, desafios do Trading Lab) fica no banco e é editado pelo painel
--    administrativo SEM alterar o código. Escrita só por funções administrativas (security definer) com auditoria.
--  * Leitura do conteúdo publicado é pública (inclusive anônima); rascunhos só para administradores.
--  * Questões e gabaritos NUNCA são lidos pelo aluno: a prova é montada e corrigida no banco (academy_quiz_start/submit).
--  * Gabaritos e continuação dos gráficos do Trading Lab ficam em academy_lab_keys, sem nenhum privilégio de cliente.
--  * Progresso, tentativas, conquistas e certificados: o aluno só LÊ os próprios; tudo é gravado por funções que
--    validam as regras (tempo mínimo de leitura, nota mínima, pré-requisitos do certificado).
--  * Certificado: código único, sem UPDATE/DELETE pelo cliente; validação pública só pelo código exato.
-- =====================================================================

-- ---------- Conteúdo ----------
create table if not exists public.academy_modules (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9][a-z0-9-]{1,40}$'),
  position integer not null default 0,
  code text not null default '' check (char_length(code) <= 20),               -- ex.: "Módulo 01", "Bônus 09"
  title text not null check (char_length(title) between 2 and 160),
  subtitle text check (char_length(subtitle) <= 300),
  description text check (char_length(description) <= 6000),
  objectives text[] not null default '{}',
  level text not null default 'iniciante' check (level in ('iniciante','intermediario','avancado')),
  est_minutes integer not null default 0 check (est_minutes between 0 and 6000),
  completion_rule text check (char_length(completion_rule) <= 600),
  pass_pct integer not null default 70 check (pass_pct between 50 and 100),
  exam_size integer not null default 10 check (exam_size between 3 and 40),
  required boolean not null default true,
  status text not null default 'draft' check (status in ('draft','published','archived')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users(id) on delete set null
);
create index if not exists academy_modules_pos_idx on public.academy_modules (position);

create table if not exists public.academy_lessons (
  id uuid primary key default gen_random_uuid(),
  module_id uuid not null references public.academy_modules(id) on delete cascade,
  slug text not null unique check (slug ~ '^[a-z0-9][a-z0-9-]{1,60}$'),
  position integer not null default 0,
  title text not null check (char_length(title) between 2 and 200),
  level text not null default 'iniciante' check (level in ('iniciante','intermediario','avancado')),
  est_minutes integer not null default 5 check (est_minutes between 1 and 600),
  objective text check (char_length(objective) <= 1000),
  intro text check (char_length(intro) <= 4000),
  body text not null default '' check (char_length(body) <= 120000),          -- markdown da Academy (ver features/academy/Md.tsx)
  summary text check (char_length(summary) <= 6000),
  glossary jsonb not null default '[]'::jsonb check (jsonb_typeof(glossary) = 'array'),      -- [{term, def}]
  exercises jsonb not null default '[]'::jsonb check (jsonb_typeof(exercises) = 'array'),    -- [{q, hint, answer}]
  lab_tags text[] not null default '{}',                                       -- desafios do Trading Lab relacionados
  required boolean not null default true,
  status text not null default 'draft' check (status in ('draft','published','archived')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users(id) on delete set null
);
create index if not exists academy_lessons_mod_idx on public.academy_lessons (module_id, position);

-- Rascunho de uma aula JÁ publicada (o aluno continua vendo a versão publicada até o admin publicar o rascunho).
create table if not exists public.academy_lesson_drafts (
  lesson_id uuid primary key references public.academy_lessons(id) on delete cascade,
  data jsonb not null check (jsonb_typeof(data) = 'object'),
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users(id) on delete set null
);

-- Vídeos, links externos, imagens e pesquisas direcionadas de uma aula ou de um módulo.
create table if not exists public.academy_resources (
  id uuid primary key default gen_random_uuid(),
  module_id uuid references public.academy_modules(id) on delete cascade,
  lesson_id uuid references public.academy_lessons(id) on delete cascade,
  kind text not null check (kind in ('video','link','image','search')),
  title text not null check (char_length(title) between 2 and 300),
  channel text check (char_length(channel) <= 160),
  description text check (char_length(description) <= 1000),
  url text not null check (url ~ '^https://[^[:space:]]+$' and char_length(url) <= 600),
  duration text check (char_length(duration) <= 20),
  verified_at date,                                                             -- quando o link foi conferido
  position integer not null default 0,
  status text not null default 'published' check (status in ('draft','published','archived')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint academy_resources_owner check ((module_id is not null) <> (lesson_id is not null))
);
create index if not exists academy_resources_lesson_idx on public.academy_resources (lesson_id, position);
create index if not exists academy_resources_module_idx on public.academy_resources (module_id, position);

-- Banco de questões. options: [{id, text, why}] — "why" explica por que cada alternativa está certa ou errada.
create table if not exists public.academy_questions (
  id uuid primary key default gen_random_uuid(),
  module_id uuid references public.academy_modules(id) on delete cascade,
  lesson_id uuid references public.academy_lessons(id) on delete cascade,
  scope text not null check (scope in ('lesson','module','final')),
  kind text not null default 'mc' check (kind in ('mc','tf','chart','calc','scenario','structure')),
  prompt text not null check (char_length(prompt) between 5 and 2000),
  options jsonb not null check (jsonb_typeof(options) = 'array' and jsonb_array_length(options) between 2 and 6),
  answer text not null check (char_length(answer) between 1 and 8),
  explanation text not null check (char_length(explanation) between 5 and 3000),
  chart jsonb check (chart is null or jsonb_typeof(chart) = 'object'),
  difficulty smallint not null default 1 check (difficulty between 1 and 3),
  status text not null default 'published' check (status in ('draft','published','archived')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint academy_questions_answer_in_options check (jsonb_path_exists(options, '$[*] ? (@.id == $a)', jsonb_build_object('a', answer))),
  constraint academy_questions_ref check (
    (scope = 'lesson' and lesson_id is not null) or (scope = 'module' and module_id is not null) or scope = 'final')
);
create index if not exists academy_questions_lesson_idx on public.academy_questions (lesson_id) where status = 'published';
create index if not exists academy_questions_module_idx on public.academy_questions (module_id, scope) where status = 'published';

-- Trading Lab: desafios com gráficos demonstrativos. data = parte pública (candles visíveis, tarefas sem gabarito).
create table if not exists public.academy_lab_challenges (
  id text primary key check (id ~ '^[a-z0-9][a-z0-9-]{2,60}$'),
  position integer not null default 0,
  category text not null check (category in ('candles','tendencia','sr','estrutura','indicadores','smc','estrategia','risco','gestao','mindset')),
  difficulty text not null check (difficulty in ('iniciante','intermediario','avancado')),
  kind text not null check (kind in ('analysis','prediction','identify','trade','manage','scenario')),
  title text not null check (char_length(title) between 3 and 200),
  prompt text not null check (char_length(prompt) between 5 and 3000),
  data jsonb not null check (jsonb_typeof(data) = 'object'),
  lesson_tags text[] not null default '{}',
  status text not null default 'published' check (status in ('draft','published','archived')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists academy_lab_cat_idx on public.academy_lab_challenges (category, position);
-- Gabarito + continuação do gráfico (revelada só após a resposta). Sem nenhum privilégio para anon/authenticated.
create table if not exists public.academy_lab_keys (
  challenge_id text primary key references public.academy_lab_challenges(id) on delete cascade,
  key jsonb not null check (jsonb_typeof(key) = 'object'),
  reveal jsonb not null default '{}'::jsonb check (jsonb_typeof(reveal) = 'object')
);

-- ---------- Dados do aluno ----------
create table if not exists public.academy_user_progress (
  user_id uuid primary key references auth.users(id) on delete cascade,
  last_lesson_id uuid references public.academy_lessons(id) on delete set null,
  total_seconds integer not null default 0 check (total_seconds >= 0),
  study_days integer not null default 0 check (study_days >= 0),
  streak_days integer not null default 0 check (streak_days >= 0),
  best_streak integer not null default 0 check (best_streak >= 0),
  last_study_date date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.academy_lesson_progress (
  user_id uuid not null references auth.users(id) on delete cascade,
  lesson_id uuid not null references public.academy_lessons(id) on delete cascade,
  status text not null default 'started' check (status in ('started','completed')),
  seconds integer not null default 0 check (seconds >= 0),
  scroll_pct smallint not null default 0 check (scroll_pct between 0 and 100),
  started_at timestamptz not null default now(),
  completed_at timestamptz,
  updated_at timestamptz not null default now(),
  primary key (user_id, lesson_id),
  constraint academy_lp_done check ((status = 'completed') = (completed_at is not null))
);
create index if not exists academy_lp_user_idx on public.academy_lesson_progress (user_id, updated_at desc);

create table if not exists public.academy_quiz_attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  scope text not null check (scope in ('lesson','module','final')),
  module_id uuid references public.academy_modules(id) on delete cascade,
  lesson_id uuid references public.academy_lessons(id) on delete cascade,
  question_ids uuid[] not null,
  answers jsonb,
  correct integer, total integer not null,
  score_pct numeric(5,2), pass_pct integer not null,
  passed boolean,
  started_at timestamptz not null default now(),
  submitted_at timestamptz,
  constraint academy_qa_done check ((submitted_at is null) = (passed is null))
);
create index if not exists academy_qa_user_idx on public.academy_quiz_attempts (user_id, scope, started_at desc);

create table if not exists public.academy_lab_attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  challenge_id text not null references public.academy_lab_challenges(id) on delete cascade,
  answers jsonb not null,
  score numeric(6,2) not null, max_score numeric(6,2) not null check (max_score > 0),
  breakdown jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists academy_la_user_idx on public.academy_lab_attempts (user_id, created_at desc);

create table if not exists public.academy_achievements (
  user_id uuid not null references auth.users(id) on delete cascade,
  key text not null check (key ~ '^[a-z0-9_:-]{2,60}$'),
  earned_at timestamptz not null default now(),
  primary key (user_id, key)
);

create table if not exists public.academy_certificates (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^TA-[0-9A-F]{4}-[0-9A-F]{4}-[0-9A-F]{4}$'),
  user_id uuid not null references auth.users(id) on delete cascade,
  full_name text not null check (char_length(full_name) between 5 and 120),
  course text not null default 'Formação em Mercado Financeiro e Trading',
  hours numeric(6,1) not null check (hours > 0),
  completed_at date not null,
  issued_at timestamptz not null default now(),
  status text not null default 'valid' check (status in ('valid','revoked')),
  revoked_at timestamptz, revoked_reason text check (char_length(revoked_reason) <= 500),
  revoked_by uuid references auth.users(id) on delete set null,
  issued_by_admin uuid references auth.users(id) on delete set null,
  constraint academy_cert_revoked check ((status = 'revoked') = (revoked_at is not null))
);
create unique index if not exists academy_cert_one_valid on public.academy_certificates (user_id) where status = 'valid';

-- ---------- RLS ----------
-- am_admin() não é executável por anon; as políticas de leitura pública usam esta versão segura (falso para anônimos).
create or replace function public._academy_admin() returns boolean language sql stable security definer set search_path = public as $$
  select auth.uid() is not null and public.is_admin(auth.uid());
$$;
revoke execute on function public._academy_admin() from public;
grant execute on function public._academy_admin() to anon, authenticated;

alter table public.academy_modules enable row level security;
alter table public.academy_lessons enable row level security;
alter table public.academy_lesson_drafts enable row level security;
alter table public.academy_resources enable row level security;
alter table public.academy_questions enable row level security;
alter table public.academy_lab_challenges enable row level security;
alter table public.academy_lab_keys enable row level security;
alter table public.academy_user_progress enable row level security;
alter table public.academy_lesson_progress enable row level security;
alter table public.academy_quiz_attempts enable row level security;
alter table public.academy_lab_attempts enable row level security;
alter table public.academy_achievements enable row level security;
alter table public.academy_certificates enable row level security;

create policy "academy_modules_read" on public.academy_modules for select using (status = 'published' or public._academy_admin());
create policy "academy_lessons_read" on public.academy_lessons for select using (
  public._academy_admin() or (status = 'published' and exists (select 1 from public.academy_modules m where m.id = module_id and m.status = 'published')));
create policy "academy_drafts_admin" on public.academy_lesson_drafts for select using (public.am_admin());
create policy "academy_resources_read" on public.academy_resources for select using (status = 'published' or public._academy_admin());
create policy "academy_questions_admin" on public.academy_questions for select using (public.am_admin());
create policy "academy_lab_read" on public.academy_lab_challenges for select using (status = 'published' or public._academy_admin());
create policy "academy_up_own" on public.academy_user_progress for select using (auth.uid() = user_id or public.am_admin());
create policy "academy_lp_own" on public.academy_lesson_progress for select using (auth.uid() = user_id or public.am_admin());
create policy "academy_qa_own" on public.academy_quiz_attempts for select using (auth.uid() = user_id or public.am_admin());
create policy "academy_la_own" on public.academy_lab_attempts for select using (auth.uid() = user_id or public.am_admin());
create policy "academy_ach_own" on public.academy_achievements for select using (auth.uid() = user_id or public.am_admin());
create policy "academy_cert_own" on public.academy_certificates for select using (auth.uid() = user_id or public.am_admin());

-- Privilégios: cliente só lê (e só o que a RLS libera). Gabaritos do Lab: nada.
revoke all on public.academy_modules, public.academy_lessons, public.academy_lesson_drafts, public.academy_resources, public.academy_questions,
  public.academy_lab_challenges, public.academy_lab_keys, public.academy_user_progress, public.academy_lesson_progress, public.academy_quiz_attempts,
  public.academy_lab_attempts, public.academy_achievements, public.academy_certificates from anon, authenticated;
grant select on public.academy_modules, public.academy_lessons, public.academy_resources, public.academy_lab_challenges to anon, authenticated;
grant select on public.academy_lesson_drafts, public.academy_questions, public.academy_user_progress, public.academy_lesson_progress,
  public.academy_quiz_attempts, public.academy_lab_attempts, public.academy_achievements, public.academy_certificates to authenticated;

-- ---------- Funções internas ----------
create or replace function public._academy_uid() returns uuid language plpgsql stable security definer set search_path = public as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  return uid;
end $$;

create or replace function public._academy_award(p_uid uuid, p_key text) returns boolean language plpgsql volatile security definer set search_path = public as $$
declare n integer;
begin
  insert into public.academy_achievements (user_id, key) values (p_uid, p_key) on conflict do nothing;
  get diagnostics n = row_count; return n > 0;
end $$;

-- Sequência de estudos SEM punir um dia perdido: estudar com no máximo 1 dia de intervalo mantém a sequência.
create or replace function public._academy_study(p_uid uuid, p_seconds integer, p_lesson uuid) returns void language plpgsql volatile security definer set search_path = public as $$
declare r public.academy_user_progress; today date := (now() at time zone 'America/Sao_Paulo')::date; s integer;
begin
  insert into public.academy_user_progress (user_id) values (p_uid) on conflict do nothing;
  select * into r from public.academy_user_progress where user_id = p_uid for update;
  if r.last_study_date is null or r.last_study_date < today then
    s := case when r.last_study_date is not null and r.last_study_date >= today - 2 then r.streak_days + 1 else 1 end;
    update public.academy_user_progress set streak_days = s, best_streak = greatest(best_streak, s), study_days = study_days + 1, last_study_date = today where user_id = p_uid;
    if s >= 7 then perform public._academy_award(p_uid, 'streak_7'); end if;
    if s >= 30 then perform public._academy_award(p_uid, 'streak_30'); end if;
  end if;
  update public.academy_user_progress set total_seconds = total_seconds + greatest(p_seconds, 0), last_lesson_id = coalesce(p_lesson, last_lesson_id), updated_at = now() where user_id = p_uid;
end $$;

-- Lições obrigatórias publicadas (de módulos obrigatórios publicados).
create or replace function public._academy_required_lessons() returns setof uuid language sql stable security definer set search_path = public as $$
  select l.id from public.academy_lessons l join public.academy_modules m on m.id = l.module_id
  where l.status = 'published' and l.required and m.status = 'published' and m.required;
$$;

-- ---------- Progresso de aula ----------
-- Batimento enquanto a aula está aberta e visível (o cliente manda no máx. 1 a cada 15 s; o banco limita a 120 s por chamada).
create or replace function public.academy_touch_lesson(p_lesson uuid, p_seconds integer default 0, p_scroll integer default 0) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare uid uuid := public._academy_uid(); sec integer := least(greatest(coalesce(p_seconds, 0), 0), 120); lp public.academy_lesson_progress;
begin
  if not exists (select 1 from public.academy_lessons l join public.academy_modules m on m.id = l.module_id where l.id = p_lesson and l.status = 'published' and m.status = 'published') then
    raise exception 'not_found' using errcode = 'P0002'; end if;
  insert into public.academy_lesson_progress (user_id, lesson_id, seconds, scroll_pct) values (uid, p_lesson, sec, least(greatest(coalesce(p_scroll,0),0),100))
  on conflict (user_id, lesson_id) do update set seconds = public.academy_lesson_progress.seconds + sec,
    scroll_pct = greatest(public.academy_lesson_progress.scroll_pct, least(greatest(coalesce(p_scroll,0),0),100)), updated_at = now()
  returning * into lp;
  perform public._academy_study(uid, sec, p_lesson);
  return jsonb_build_object('status', lp.status, 'seconds', lp.seconds, 'scroll', lp.scroll_pct);
end $$;

-- Concluir aula: exige um tempo mínimo de leitura (30% do tempo estimado, entre 30 s e 3 min).
create or replace function public.academy_complete_lesson(p_lesson uuid) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare uid uuid := public._academy_uid(); est integer; lp public.academy_lesson_progress; need integer; n integer; new_ach text[] := '{}';
begin
  select l.est_minutes into est from public.academy_lessons l join public.academy_modules m on m.id = l.module_id where l.id = p_lesson and l.status = 'published' and m.status = 'published';
  if est is null then raise exception 'not_found' using errcode = 'P0002'; end if;
  select * into lp from public.academy_lesson_progress where user_id = uid and lesson_id = p_lesson for update;
  need := least(greatest((est * 60 * 0.3)::integer, 30), 180);
  if lp.user_id is null or lp.seconds < need then
    return jsonb_build_object('ok', false, 'error', 'min_time', 'need_seconds', need, 'seconds', coalesce(lp.seconds, 0)); end if;
  if lp.status <> 'completed' then
    update public.academy_lesson_progress set status = 'completed', completed_at = now(), updated_at = now() where user_id = uid and lesson_id = p_lesson;
    select count(*) into n from public.academy_lesson_progress where user_id = uid and status = 'completed';
    if public._academy_award(uid, 'first_lesson') then new_ach := new_ach || 'first_lesson'::text; end if;
    if n >= 10 and public._academy_award(uid, 'lessons_10') then new_ach := new_ach || 'lessons_10'::text; end if;
    if n >= 50 and public._academy_award(uid, 'lessons_50') then new_ach := new_ach || 'lessons_50'::text; end if;
    if n >= 100 and public._academy_award(uid, 'lessons_100') then new_ach := new_ach || 'lessons_100'::text; end if;
  end if;
  return jsonb_build_object('ok', true, 'achievements', to_jsonb(new_ach));
end $$;

-- ---------- Avaliações ----------
-- Monta a prova no banco (sem gabarito). Escopos: lesson (revisão da aula), module (avaliação do módulo), final (avaliação geral).
-- Prioriza questões que o aluno NÃO viu na última tentativa do mesmo escopo.
create or replace function public.academy_quiz_start(p_scope text, p_ref uuid default null) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare uid uuid := public._academy_uid(); m public.academy_modules; l public.academy_lessons; ids uuid[]; last_ids uuid[]; sz integer; pp integer := 70; aid uuid;
  pending integer;
begin
  if (select count(*) from public.academy_quiz_attempts where user_id = uid and started_at > now() - interval '1 hour') >= 40 then
    raise exception 'rate_limited' using errcode = '54000'; end if;
  if p_scope = 'lesson' then
    select * into l from public.academy_lessons where id = p_ref and status = 'published';
    if l.id is null then raise exception 'not_found' using errcode = 'P0002'; end if;
    select array_agg(id order by random()) into ids from (select id from public.academy_questions where lesson_id = l.id and scope = 'lesson' and status = 'published' order by random() limit 8) q;
  elsif p_scope = 'module' then
    select * into m from public.academy_modules where id = p_ref and status = 'published';
    if m.id is null then raise exception 'not_found' using errcode = 'P0002'; end if;
    pp := m.pass_pct; sz := m.exam_size;
    select question_ids into last_ids from public.academy_quiz_attempts where user_id = uid and scope = 'module' and module_id = m.id order by started_at desc limit 1;
    select array_agg(id order by random()) into ids from (
      select q.id from public.academy_questions q left join public.academy_lessons ql on ql.id = q.lesson_id
      where q.status = 'published' and ((q.scope = 'module' and q.module_id = m.id) or (q.scope = 'lesson' and ql.module_id = m.id and ql.status = 'published'))
      order by (q.id = any(coalesce(last_ids, '{}'))), (q.scope <> 'module'), random() limit sz) q;
  elsif p_scope = 'final' then
    select count(*) into pending from public._academy_required_lessons() r(id)
      where not exists (select 1 from public.academy_lesson_progress p where p.user_id = uid and p.lesson_id = r.id and p.status = 'completed');
    if pending > 0 then return jsonb_build_object('ok', false, 'error', 'lessons_pending', 'pending', pending); end if;
    select count(*) into pending from public.academy_modules mm where mm.status = 'published' and mm.required
      and not exists (select 1 from public.academy_quiz_attempts a where a.user_id = uid and a.scope = 'module' and a.module_id = mm.id and a.passed);
    if pending > 0 then return jsonb_build_object('ok', false, 'error', 'modules_pending', 'pending', pending); end if;
    select question_ids into last_ids from public.academy_quiz_attempts where user_id = uid and scope = 'final' order by started_at desc limit 1;
    select array_agg(id order by random()) into ids from (
      select q.id from public.academy_questions q left join public.academy_modules qm on qm.id = q.module_id
      where q.status = 'published' and (q.scope = 'final' or (q.scope = 'module' and qm.status = 'published' and qm.required))
      order by (q.id = any(coalesce(last_ids, '{}'))), random() limit 30) q;
  else raise exception 'invalid_scope' using errcode = '22023'; end if;
  if ids is null or array_length(ids, 1) is null then return jsonb_build_object('ok', false, 'error', 'no_questions'); end if;
  insert into public.academy_quiz_attempts (user_id, scope, module_id, lesson_id, question_ids, total, pass_pct)
  values (uid, p_scope, m.id, l.id, ids, array_length(ids, 1), pp) returning id into aid;
  return jsonb_build_object('ok', true, 'attempt_id', aid, 'pass_pct', pp, 'questions', (
    select jsonb_agg(jsonb_build_object('id', q.id, 'kind', q.kind, 'prompt', q.prompt, 'chart', q.chart,
      'options', (select jsonb_agg(jsonb_build_object('id', o->>'id', 'text', o->>'text')) from jsonb_array_elements(q.options) o)) order by array_position(ids, q.id))
    from public.academy_questions q where q.id = any(ids)));
end $$;

-- Corrige no banco e devolve a correção comentada (por que cada alternativa está certa ou errada).
create or replace function public.academy_quiz_submit(p_attempt uuid, p_answers jsonb) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare uid uuid := public._academy_uid(); a public.academy_quiz_attempts; ok integer; pct numeric; pass boolean; review jsonb; new_ach text[] := '{}'; slug text;
begin
  select * into a from public.academy_quiz_attempts where id = p_attempt and user_id = uid for update;
  if a.id is null then raise exception 'not_found' using errcode = 'P0002'; end if;
  if a.submitted_at is not null then raise exception 'already_submitted' using errcode = '22023'; end if;
  if a.started_at < now() - interval '3 hours' then raise exception 'expired' using errcode = '22023'; end if;
  if jsonb_typeof(p_answers) <> 'object' then raise exception 'invalid_answers' using errcode = '22023'; end if;
  select count(*) filter (where p_answers->>q.id::text = q.answer),
         jsonb_agg(jsonb_build_object('id', q.id, 'prompt', q.prompt, 'kind', q.kind, 'chart', q.chart, 'chosen', p_answers->>q.id::text, 'answer', q.answer,
           'correct', coalesce(p_answers->>q.id::text = q.answer, false), 'explanation', q.explanation, 'options', q.options) order by array_position(a.question_ids, q.id))
    into ok, review from public.academy_questions q where q.id = any(a.question_ids);
  pct := round(ok * 100.0 / a.total, 2); pass := pct >= a.pass_pct;
  update public.academy_quiz_attempts set answers = p_answers, correct = ok, score_pct = pct, passed = pass, submitted_at = now() where id = a.id;
  if pass and a.scope = 'module' then
    select m.slug into slug from public.academy_modules m where m.id = a.module_id;
    if public._academy_award(uid, 'module:' || slug) then new_ach := new_ach || ('module:' || slug); end if;
  elsif pass and a.scope = 'final' then
    if public._academy_award(uid, 'final_exam') then new_ach := new_ach || 'final_exam'::text; end if;
  end if;
  if pct = 100 and a.total >= 5 and public._academy_award(uid, 'perfect_score') then new_ach := new_ach || 'perfect_score'::text; end if;
  return jsonb_build_object('ok', true, 'correct', ok, 'total', a.total, 'score_pct', pct, 'pass_pct', a.pass_pct, 'passed', pass, 'review', review, 'achievements', to_jsonb(new_ach));
end $$;

-- ---------- Trading Lab ----------
-- Tarefas avaliadas (key.tasks[]): choice | multi | zone | level | candle | trade. Ver docs/ACADEMY.md.
create or replace function public._lab_num(j jsonb) returns numeric language plpgsql immutable as $$
begin return case when jsonb_typeof(j) = 'number' then (j #>> '{}')::numeric when jsonb_typeof(j) = 'string' and (j #>> '{}') ~ '^-?[0-9]+(\.[0-9]+)?$' then (j #>> '{}')::numeric else null end; end $$;

-- Simula a operação candle a candle na continuação revelada. Regra conservadora: se stop e alvo cabem no mesmo candle, conta o stop.
create or replace function public._lab_sim(p_side text, p_entry numeric, p_stop numeric, p_tp numeric, p_candles jsonb, out result text, out r numeric, out bars integer, out filled boolean)
language plpgsql immutable as $$
declare c jsonb; h numeric; lo numeric; i integer := 0; risk numeric := abs(p_entry - p_stop);
begin
  result := 'aberta'; r := 0; bars := 0; filled := false;
  for c in select * from jsonb_array_elements(coalesce(p_candles, '[]'::jsonb)) loop
    i := i + 1; h := (c->>'h')::numeric; lo := (c->>'l')::numeric;
    if not filled then
      if lo <= p_entry and h >= p_entry then filled := true; else continue; end if;
    end if;
    if p_side = 'long' then
      if lo <= p_stop then result := 'stop'; r := -1; bars := i; return; end if;
      if h >= p_tp then result := 'alvo'; r := round((p_tp - p_entry) / risk, 2); bars := i; return; end if;
    else
      if h >= p_stop then result := 'stop'; r := -1; bars := i; return; end if;
      if lo <= p_tp then result := 'alvo'; r := round((p_entry - p_tp) / risk, 2); bars := i; return; end if;
    end if;
  end loop;
  if not filled then result := 'nao_executada'; end if;
  bars := i;
end $$;

create or replace function public.academy_lab_submit(p_id text, p_answers jsonb) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare uid uuid := public._academy_uid(); ch public.academy_lab_challenges; k public.academy_lab_keys; t jsonb; ans jsonb; pts numeric; got numeric;
  total numeric := 0; score numeric := 0; bd jsonb := '[]'::jsonb; lo numeric; hi numeric; alo numeric; ahi numeric; inter numeric; uni numeric; v numeric;
  side text; e numeric; s numeric; tp numeric; rr numeric; rk numeric; cap numeric; lev numeric; sim record; trade jsonb := null; notes jsonb; nlab integer; new_ach text[] := '{}';
  okc integer; badc integer; needc integer;
begin
  select * into ch from public.academy_lab_challenges where id = p_id and status = 'published';
  if ch.id is null then raise exception 'not_found' using errcode = 'P0002'; end if;
  if jsonb_typeof(p_answers) <> 'object' or length(p_answers::text) > 20000 then raise exception 'invalid_answers' using errcode = '22023'; end if;
  if (select count(*) from public.academy_lab_attempts where user_id = uid and created_at > now() - interval '1 hour') >= 120 then raise exception 'rate_limited' using errcode = '54000'; end if;
  select * into k from public.academy_lab_keys where challenge_id = p_id;
  for t in select * from jsonb_array_elements(coalesce(k.key->'tasks', '[]'::jsonb)) loop
    ans := p_answers->(t->>'id'); pts := coalesce((t->>'points')::numeric, 1); got := 0; notes := '[]'::jsonb;
    if t->>'type' = 'choice' then
      if ans #>> '{}' = t->>'correct' then got := pts; end if;
    elsif t->>'type' = 'multi' then
      select count(*) filter (where x = any(select jsonb_array_elements_text(t->'correct'))), count(*) filter (where not (x = any(select jsonb_array_elements_text(t->'correct'))))
        into okc, badc from (select jsonb_array_elements_text(case when jsonb_typeof(ans) = 'array' then ans else '[]'::jsonb end) x) z;
      needc := greatest(jsonb_array_length(t->'correct'), 1);
      got := round(pts * greatest(okc - badc, 0)::numeric / needc, 2);
    elsif t->>'type' = 'zone' then
      lo := (t->>'lo')::numeric; hi := (t->>'hi')::numeric; alo := public._lab_num(ans->'lo'); ahi := public._lab_num(ans->'hi');
      if alo is not null and ahi is not null then
        if alo > ahi then v := alo; alo := ahi; ahi := v; end if;
        inter := greatest(0, least(hi, ahi) - greatest(lo, alo)); uni := greatest(hi, ahi) - least(lo, alo);
        if uni > 0 and inter / uni >= 0.35 then got := pts; elsif uni > 0 and inter / uni >= 0.12 then got := round(pts / 2, 2); end if;
      end if;
    elsif t->>'type' = 'level' then
      v := public._lab_num(ans);
      if v is not null then
        if abs(v - (t->>'price')::numeric) <= (t->>'tol')::numeric then got := pts;
        elsif abs(v - (t->>'price')::numeric) <= 2 * (t->>'tol')::numeric then got := round(pts / 2, 2); end if;
      end if;
    elsif t->>'type' = 'range' then
      v := public._lab_num(ans);
      if v is not null and v >= (t->>'min')::numeric and v <= (t->>'max')::numeric then got := pts; end if;
    elsif t->>'type' = 'text' then
      if jsonb_typeof(ans) = 'string' and char_length(btrim(ans #>> '{}')) >= coalesce((t->>'min_chars')::int, 1) then got := pts; end if;
    elsif t->>'type' = 'candle' then
      v := public._lab_num(ans);
      if v is not null and exists (select 1 from jsonb_array_elements_text(t->'idx') x where abs(x::numeric - v) <= coalesce((t->>'tol')::numeric, 0)) then got := pts; end if;
    elsif t->>'type' = 'trade' then
      side := ans->>'side'; e := public._lab_num(ans->'entry'); s := public._lab_num(ans->'stop'); tp := public._lab_num(ans->'tp');
      rk := coalesce(public._lab_num(ans->'risk_pct'), 1); cap := coalesce(public._lab_num(ans->'capital'), 1000); lev := greatest(coalesce(public._lab_num(ans->'leverage'), 1), 1);
      if side in ('long','short') and e > 0 and s > 0 and tp > 0 and ((side = 'long' and s < e and tp > e) or (side = 'short' and s > e and tp < e)) then
        rr := round(abs(tp - e) / abs(e - s), 2);
        -- critérios: direção coerente com o contexto, stop além da invalidação, R:R mínimo, risco por operação, entrada na região planejada
        if side = any(select jsonb_array_elements_text(t->'sides')) then got := got + 1; notes := notes || '"side_ok"'; else notes := notes || '"side_bad"'; end if;
        if (side = 'long' and s < (t->>'invalidation')::numeric) or (side = 'short' and s > (t->>'invalidation')::numeric) then got := got + 2; notes := notes || '"stop_ok"'; else notes := notes || '"stop_bad"'; end if;
        if rr >= coalesce((t->>'min_rr')::numeric, 1.5) then got := got + 2; notes := notes || '"rr_ok"'; else notes := notes || '"rr_bad"'; end if;
        if rk > 0 and rk <= coalesce((t->>'max_risk')::numeric, 2) then got := got + 2; notes := notes || '"risk_ok"'; else notes := notes || '"risk_bad"'; end if;
        if t ? 'entry_lo' and e between (t->>'entry_lo')::numeric and (t->>'entry_hi')::numeric then got := got + 1; notes := notes || '"entry_ok"'; elsif t ? 'entry_lo' then notes := notes || '"entry_bad"'; else got := got + 1; end if;
        got := round(pts * got / 8, 2);
        select * into sim from public._lab_sim(side, e, s, tp, k.reveal->'candles');
        trade := jsonb_build_object('rr', rr, 'result', sim.result, 'r', sim.r, 'bars', sim.bars, 'filled', sim.filled,
          'risk_money', round(cap * rk / 100, 2), 'qty', round(cap * rk / 100 / abs(e - s), 6), 'notional', round(cap * rk / 100 / abs(e - s) * e, 2),
          'margin', round(cap * rk / 100 / abs(e - s) * e / lev, 2), 'pnl', round(sim.r * cap * rk / 100, 2), 'margin_exceeds', (cap * rk / 100 / abs(e - s) * e / lev) > cap);
      else notes := notes || '"invalid_levels"'; end if;
    end if;
    total := total + pts; score := score + got;
    bd := bd || jsonb_build_object('id', t->>'id', 'type', t->>'type', 'points', pts, 'got', got, 'answer', ans, 'notes', notes,
      'expected', t - 'points' - 'id' - 'type' - 'explain', 'explain', t->>'explain');
  end loop;
  if total = 0 then total := 1; end if;
  insert into public.academy_lab_attempts (user_id, challenge_id, answers, score, max_score, breakdown) values (uid, p_id, p_answers, score, total, bd);
  select count(distinct challenge_id) into nlab from public.academy_lab_attempts where user_id = uid;
  if public._academy_award(uid, 'lab_first') then new_ach := new_ach || 'lab_first'::text; end if;
  if nlab >= 10 and public._academy_award(uid, 'lab_10') then new_ach := new_ach || 'lab_10'::text; end if;
  if nlab >= 25 and public._academy_award(uid, 'lab_25') then new_ach := new_ach || 'lab_25'::text; end if;
  perform public._academy_study(uid, 0, null);
  return jsonb_build_object('ok', true, 'score', score, 'max', total, 'pct', round(score * 100 / total, 1), 'breakdown', bd, 'trade', trade,
    'reveal', k.reveal, 'debrief', k.key->>'debrief', 'achievements', to_jsonb(new_ach));
end $$;

-- ---------- Certificado ----------
-- Requisitos do certificado (mesma regra usada pela interface para mostrar o que falta).
create or replace function public.academy_requirements() returns jsonb language plpgsql stable security definer set search_path = public as $$
declare uid uuid := public._academy_uid(); req integer; done integer; mods integer; mods_ok integer; fin boolean; lab_need integer; lab_done integer; lab_avg numeric; cert jsonb;
begin
  select count(*) into req from public._academy_required_lessons();
  select count(*) into done from public._academy_required_lessons() r(id) join public.academy_lesson_progress p on p.lesson_id = r.id and p.user_id = uid and p.status = 'completed';
  select count(*) into mods from public.academy_modules where status = 'published' and required;
  select count(*) into mods_ok from public.academy_modules mm where mm.status = 'published' and mm.required and exists (select 1 from public.academy_quiz_attempts a where a.user_id = uid and a.scope = 'module' and a.module_id = mm.id and a.passed);
  select exists (select 1 from public.academy_quiz_attempts where user_id = uid and scope = 'final' and passed) into fin;
  select least(8, count(*)) into lab_need from public.academy_lab_challenges where status = 'published';
  select count(*), coalesce(round(avg(best) * 100, 1), 0) into lab_done, lab_avg from (
    select max(score / max_score) best from public.academy_lab_attempts where user_id = uid group by challenge_id) b;
  select to_jsonb(c) - 'user_id' - 'revoked_by' - 'issued_by_admin' into cert from public.academy_certificates c where c.user_id = uid and c.status = 'valid';
  return jsonb_build_object('lessons_required', req, 'lessons_done', done, 'modules_required', mods, 'modules_passed', mods_ok, 'final_passed', fin,
    'lab_required', lab_need, 'lab_done', least(lab_done, lab_need), 'lab_avg_pct', lab_avg, 'lab_min_avg_pct', 60,
    'eligible', req > 0 and done >= req and mods_ok >= mods and fin and lab_done >= lab_need and (lab_need = 0 or lab_avg >= 60), 'certificate', cert);
end $$;

create or replace function public.academy_issue_certificate(p_full_name text) returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare uid uuid := public._academy_uid(); rq jsonb := public.academy_requirements(); nm text := regexp_replace(btrim(coalesce(p_full_name, '')), '\s+', ' ', 'g');
  hrs numeric; v_code text; c public.academy_certificates;
begin
  if rq->'certificate' is not null and rq->>'certificate' <> 'null' then return jsonb_build_object('ok', true, 'code', rq->'certificate'->>'code', 'existing', true); end if;
  if not (rq->>'eligible')::boolean then return jsonb_build_object('ok', false, 'error', 'not_eligible', 'requirements', rq); end if;
  if char_length(nm) < 5 or char_length(nm) > 120 or nm !~ '^[[:alpha:]][[:alpha:] ''.-]+[[:alpha:].]$' or nm !~ ' ' then
    return jsonb_build_object('ok', false, 'error', 'invalid_name'); end if;
  -- Carga horária efetivamente concluída: tempo estimado das aulas obrigatórias concluídas + 1 h de avaliações e Trading Lab.
  select round(sum(l.est_minutes) / 60.0 + 1, 1) into hrs from public.academy_lessons l
    join public.academy_lesson_progress p on p.lesson_id = l.id and p.user_id = uid and p.status = 'completed' where l.id in (select * from public._academy_required_lessons());
  loop
    v_code := 'TA-' || substr(upper(md5(gen_random_uuid()::text)), 1, 4) || '-' || substr(upper(md5(gen_random_uuid()::text)), 1, 4) || '-' || substr(upper(md5(gen_random_uuid()::text)), 1, 4);
    exit when not exists (select 1 from public.academy_certificates x where x.code = v_code);
  end loop;
  insert into public.academy_certificates (code, user_id, full_name, hours, completed_at)
  values (v_code, uid, nm, greatest(coalesce(hrs, 1), 1), (now() at time zone 'America/Sao_Paulo')::date) returning * into c;
  perform public._academy_award(uid, 'certified');
  return jsonb_build_object('ok', true, 'code', c.code, 'existing', false);
end $$;

-- Validação pública (QR Code): só pelo código exato; devolve apenas o necessário para conferir.
create or replace function public.academy_verify_certificate(p_code text) returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce((select jsonb_build_object('found', true, 'valid', c.status = 'valid', 'status', c.status, 'code', c.code, 'full_name', c.full_name,
      'course', c.course, 'hours', c.hours, 'completed_at', c.completed_at, 'issued_at', c.issued_at, 'revoked_at', c.revoked_at)
    from public.academy_certificates c where c.code = upper(btrim(p_code)) and upper(btrim(p_code)) ~ '^TA-[0-9A-F]{4}-[0-9A-F]{4}-[0-9A-F]{4}$'), jsonb_build_object('found', false));
$$;

-- ---------- Administração ----------
create or replace function public.admin_academy_save_module(p jsonb) returns uuid language plpgsql volatile security definer set search_path = public as $$
declare uid uuid := public._require_admin(); mid uuid := nullif(p->>'id','')::uuid;
begin
  if mid is null then
    insert into public.academy_modules (slug, position, code, title, subtitle, description, objectives, level, est_minutes, completion_rule, pass_pct, exam_size, required, status, updated_by)
    values (p->>'slug', coalesce((p->>'position')::int, (select coalesce(max(position),0)+1 from public.academy_modules)), coalesce(p->>'code',''), p->>'title', nullif(p->>'subtitle',''), nullif(p->>'description',''),
      coalesce(array(select jsonb_array_elements_text(p->'objectives')), '{}'), coalesce(p->>'level','iniciante'), coalesce((p->>'est_minutes')::int, 0), nullif(p->>'completion_rule',''),
      coalesce((p->>'pass_pct')::int, 70), coalesce((p->>'exam_size')::int, 10), coalesce((p->>'required')::boolean, true), coalesce(p->>'status','draft'), uid)
    returning id into mid;
  else
    update public.academy_modules set slug = coalesce(p->>'slug', slug), code = coalesce(p->>'code', code), title = coalesce(p->>'title', title), subtitle = nullif(p->>'subtitle',''),
      description = nullif(p->>'description',''), objectives = coalesce(array(select jsonb_array_elements_text(p->'objectives')), objectives), level = coalesce(p->>'level', level),
      est_minutes = coalesce((p->>'est_minutes')::int, est_minutes), completion_rule = nullif(p->>'completion_rule',''), pass_pct = coalesce((p->>'pass_pct')::int, pass_pct),
      exam_size = coalesce((p->>'exam_size')::int, exam_size), required = coalesce((p->>'required')::boolean, required), status = coalesce(p->>'status', status), updated_at = now(), updated_by = uid
    where id = mid;
    if not found then raise exception 'not_found' using errcode = 'P0002'; end if;
  end if;
  perform public._audit(uid, 'academy.module.save', 'academy_module', mid::text, p - 'description');
  return mid;
end $$;

-- Salva a aula. p_publish=false em aula já publicada grava um RASCUNHO (o aluno segue vendo a versão publicada).
create or replace function public.admin_academy_save_lesson(p jsonb, p_publish boolean default false) returns uuid language plpgsql volatile security definer set search_path = public as $$
declare uid uuid := public._require_admin(); lid uuid := nullif(p->>'id','')::uuid; st text;
begin
  if lid is not null then select status into st from public.academy_lessons where id = lid for update; if st is null then raise exception 'not_found' using errcode = 'P0002'; end if; end if;
  if lid is not null and st = 'published' and not p_publish then
    insert into public.academy_lesson_drafts (lesson_id, data, updated_by) values (lid, p, uid)
    on conflict (lesson_id) do update set data = excluded.data, updated_at = now(), updated_by = uid;
    perform public._audit(uid, 'academy.lesson.draft', 'academy_lesson', lid::text, jsonb_build_object('title', p->>'title'));
    return lid;
  end if;
  if lid is null then
    insert into public.academy_lessons (module_id, slug, position, title, status, updated_by)
    values ((p->>'module_id')::uuid, p->>'slug', coalesce((p->>'position')::int, (select coalesce(max(position),0)+1 from public.academy_lessons where module_id = (p->>'module_id')::uuid)), p->>'title', 'draft', uid)
    returning id into lid;
  end if;
  update public.academy_lessons set
    module_id = coalesce((p->>'module_id')::uuid, module_id), slug = coalesce(p->>'slug', slug), title = coalesce(p->>'title', title), level = coalesce(p->>'level', level),
    est_minutes = coalesce((p->>'est_minutes')::int, est_minutes), objective = coalesce(p->>'objective', objective), intro = coalesce(p->>'intro', intro), body = coalesce(p->>'body', body),
    summary = coalesce(p->>'summary', summary), glossary = coalesce(p->'glossary', glossary), exercises = coalesce(p->'exercises', exercises),
    lab_tags = coalesce(array(select jsonb_array_elements_text(p->'lab_tags')), lab_tags), required = coalesce((p->>'required')::boolean, required),
    status = case when p_publish then 'published' else status end, updated_at = now(), updated_by = uid
  where id = lid;
  if p_publish then delete from public.academy_lesson_drafts where lesson_id = lid; end if;
  perform public._audit(uid, case when p_publish then 'academy.lesson.publish' else 'academy.lesson.save' end, 'academy_lesson', lid::text, jsonb_build_object('title', p->>'title'));
  return lid;
end $$;

create or replace function public.admin_academy_discard_draft(p_lesson uuid) returns void language plpgsql volatile security definer set search_path = public as $$
declare uid uuid := public._require_admin();
begin delete from public.academy_lesson_drafts where lesson_id = p_lesson; perform public._audit(uid, 'academy.lesson.discard_draft', 'academy_lesson', p_lesson::text, null); end $$;

create or replace function public.admin_academy_set_status(p_kind text, p_id text, p_status text) returns void language plpgsql volatile security definer set search_path = public as $$
declare uid uuid := public._require_admin();
begin
  if p_status not in ('draft','published','archived') then raise exception 'invalid_status' using errcode = '22023'; end if;
  if p_kind = 'module' then update public.academy_modules set status = p_status, updated_at = now(), updated_by = uid where id = p_id::uuid;
  elsif p_kind = 'lesson' then update public.academy_lessons set status = p_status, updated_at = now(), updated_by = uid where id = p_id::uuid;
  elsif p_kind = 'question' then update public.academy_questions set status = p_status, updated_at = now() where id = p_id::uuid;
  elsif p_kind = 'resource' then update public.academy_resources set status = p_status, updated_at = now() where id = p_id::uuid;
  elsif p_kind = 'lab' then update public.academy_lab_challenges set status = p_status, updated_at = now() where id = p_id;
  else raise exception 'invalid_kind' using errcode = '22023'; end if;
  if not found then raise exception 'not_found' using errcode = 'P0002'; end if;
  perform public._audit(uid, 'academy.' || p_kind || '.status', 'academy_' || p_kind, p_id, jsonb_build_object('status', p_status));
end $$;

create or replace function public.admin_academy_reorder(p_kind text, p_ids uuid[]) returns void language plpgsql volatile security definer set search_path = public as $$
declare uid uuid := public._require_admin(); i integer;
begin
  for i in 1 .. coalesce(array_length(p_ids, 1), 0) loop
    if p_kind = 'module' then update public.academy_modules set position = i, updated_at = now() where id = p_ids[i];
    elsif p_kind = 'lesson' then update public.academy_lessons set position = i, updated_at = now() where id = p_ids[i];
    elsif p_kind = 'resource' then update public.academy_resources set position = i, updated_at = now() where id = p_ids[i];
    else raise exception 'invalid_kind' using errcode = '22023'; end if;
  end loop;
  perform public._audit(uid, 'academy.' || p_kind || '.reorder', 'academy_' || p_kind, null, to_jsonb(p_ids));
end $$;

create or replace function public.admin_academy_save_question(p jsonb) returns uuid language plpgsql volatile security definer set search_path = public as $$
declare uid uuid := public._require_admin(); qid uuid := nullif(p->>'id','')::uuid;
begin
  if qid is null then
    insert into public.academy_questions (module_id, lesson_id, scope, kind, prompt, options, answer, explanation, chart, difficulty, status)
    values (nullif(p->>'module_id','')::uuid, nullif(p->>'lesson_id','')::uuid, p->>'scope', coalesce(p->>'kind','mc'), p->>'prompt', p->'options', p->>'answer', p->>'explanation',
      case when jsonb_typeof(p->'chart') = 'object' then p->'chart' end, coalesce((p->>'difficulty')::smallint, 1), coalesce(p->>'status','published'))
    returning id into qid;
  else
    update public.academy_questions set module_id = nullif(p->>'module_id','')::uuid, lesson_id = nullif(p->>'lesson_id','')::uuid, scope = p->>'scope', kind = coalesce(p->>'kind', kind),
      prompt = p->>'prompt', options = p->'options', answer = p->>'answer', explanation = p->>'explanation', chart = case when jsonb_typeof(p->'chart') = 'object' then p->'chart' end,
      difficulty = coalesce((p->>'difficulty')::smallint, difficulty), status = coalesce(p->>'status', status), updated_at = now()
    where id = qid;
    if not found then raise exception 'not_found' using errcode = 'P0002'; end if;
  end if;
  perform public._audit(uid, 'academy.question.save', 'academy_question', qid::text, jsonb_build_object('scope', p->>'scope'));
  return qid;
end $$;

create or replace function public.admin_academy_save_resource(p jsonb) returns uuid language plpgsql volatile security definer set search_path = public as $$
declare uid uuid := public._require_admin(); rid uuid := nullif(p->>'id','')::uuid;
begin
  if rid is null then
    insert into public.academy_resources (module_id, lesson_id, kind, title, channel, description, url, duration, verified_at, position, status)
    values (nullif(p->>'module_id','')::uuid, nullif(p->>'lesson_id','')::uuid, p->>'kind', p->>'title', nullif(p->>'channel',''), nullif(p->>'description',''), p->>'url',
      nullif(p->>'duration',''), nullif(p->>'verified_at','')::date, coalesce((p->>'position')::int, 0), coalesce(p->>'status','published'))
    returning id into rid;
  else
    update public.academy_resources set kind = p->>'kind', title = p->>'title', channel = nullif(p->>'channel',''), description = nullif(p->>'description',''), url = p->>'url',
      duration = nullif(p->>'duration',''), verified_at = nullif(p->>'verified_at','')::date, status = coalesce(p->>'status', status), updated_at = now()
    where id = rid;
    if not found then raise exception 'not_found' using errcode = 'P0002'; end if;
  end if;
  perform public._audit(uid, 'academy.resource.save', 'academy_resource', rid::text, jsonb_build_object('url', p->>'url'));
  return rid;
end $$;

create or replace function public.admin_academy_overview() returns jsonb language plpgsql stable security definer set search_path = public as $$
declare uid uuid := public._require_admin();
begin
  return jsonb_build_object(
    'students', (select count(*) from public.academy_user_progress),
    'active_7d', (select count(*) from public.academy_user_progress where updated_at > now() - interval '7 days'),
    'lessons_completed', (select count(*) from public.academy_lesson_progress where status = 'completed'),
    'hours', (select round(coalesce(sum(total_seconds), 0) / 3600.0, 1) from public.academy_user_progress),
    'attempts', (select count(*) from public.academy_quiz_attempts where submitted_at is not null),
    'pass_rate', (select round(avg(case when passed then 100 else 0 end), 1) from public.academy_quiz_attempts where submitted_at is not null and scope <> 'lesson'),
    'lab_attempts', (select count(*) from public.academy_lab_attempts),
    'certificates', (select count(*) from public.academy_certificates where status = 'valid'),
    'modules', (select jsonb_agg(jsonb_build_object('id', m.id, 'title', m.title, 'code', m.code, 'status', m.status,
        'lessons', (select count(*) from public.academy_lessons l where l.module_id = m.id and l.status = 'published'),
        'passed', (select count(distinct a.user_id) from public.academy_quiz_attempts a where a.module_id = m.id and a.scope = 'module' and a.passed),
        'avg_score', (select round(avg(a.score_pct), 1) from public.academy_quiz_attempts a where a.module_id = m.id and a.scope = 'module' and a.submitted_at is not null)) order by m.position)
      from public.academy_modules m));
end $$;

create or replace function public.admin_academy_students(p_search text default null, p_limit integer default 50, p_offset integer default 0)
returns table (user_id uuid, email text, name text, lessons_done bigint, modules_passed bigint, final_passed boolean, lab_done bigint, hours numeric, last_active timestamptz, certificate text, cert_status text)
language plpgsql stable security definer set search_path = public as $$
declare uid uuid := public._require_admin();
begin
  return query select u.id, u.email::text, pr.name::text,
    (select count(*) from public.academy_lesson_progress p where p.user_id = u.id and p.status = 'completed'),
    (select count(distinct a.module_id) from public.academy_quiz_attempts a where a.user_id = u.id and a.scope = 'module' and a.passed),
    exists (select 1 from public.academy_quiz_attempts a where a.user_id = u.id and a.scope = 'final' and a.passed),
    (select count(distinct la.challenge_id) from public.academy_lab_attempts la where la.user_id = u.id),
    round(up.total_seconds / 3600.0, 1), up.updated_at,
    (select c.code from public.academy_certificates c where c.user_id = u.id order by c.issued_at desc limit 1),
    (select c.status from public.academy_certificates c where c.user_id = u.id order by c.issued_at desc limit 1)
  from public.academy_user_progress up join auth.users u on u.id = up.user_id left join public.profiles pr on pr.id = u.id
  where p_search is null or u.email ilike '%' || p_search || '%' or pr.name ilike '%' || p_search || '%'
  order by up.updated_at desc limit least(greatest(p_limit, 1), 200) offset greatest(p_offset, 0);
end $$;

create or replace function public.admin_academy_certificates(p_limit integer default 100) returns setof public.academy_certificates language plpgsql stable security definer set search_path = public as $$
declare uid uuid := public._require_admin();
begin return query select * from public.academy_certificates order by issued_at desc limit least(greatest(p_limit, 1), 500); end $$;

create or replace function public.admin_academy_revoke_certificate(p_code text, p_reason text) returns void language plpgsql volatile security definer set search_path = public as $$
declare uid uuid := public._require_admin();
begin
  if char_length(btrim(coalesce(p_reason, ''))) < 5 then raise exception 'reason_required' using errcode = '22023'; end if;
  update public.academy_certificates set status = 'revoked', revoked_at = now(), revoked_reason = left(btrim(p_reason), 500), revoked_by = uid where code = upper(p_code) and status = 'valid';
  if not found then raise exception 'not_found' using errcode = 'P0002'; end if;
  perform public._audit(uid, 'academy.certificate.revoke', 'academy_certificate', upper(p_code), jsonb_build_object('reason', p_reason));
end $$;

-- Emissão manual (casos excepcionais, ex.: correção de nome). Fica marcada com o administrador que emitiu e auditada.
create or replace function public.admin_academy_issue_certificate(p_user uuid, p_full_name text, p_hours numeric) returns text language plpgsql volatile security definer set search_path = public as $$
declare uid uuid := public._require_admin(); v_code text; nm text := regexp_replace(btrim(coalesce(p_full_name, '')), '\s+', ' ', 'g');
begin
  if char_length(nm) < 5 or p_hours is null or p_hours <= 0 or p_hours > 999 then raise exception 'invalid_input' using errcode = '22023'; end if;
  if exists (select 1 from public.academy_certificates where user_id = p_user and status = 'valid') then raise exception 'already_certified' using errcode = '23505'; end if;
  v_code := 'TA-' || substr(upper(md5(gen_random_uuid()::text)), 1, 4) || '-' || substr(upper(md5(gen_random_uuid()::text)), 1, 4) || '-' || substr(upper(md5(gen_random_uuid()::text)), 1, 4);
  insert into public.academy_certificates (code, user_id, full_name, hours, completed_at, issued_by_admin) values (v_code, p_user, nm, round(p_hours, 1), (now() at time zone 'America/Sao_Paulo')::date, uid);
  perform public._academy_award(p_user, 'certified');
  perform public._audit(uid, 'academy.certificate.issue', 'academy_certificate', v_code, jsonb_build_object('user', p_user, 'hours', p_hours));
  return v_code;
end $$;

-- ---------- Permissões de execução ----------
revoke execute on function public._academy_uid(), public._academy_award(uuid, text), public._academy_study(uuid, integer, uuid), public._academy_required_lessons(),
  public._lab_num(jsonb), public._lab_sim(text, numeric, numeric, numeric, jsonb) from public, anon, authenticated;
revoke execute on function public.academy_touch_lesson(uuid, integer, integer), public.academy_complete_lesson(uuid), public.academy_quiz_start(text, uuid),
  public.academy_quiz_submit(uuid, jsonb), public.academy_lab_submit(text, jsonb), public.academy_requirements(), public.academy_issue_certificate(text),
  public.academy_verify_certificate(text),
  public.admin_academy_save_module(jsonb), public.admin_academy_save_lesson(jsonb, boolean), public.admin_academy_discard_draft(uuid), public.admin_academy_set_status(text, text, text),
  public.admin_academy_reorder(text, uuid[]), public.admin_academy_save_question(jsonb), public.admin_academy_save_resource(jsonb), public.admin_academy_overview(),
  public.admin_academy_students(text, integer, integer), public.admin_academy_certificates(integer), public.admin_academy_revoke_certificate(text, text),
  public.admin_academy_issue_certificate(uuid, text, numeric) from public, anon;
grant execute on function public.academy_touch_lesson(uuid, integer, integer), public.academy_complete_lesson(uuid), public.academy_quiz_start(text, uuid),
  public.academy_quiz_submit(uuid, jsonb), public.academy_lab_submit(text, jsonb), public.academy_requirements(), public.academy_issue_certificate(text),
  public.admin_academy_save_module(jsonb), public.admin_academy_save_lesson(jsonb, boolean), public.admin_academy_discard_draft(uuid), public.admin_academy_set_status(text, text, text),
  public.admin_academy_reorder(text, uuid[]), public.admin_academy_save_question(jsonb), public.admin_academy_save_resource(jsonb), public.admin_academy_overview(),
  public.admin_academy_students(text, integer, integer), public.admin_academy_certificates(integer), public.admin_academy_revoke_certificate(text, text),
  public.admin_academy_issue_certificate(uuid, text, numeric) to authenticated;
grant execute on function public.academy_verify_certificate(text) to anon, authenticated;
