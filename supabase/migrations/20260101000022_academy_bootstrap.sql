-- Bootstrap automático da Academy: com o banco vazio, o próprio site carrega o conteúdo oficial (sem depender do botão do painel).
-- Segurança: só aceita o pacote oficial (md5 do jsonb canônico, gerado por scripts/academy/build-seed.ts) e só roda se não houver nenhum módulo.

-- Núcleo da importação, sem checagem de permissão (não exposto a clientes).
create or replace function public._academy_import_core(p jsonb, uid uuid) returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare m jsonb; l jsonb; r jsonb; q jsonb; c jsonb; mid uuid; lid uuid; nm int := 0; nl int := 0; nq int := 0; nc int := 0;
begin
  for m in select * from jsonb_array_elements(coalesce(p->'modules', '[]')) loop
    insert into public.academy_modules (id, slug, position, code, title, subtitle, description, objectives, level, est_minutes, completion_rule, pass_pct, exam_size, required, status, updated_by)
    values ((m->>'id')::uuid, m->>'slug', (m->>'position')::int, m->>'code', m->>'title', m->>'subtitle', m->>'description', array(select jsonb_array_elements_text(m->'objectives')), m->>'level',
      (m->>'est_minutes')::int, m->>'completion_rule', (m->>'pass_pct')::int, (m->>'exam_size')::int, (m->>'required')::boolean, m->>'status', uid)
    on conflict (slug) do update set position = excluded.position, code = excluded.code, title = excluded.title, subtitle = excluded.subtitle, description = excluded.description,
      objectives = excluded.objectives, level = excluded.level, est_minutes = excluded.est_minutes, completion_rule = excluded.completion_rule, pass_pct = excluded.pass_pct,
      exam_size = excluded.exam_size, required = excluded.required, status = excluded.status, updated_at = now(), updated_by = uid
    returning id into mid; nm := nm + 1;
    for l in select * from jsonb_array_elements(m->'lessons') loop
      insert into public.academy_lessons (id, module_id, slug, position, title, level, est_minutes, objective, intro, body, summary, glossary, exercises, lab_tags, required, status, updated_by)
      values ((l->>'id')::uuid, mid, l->>'slug', (l->>'position')::int, l->>'title', l->>'level', (l->>'est_minutes')::int, l->>'objective', l->>'intro', l->>'body', l->>'summary',
        l->'glossary', l->'exercises', array(select jsonb_array_elements_text(l->'lab_tags')), (l->>'required')::boolean, l->>'status', uid)
      on conflict (slug) do update set module_id = excluded.module_id, position = excluded.position, title = excluded.title, level = excluded.level, est_minutes = excluded.est_minutes,
        objective = excluded.objective, intro = excluded.intro, body = excluded.body, summary = excluded.summary, glossary = excluded.glossary, exercises = excluded.exercises,
        lab_tags = excluded.lab_tags, required = excluded.required, status = excluded.status, updated_at = now(), updated_by = uid;
      nl := nl + 1;
    end loop;
    delete from public.academy_resources where module_id = mid or lesson_id in (select id from public.academy_lessons where module_id = mid);
    for r in select * from jsonb_array_elements(m->'resources') loop
      insert into public.academy_resources (module_id, lesson_id, kind, title, channel, description, url, duration, verified_at, position)
      values (case when r->>'lesson' is null then mid end, (select id from public.academy_lessons where slug = r->>'lesson'), r->>'kind', r->>'title', r->>'channel', r->>'description',
        r->>'url', r->>'duration', (r->>'verified_at')::date, (r->>'position')::int);
    end loop;
  end loop;
  for q in select * from jsonb_array_elements(coalesce(p->'questions', '[]')) loop
    insert into public.academy_questions (id, module_id, lesson_id, scope, kind, prompt, options, answer, explanation, chart, difficulty, status)
    values ((q->>'id')::uuid, (select id from public.academy_modules where slug = q->>'module'), (select id from public.academy_lessons where slug = q->>'lesson'), q->>'scope', q->>'kind',
      q->>'prompt', q->'options', q->>'answer', q->>'explanation', case when jsonb_typeof(q->'chart') = 'object' then q->'chart' end, (q->>'difficulty')::smallint, 'published')
    on conflict (id) do update set kind = excluded.kind, prompt = excluded.prompt, options = excluded.options, answer = excluded.answer, explanation = excluded.explanation,
      chart = excluded.chart, difficulty = excluded.difficulty, status = 'published', updated_at = now();
    nq := nq + 1;
  end loop;
  for c in select * from jsonb_array_elements(coalesce(p->'labs', '[]')) loop
    insert into public.academy_lab_challenges (id, position, category, difficulty, kind, title, prompt, data, lesson_tags, status)
    values (c->>'id', (c->>'position')::int, c->>'category', c->>'difficulty', c->>'kind', c->>'title', c->>'prompt', c->'data', array(select jsonb_array_elements_text(c->'lesson_tags')), 'published')
    on conflict (id) do update set position = excluded.position, category = excluded.category, difficulty = excluded.difficulty, kind = excluded.kind, title = excluded.title,
      prompt = excluded.prompt, data = excluded.data, lesson_tags = excluded.lesson_tags, updated_at = now();
    insert into public.academy_lab_keys (challenge_id, key, reveal) values (c->>'id', c->'key', c->'reveal')
    on conflict (challenge_id) do update set key = excluded.key, reveal = excluded.reveal;
    nc := nc + 1;
  end loop;
  return jsonb_build_object('modules', nm, 'lessons', nl, 'questions', nq, 'labs', nc);
end $$;
revoke execute on function public._academy_import_core(jsonb, uuid) from public, anon, authenticated;

create or replace function public.admin_academy_import(p jsonb) returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare uid uuid := public._require_admin(); r jsonb;
begin
  r := public._academy_import_core(p, uid);
  perform public._audit(uid, 'academy.import', 'academy', null, r);
  return r;
end $$;
revoke execute on function public.admin_academy_import(jsonb) from public, anon;
grant execute on function public.admin_academy_import(jsonb) to authenticated;

create table if not exists public.academy_meta (k text primary key, v text not null);
alter table public.academy_meta enable row level security;
revoke all on public.academy_meta from anon, authenticated;
insert into public.academy_meta (k, v) values ('seed_md5', 'b70a00aba007f83235615c9d0d301cbc') on conflict (k) do update set v = excluded.v;

create or replace function public.academy_bootstrap(p jsonb) returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare r jsonb;
begin
  if exists (select 1 from public.academy_modules) then return jsonb_build_object('ok', false, 'error', 'not_empty'); end if;
  if md5(p::text) is distinct from (select v from public.academy_meta where k = 'seed_md5') then return jsonb_build_object('ok', false, 'error', 'invalid_payload'); end if;
  perform pg_advisory_xact_lock(hashtext('academy_bootstrap'));
  if exists (select 1 from public.academy_modules) then return jsonb_build_object('ok', false, 'error', 'not_empty'); end if;
  r := public._academy_import_core(p, null);
  perform public._audit(null, 'academy.bootstrap', 'academy', null, r);
  return jsonb_build_object('ok', true) || r;
end $$;
revoke execute on function public.academy_bootstrap(jsonb) from public;
grant execute on function public.academy_bootstrap(jsonb) to anon, authenticated;
