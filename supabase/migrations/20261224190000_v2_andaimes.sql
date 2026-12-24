-- V2 Andaimes: pedidos do site, locações, estoque e equipe do painel.
-- Tabelas no schema v2andaimes (fora da Data API); o site usa só as funções public.v2_*.

create schema v2andaimes;
revoke all on schema v2andaimes from public;
grant usage on schema v2andaimes to anon, authenticated, service_role;

create table v2andaimes.equipe (
  email     text primary key check (email = lower(trim(email)) and email like '%_@_%'),
  criado_em timestamptz not null default now()
);

create table v2andaimes.equipamentos (
  id        text primary key default replace(gen_random_uuid()::text, '-', ''),
  nome      text not null check (length(trim(nome)) between 2 and 80),
  descricao text not null default '' check (length(descricao) <= 200),
  unidade   text not null default 'un.' check (length(unidade) <= 20),
  total     int  check (total between 0 and 100000),     -- nulo = estoque ainda não informado
  no_site   boolean not null default false,
  ordem     int not null default 100,
  criado_em timestamptz not null default now()
);

create table v2andaimes.pedidos (
  id          uuid primary key default gen_random_uuid(),
  numero      int generated always as identity (start with 1001) unique,
  situacao    text not null default 'novo'
              check (situacao in ('novo','orcado','reservado','alugado','devolvido','perdido')),
  nome        text not null check (length(trim(nome)) between 2 and 80),
  telefone    text not null check (telefone ~ '^[0-9]{10,13}$'),
  bairro      text not null default '' check (length(bairro) <= 80),
  endereco    text not null default '' check (length(endereco) <= 200),
  entrega     boolean not null default true,
  altura      numeric(4,1) check (altura between 1 and 60),
  itens       jsonb not null default '[]' check (jsonb_typeof(itens) = 'array'),
  inicio      date,
  fim         date,
  valor       numeric(10,2) check (valor >= 0),
  pago        numeric(10,2) not null default 0 check (pago >= 0),
  mensagem    text not null default '' check (length(mensagem) <= 600),
  notas       text not null default '' check (length(notas) <= 2000),
  origem      text not null default 'site' check (length(origem) <= 60),
  criado_em   timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  check (fim >= inicio),
  check (situacao not in ('reservado','alugado') or (inicio is not null and fim is not null))
);
create index on v2andaimes.pedidos (criado_em desc);
create index on v2andaimes.pedidos (telefone, criado_em);

alter table v2andaimes.equipe       enable row level security;
alter table v2andaimes.equipamentos enable row level security;
alter table v2andaimes.pedidos      enable row level security;
revoke all on all tables in schema v2andaimes from anon, authenticated;
grant all on all tables in schema v2andaimes to service_role;

-- Entra no painel quem está na equipe com o e-mail confirmado
create function v2andaimes.eh_equipe()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from auth.users u join v2andaimes.equipe e on e.email = lower(u.email)
                 where u.id = (select auth.uid()) and u.email_confirmed_at is not null);
$$;
create function v2andaimes.exigir_equipe()
returns void language plpgsql stable security definer set search_path = '' as $$
begin
  if not v2andaimes.eh_equipe() then raise exception 'sem acesso' using errcode = '42501'; end if;
end $$;

-- Só guarda equipamento que existe, com quantidade válida
create function v2andaimes.limpar_itens(p jsonb)
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', e.id, 'nome', e.nome, 'qtd', x.qtd) order by e.ordem, e.nome), '[]')
  from (select i->>'id' id, sum(least((i->>'qtd')::int, 9999)) qtd
        from jsonb_array_elements(case when jsonb_typeof(p) = 'array' then p else '[]' end) i
        where i->>'qtd' ~ '^[0-9]{1,5}$' and (i->>'qtd')::int > 0
        group by 1) x
  join v2andaimes.equipamentos e on e.id = x.id;
$$;

create function v2andaimes.catalogo()
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', id, 'nome', nome, 'descricao', descricao, 'unidade', unidade)
                            order by ordem, nome), '[]')
  from v2andaimes.equipamentos where no_site;
$$;

-- Pedido vindo do site. Limites: 5 por telefone e 60 no total, por hora.
create function v2andaimes.enviar_pedido(p jsonb)
returns int language plpgsql security definer set search_path = '' as $$
declare
  tel text := regexp_replace(coalesce(p->>'telefone', ''), '\D', '', 'g');
  n int;
