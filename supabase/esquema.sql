-- QueDor no Supabase (versão de teste).
-- Os dados da clínica ficam num documento JSON só (tabela estado), lido e gravado pela equipe logada.
-- O paciente (sem login) nunca lê esse documento: usa as funções paciente_entrar, pedido_por_token e
-- paciente_responder, que devolvem só o que é dele. As respostas dele vão para a fila "entradas"; o app da
-- equipe confere, pontua e guarda no documento quando alguém da equipe abre o sistema.

-- Quem é da equipe: usuário do Supabase Auth com app_metadata.quedor = true (só dá para marcar pelo SQL).
create or replace function public.eh_equipe() returns boolean
language sql stable as $$
  select coalesce((auth.jwt() -> 'app_metadata' ->> 'quedor')::boolean, false)
$$;

create table if not exists public.estado (
  id int primary key default 1 check (id = 1),
  dados jsonb not null,
  atualizado_em timestamptz not null default now()
);
alter table public.estado enable row level security;
drop policy if exists "equipe lê" on public.estado;
drop policy if exists "equipe grava" on public.estado;
create policy "equipe lê" on public.estado for select to authenticated using (public.eh_equipe());
create policy "equipe grava" on public.estado for update to authenticated using (public.eh_equipe()) with check (public.eh_equipe());
grant select, update on public.estado to authenticated;

create table if not exists public.entradas (
  id uuid primary key default gen_random_uuid(),
  token text not null,
  questionario_id text not null,
  respostas jsonb not null,
  criado_em timestamptz not null default now(),
  unique (token, questionario_id)
);
alter table public.entradas enable row level security;
drop policy if exists "equipe lê entradas" on public.entradas;
drop policy if exists "equipe apaga entradas" on public.entradas;
create policy "equipe lê entradas" on public.entradas for select to authenticated using (public.eh_equipe());
create policy "equipe apaga entradas" on public.entradas for delete to authenticated using (public.eh_equipe());
grant select, delete on public.entradas to authenticated;

create or replace function public._dig(t text) returns text
language sql immutable as $$ select regexp_replace(coalesce(t, ''), '\D', '', 'g') $$;

-- Estado reduzido para o paciente: só ele, os links dele (o que já está na fila aparece como respondido),
-- os questionários da clínica e os textos.
create or replace function public._reduzido(d jsonb, pac jsonb, peds jsonb) returns jsonb
language sql stable set search_path = public as $$
  select jsonb_build_object(
    'profissionais', '[]'::jsonb, 'senhas', '{}'::jsonb, 'respostas', '[]'::jsonb,
    'pacientes', jsonb_build_array(pac),
    'questionarios', coalesce(d -> 'questionarios', '[]'::jsonb),
    'textos', coalesce(d -> 'textos', '{}'::jsonb),
    'termo', coalesce(d -> 'termo', to_jsonb(''::text)),
    'pedidos', coalesce((
      select jsonb_agg(jsonb_set(p, '{itens}', (
        select coalesce(jsonb_agg(
          case when not (i ? 'respostaId') and exists (
            select 1 from entradas e where e.token = p ->> 'token' and e.questionario_id = i ->> 'questionarioId')
          then i || '{"respostaId": "enviada"}'::jsonb else i end), '[]'::jsonb)
        from jsonb_array_elements(p -> 'itens') i)))
      from jsonb_array_elements(peds) p), '[]'::jsonb)
  )
$$;