begin
  if length(p::text) > 6000 then raise exception 'pedido inválido' using errcode = '22023'; end if;
  perform pg_advisory_xact_lock(hashtext('v2andaimes.enviar_pedido'));
  if (select count(*) >= 60 or count(*) filter (where telefone = tel) >= 5
      from v2andaimes.pedidos where origem <> 'balcão' and criado_em > now() - interval '1 hour') then
    raise exception 'muitos pedidos' using errcode = '54000';
  end if;
  insert into v2andaimes.pedidos (nome, telefone, bairro, entrega, altura, itens, inicio, fim, mensagem, origem)
  values (trim(p->>'nome'), tel, trim(coalesce(p->>'bairro', '')), coalesce((p->>'entrega')::boolean, true),
          nullif(p->>'altura', '')::numeric, v2andaimes.limpar_itens(p->'itens'),
          nullif(p->>'inicio', '')::date, nullif(p->>'fim', '')::date, trim(coalesce(p->>'mensagem', '')),
          case when trim(coalesce(p->>'origem', '')) in ('', 'balcão') then 'site' else left(trim(p->>'origem'), 60) end)
  returning numero into n;
  return n;
end $$;

create function v2andaimes.painel()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform v2andaimes.exigir_equipe();
  return jsonb_build_object(
    'pedidos', (select coalesce(jsonb_agg(to_jsonb(p) order by p.criado_em desc), '[]')
                from (select * from v2andaimes.pedidos
                      where situacao in ('novo','orcado','reservado','alugado') or pago < valor
                         or criado_em > now() - interval '400 days') p),
    'equipamentos', (select coalesce(jsonb_agg(to_jsonb(e) order by e.ordem, e.nome), '[]') from v2andaimes.equipamentos e),
    'equipe', (select coalesce(jsonb_agg(email order by email), '[]') from v2andaimes.equipe));
end $$;

create function v2andaimes.salvar_pedido(p jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare r v2andaimes.pedidos;
begin
  perform v2andaimes.exigir_equipe();
  if nullif(p->>'id', '') is null then
    insert into v2andaimes.pedidos (nome, telefone, origem) values (
      trim(p->>'nome'), regexp_replace(coalesce(p->>'telefone', ''), '\D', '', 'g'), 'balcão') returning * into r;
  else
    select * into r from v2andaimes.pedidos where id = (p->>'id')::uuid for update;
    if not found then raise exception 'pedido não encontrado' using errcode = 'P0002'; end if;
  end if;
  update v2andaimes.pedidos set
    nome = trim(p->>'nome'), telefone = regexp_replace(coalesce(p->>'telefone', ''), '\D', '', 'g'),
    situacao = p->>'situacao', bairro = trim(coalesce(p->>'bairro', '')), endereco = trim(coalesce(p->>'endereco', '')),
    entrega = coalesce((p->>'entrega')::boolean, true), altura = nullif(p->>'altura', '')::numeric,
    itens = v2andaimes.limpar_itens(p->'itens'),
    inicio = nullif(p->>'inicio', '')::date, fim = nullif(p->>'fim', '')::date,
    valor = nullif(p->>'valor', '')::numeric, pago = coalesce(nullif(p->>'pago', '')::numeric, 0),
    notas = trim(coalesce(p->>'notas', '')), atualizado_em = now()
  where id = r.id returning * into r;
  return to_jsonb(r);
end $$;

create function v2andaimes.excluir_pedido(p_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform v2andaimes.exigir_equipe();
  delete from v2andaimes.pedidos where id = p_id;
end $$;

create function v2andaimes.salvar_equipamento(p jsonb)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform v2andaimes.exigir_equipe();
  if nullif(p->>'id', '') is null then
    insert into v2andaimes.equipamentos (nome, descricao, total, no_site)
    values (trim(p->>'nome'), trim(coalesce(p->>'descricao', '')), nullif(p->>'total', '')::int, coalesce((p->>'no_site')::boolean, false));
  else
    update v2andaimes.equipamentos set nome = trim(p->>'nome'), descricao = trim(coalesce(p->>'descricao', '')),
      total = nullif(p->>'total', '')::int, no_site = coalesce((p->>'no_site')::boolean, false)
    where id = p->>'id';
    if not found then raise exception 'equipamento não encontrado' using errcode = 'P0002'; end if;
  end if;
end $$;

create function v2andaimes.salvar_equipe(p_email text, p_entra boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare m text := lower(trim(p_email));
begin
  perform v2andaimes.exigir_equipe();
  if p_entra then insert into v2andaimes.equipe (email) values (m) on conflict do nothing;
  elsif m = (select lower(u.email) from auth.users u where u.id = (select auth.uid())) then
    raise exception 'não dá para remover o próprio acesso' using errcode = '22023';
  else delete from v2andaimes.equipe where email = m; end if;
end $$;

-- Funções que o site chama
create function public.v2_catalogo() returns jsonb language sql stable set search_path = '' as $$ select v2andaimes.catalogo() $$;
create function public.v2_enviar_pedido(p jsonb) returns int language sql volatile set search_path = '' as $$ select v2andaimes.enviar_pedido(p) $$;
create function public.v2_painel() returns jsonb language sql stable set search_path = '' as $$ select v2andaimes.painel() $$;
create function public.v2_salvar_pedido(p jsonb) returns jsonb language sql volatile set search_path = '' as $$ select v2andaimes.salvar_pedido(p) $$;
create function public.v2_excluir_pedido(p_id uuid) returns void language sql volatile set search_path = '' as $$ select v2andaimes.excluir_pedido(p_id) $$;
create function public.v2_salvar_equipamento(p jsonb) returns void language sql volatile set search_path = '' as $$ select v2andaimes.salvar_equipamento(p) $$;
create function public.v2_salvar_equipe(p_email text, p_entra boolean) returns void language sql volatile set search_path = '' as $$ select v2andaimes.salvar_equipe(p_email, p_entra) $$;

do $$
declare f regprocedure;
begin
  for f in select p.oid::regprocedure from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'v2andaimes' or (n.nspname = 'public' and p.proname like 'v2\_%') loop
    execute format('revoke all on function %s from public, anon, authenticated', f);
    execute format('grant execute on function %s to service_role', f);
  end loop;
  foreach f in array array['v2andaimes.catalogo()', 'v2andaimes.enviar_pedido(jsonb)',
      'public.v2_catalogo()', 'public.v2_enviar_pedido(jsonb)']::regprocedure[] loop
    execute format('grant execute on function %s to anon, authenticated', f);
  end loop;
  foreach f in array array['v2andaimes.painel()', 'v2andaimes.salvar_pedido(jsonb)', 'v2andaimes.excluir_pedido(uuid)',
      'v2andaimes.salvar_equipamento(jsonb)', 'v2andaimes.salvar_equipe(text,boolean)',
      'public.v2_painel()', 'public.v2_salvar_pedido(jsonb)', 'public.v2_excluir_pedido(uuid)',
      'public.v2_salvar_equipamento(jsonb)', 'public.v2_salvar_equipe(text,boolean)']::regprocedure[] loop
    execute format('grant execute on function %s to authenticated', f);
  end loop;
end $$;

-- Lista inicial. Só o andaime tubular e seus acessórios aparecem no site; o resto a equipe liga no painel.
insert into v2andaimes.equipamentos (id, nome, descricao, unidade, no_site, ordem) values
  ('painel',     'Painel de andaime tubular 1 x 1 m', 'Encaixa um sobre o outro. Cada metro de torre usa dois.', 'peças', true, 10),
  ('diagonal',   'Diagonal de travamento', 'Trava a torre e evita que ela saia do esquadro.', 'peças', true, 20),
  ('plataforma', 'Plataforma metálica', 'O piso onde a pessoa trabalha.', 'peças', true, 30),
  ('sapata',     'Sapata', 'Base para a torre que fica parada.', 'peças', true, 40),
  ('rodizio',    'Rodízio com trava', 'Rodas para mudar a torre de lugar em piso plano.', 'peças', true, 50),
  ('guardacorpo','Guarda-corpo', 'Proteção em volta da plataforma.', 'peças', true, 60),
  ('fachadeiro', 'Andaime fachadeiro', 'Para fachadas inteiras.', 'peças', false, 70),
  ('escora',     'Escora metálica', 'Para laje e viga.', 'peças', false, 80),
  ('betoneira',  'Betoneira', '', 'un.', false, 90);

-- Contas criadas pelo painel da V2 não entram nos outros produtos que usam o mesmo login.
-- Única mudança em relação à versão anterior da função: 'v2andaimes' na lista de exceções.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path to '' as $function$
declare requested_role text;
begin
  if coalesce(new.raw_user_meta_data->>'app','') in ('escala5x2','militar','v2andaimes') then
    return new;
  end if;
  requested_role:=coalesce(new.raw_app_meta_data->>'role','teacher');
  if requested_role not in ('manager','coordinator','teacher') then requested_role:='teacher'; end if;
  insert into public.users(id,email,name,role)
  values(new.id,new.email,coalesce(new.raw_user_meta_data->>'name','Novo Usuário'),requested_role)
  on conflict(id) do update set email=excluded.email,name=coalesce(excluded.name,public.users.name);
  -- JOS só para contas autorizadas (jair_os.tenant_allowlist); as demais ficam apenas no produto em que se cadastraram.
  perform jair_os.provision_tenant_if_allowed(new.id);
  return new;
end;
$function$;