create or replace function public.paciente_entrar(p_cpf text, p_nascimento text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare d jsonb; pac jsonb;
begin
  if length(_dig(p_cpf)) <> 11 then return null; end if;
  select dados into d from estado where id = 1;
  select p into pac from jsonb_array_elements(d -> 'pacientes') p
   where _dig(p ->> 'cpf') = _dig(p_cpf) and p ->> 'nascimento' = p_nascimento limit 1;
  if pac is null then return null; end if;
  return _reduzido(d,
    jsonb_build_object('id', pac -> 'id', 'nome', pac -> 'nome', 'cpf', pac -> 'cpf', 'nascimento', pac -> 'nascimento'),
    coalesce((select jsonb_agg(x) from jsonb_array_elements(d -> 'pedidos') x where x ->> 'pacienteId' = pac ->> 'id'), '[]'::jsonb));
end $$;

create or replace function public.pedido_por_token(p_token text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare d jsonb; ped jsonb; pac jsonb;
begin
  select dados into d from estado where id = 1;
  select x into ped from jsonb_array_elements(d -> 'pedidos') x where x ->> 'token' = p_token limit 1;
  if ped is null then return null; end if;
  select p into pac from jsonb_array_elements(d -> 'pacientes') p where p ->> 'id' = ped ->> 'pacienteId' limit 1;
  return _reduzido(d, jsonb_build_object('id', ped -> 'pacienteId', 'nome', coalesce(pac -> 'nome', '""'::jsonb)), jsonb_build_array(ped));
end $$;

create or replace function public.paciente_responder(p_token text, p_questionario text, p_respostas jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare d jsonb; ped jsonb;
begin
  if jsonb_typeof(p_respostas) <> 'object' or length(p_respostas::text) > 100000 then
    raise exception 'Respostas inválidas.';
  end if;
  select dados into d from estado where id = 1;
  select x into ped from jsonb_array_elements(d -> 'pedidos') x where x ->> 'token' = p_token limit 1;
  if ped is null or (ped ->> 'expiraEm')::timestamptz < now() then
    raise exception 'Este link não aceita mais respostas.';
  end if;
  if not exists (select 1 from jsonb_array_elements(ped -> 'itens') i
                 where i ->> 'questionarioId' = p_questionario and not (i ? 'respostaId')) then
    raise exception 'Questionário não pertence a este link ou já foi respondido.';
  end if;
  insert into entradas (token, questionario_id, respostas) values (p_token, p_questionario, p_respostas);
exception when unique_violation then
  raise exception 'Este questionário já foi respondido.';
end $$;

revoke all on function public._dig(text), public._reduzido(jsonb, jsonb, jsonb) from public, anon, authenticated;
revoke all on function public.paciente_entrar(text, text), public.pedido_por_token(text),
  public.paciente_responder(text, text, jsonb) from public;
grant execute on function public.paciente_entrar(text, text), public.pedido_por_token(text),
  public.paciente_responder(text, text, jsonb) to anon, authenticated;
grant execute on function public.eh_equipe() to authenticated;

-- Documento inicial: a equipe de teste (os logins são criados no Supabase Auth com os mesmos e-mails).
insert into public.estado (id, dados) values (1, jsonb_build_object(
  'profissionais', jsonb_build_array(
    jsonb_build_object('id', 'leonardo', 'nome', 'Leonardo', 'cpf', '529.982.247-25', 'email', 'leonardo@quedor.app',
      'telefone', '', 'cep', '', 'endereco', '', 'cidade', '', 'uf', '', 'conselho', '', 'admin', true),
    jsonb_build_object('id', 'felipe', 'nome', 'Felipe', 'cpf', '111.444.777-35', 'email', 'felipe@quedor.app',
      'telefone', '', 'cep', '', 'endereco', '', 'cidade', '', 'uf', '', 'conselho', '', 'admin', true)),
  'senhas', '{}'::jsonb, 'pacientes', '[]'::jsonb, 'questionarios', '[]'::jsonb, 'pedidos', '[]'::jsonb,
  'respostas', '[]'::jsonb, 'textos', '{}'::jsonb,
  'termo', 'Ao continuar, você concorda que suas respostas sejam guardadas e usadas pela clínica somente para o seu acompanhamento clínico, conforme a Lei Geral de Proteção de Dados (LGPD, Lei 13.709/2018). Você pode pedir acesso, correção ou exclusão dos seus dados a qualquer momento.'
)) on conflict (id) do nothing;
