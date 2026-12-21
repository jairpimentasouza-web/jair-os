-- Vendas da plataforma militar pela Kiwify: planos, assinaturas, aviso de pagamento e painel da equipe.
-- A Kiwify cobra (Pix, cartão, boleto); o banco só recebe o aviso assinado e libera o acesso.
-- As vendas nascem FECHADAS: a equipe preenche os dados, confere e abre pelo painel.

-- 1) Assinaturas: a versão anterior previa o Stripe e nunca foi usada
do $$ begin
  if exists (select 1 from militar.assinaturas) then raise exception 'militar.assinaturas tem dados; migrar antes'; end if;
end $$;
drop table militar.assinaturas;
create table militar.assinaturas (
  id             uuid primary key default gen_random_uuid(),
  referencia     text not null unique,         -- id da assinatura na Kiwify, ou cortesia:<e-mail>
  aluno_id       uuid references militar.alunos(id) on delete set null,  -- nulo = casa pelo e-mail
  email          text not null check (email = lower(trim(email)) and email <> ''),
  plano          text not null,
  status         text not null check (status in ('active','past_due','canceled','refunded')),
  periodo_fim    timestamptz not null,
  ultimo_pedido  text,
  criado_em      timestamptz not null default now(),
  atualizado_em  timestamptz not null default now()
);
create index on militar.assinaturas (aluno_id);
create index on militar.assinaturas (email);
alter table militar.assinaturas enable row level security;
revoke all on militar.assinaturas from anon, authenticated;
grant all on militar.assinaturas to service_role;

-- Código que viaja no link de compra e liga o pagamento à conta, mesmo com outro e-mail no checkout
alter table militar.alunos add column codigo_compra uuid not null default gen_random_uuid() unique;

-- 2) Planos e dados de venda
create table militar.planos (
  id             text primary key,
  nome           text not null,
  frequencia     text not null unique,          -- Subscription.plan.frequency da Kiwify
  meses          int  not null check (meses > 0),
  preco_centavos int  check (preco_centavos >= 500),
  checkout_url   text check (checkout_url ~ '^https://pay\.kiwify\.com\.br/[A-Za-z0-9]+$'),
  ativo          boolean not null default false,
  check (not ativo or (preco_centavos is not null and checkout_url is not null))
);
insert into militar.planos (id, nome, frequencia, meses) values
  ('mensal', 'Mensal', 'monthly', 1), ('semestral', 'Semestral', 'semi-annually', 6), ('anual', 'Anual', 'annually', 12);

create table militar.venda_config (
  unico          boolean primary key default true check (unico),
  aberta         boolean not null default false,
  produto_id     text,                          -- só vendas deste produto liberam acesso
  vendedor_nome      text,                      -- identificação exigida pelo Decreto 7.962/2013
  vendedor_documento text,
  vendedor_endereco  text,
  contato_email      text
);
insert into militar.venda_config default values;

-- Avisos recebidos. Guarda só o necessário: nada de CPF, telefone ou cartão.
create table militar.kiwify_eventos (
  id          bigint generated always as identity primary key,
  chave       text not null unique,             -- pedido + tipo do evento: descarta repetidos
  tipo        text not null,
  produto_id  text,
  email       text,
  aplicado    boolean not null default false,
  nota        text not null,
  recebido_em timestamptz not null default now()
);
alter table militar.planos enable row level security;
alter table militar.venda_config enable row level security;
alter table militar.kiwify_eventos enable row level security;
revoke all on militar.planos, militar.venda_config, militar.kiwify_eventos from anon, authenticated;
grant all on militar.planos, militar.venda_config, militar.kiwify_eventos to service_role;

-- 3) Acesso. Conta e compra se ligam pelo código do link ou pelo e-mail confirmado.
--    3 dias de folga na renovação: a Kiwify ainda tenta cobrar depois do vencimento.
create function militar.vale(p_status text, p_fim timestamptz)
returns boolean language sql stable set search_path = '' as $$
  select case when p_status in ('active','past_due') then p_fim + interval '3 days' > now()
              when p_status = 'canceled' then p_fim > now() else false end;
$$;
create function militar.minha_assinatura()
returns militar.assinaturas language sql stable security definer set search_path = '' as $$
  select a.* from militar.assinaturas a
  where a.aluno_id = (select auth.uid())
     or (a.aluno_id is null and a.email = (select lower(u.email) from auth.users u
                                            where u.id = (select auth.uid()) and u.email_confirmed_at is not null))
  order by militar.vale(a.status, a.periodo_fim) desc, a.periodo_fim desc limit 1;
$$;

create or replace function militar.assinante_ativo()
returns boolean language sql stable security definer set search_path = '' as $$
  select militar.eh_equipe() or coalesce((select militar.vale(a.status, a.periodo_fim) from militar.minha_assinatura() a), false);
$$;

create or replace function militar.excluir_meus_dados()
returns void language plpgsql volatile security definer set search_path = '' as $$
begin
  if exists (select 1 from militar.minha_assinatura() a where a.status in ('active','past_due') and militar.vale(a.status, a.periodo_fim)
             and a.referencia not like 'cortesia:%') then
    raise exception 'cancele a assinatura antes de excluir os dados' using errcode = '22023';
  end if;
  delete from militar.alunos where id = (select auth.uid());  -- cascata: respostas, tentativas, simulados
end $$;

-- 4) Vitrine: planos, situação da assinatura e identificação do vendedor
create function militar.vendas()
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('aberta', c.aberta,
    'planos', case when c.aberta then (select coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'nome', p.nome, 'meses', p.meses,
                'preco_centavos', p.preco_centavos) order by p.meses), '[]') from militar.planos p where p.ativo) else '[]' end,
    'vendedor', jsonb_build_object('nome', c.vendedor_nome, 'documento', c.vendedor_documento,
                                   'endereco', c.vendedor_endereco, 'email', c.contato_email),
    'assinatura', (select jsonb_build_object('plano', a.plano, 'status', a.status, 'fim', a.periodo_fim,
                      'vale', militar.vale(a.status, a.periodo_fim), 'cortesia', a.referencia like 'cortesia:%')
                   from militar.minha_assinatura() a where a.id is not null))
  from militar.venda_config c;
$$;

create function militar.comprar(p_plano text)
returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare uid uuid := (select auth.uid()); url text; cod uuid; a militar.assinaturas;
begin
  if uid is null then raise exception 'entre na sua conta' using errcode = '42501'; end if;
  select p.checkout_url into url from militar.planos p, militar.venda_config c where p.id = p_plano and p.ativo and c.aberta;
  if not found then raise exception 'este plano não está à venda' using errcode = 'P0002'; end if;
  select * into a from militar.minha_assinatura();
  if a.status in ('active','past_due') and militar.vale(a.status, a.periodo_fim) and a.referencia not like 'cortesia:%' then
    raise exception 'você já tem uma assinatura' using errcode = '22023';
  end if;
  insert into militar.alunos (id) values (uid) on conflict (id) do nothing;
  select codigo_compra into cod from militar.alunos where id = uid;
  return jsonb_build_object('url', url, 'codigo', cod);
end $$;

-- 5) Aviso da Kiwify. Recebe o corpo cru, confere o HMAC-SHA1 e aplica uma vez só.
--    Formato: docs.kiwify.com.br/api-reference/webhooks/receiving e /subscription-events
create function militar.data_ou_nulo(p text)
returns timestamptz language plpgsql stable set search_path = '' as $$
begin return p::timestamptz; exception when others then return null; end $$;

create function militar.kiwify_receber(p_corpo text, p_assinatura text)
returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare
  token text; e jsonb; s jsonb; tipo text; pedido text; ref text; prod text; mail text; cod text;
  chave_ text; novo text; fim timestamptz; plano_ text; aluno uuid; nota_ text; a militar.assinaturas; paga boolean;
begin
  select d.decrypted_secret into token from vault.decrypted_secrets d where d.name = 'militar_kiwify_token';
  if coalesce(token, '') = '' then return jsonb_build_object('http', 503, 'nota', 'token não configurado'); end if;
  -- compara os resumos, não os textos: o tempo de resposta não revela a assinatura certa
  if extensions.digest(encode(extensions.hmac(convert_to(p_corpo, 'UTF8'), convert_to(token, 'UTF8'), 'sha1'), 'hex'), 'sha256')
     <> extensions.digest(coalesce(p_assinatura, ''), 'sha256') then
    return jsonb_build_object('http', 401, 'nota', 'assinatura inválida');
  end if;
  begin e := p_corpo::jsonb; exception when others then return jsonb_build_object('http', 400, 'nota', 'corpo inválido'); end;

  s := case when jsonb_typeof(e->'Subscription') = 'object' then e->'Subscription' else '{}' end;
  tipo := coalesce(e->>'webhook_event_type', 'sem_tipo');
  pedido := e->>'order_id';
  ref := coalesce(e->>'subscription_id', s->>'id');
  prod := coalesce(e->'Product'->>'product_id', e->>'product_id');
  mail := lower(trim(coalesce(e->'Customer'->>'email', '')));
  cod := e->'TrackingParameters'->>'s1';
  fim := coalesce(militar.data_ou_nulo(s->'customer_access'->>'access_until'), militar.data_ou_nulo(s->>'next_payment'));
  chave_ := concat_ws('|', coalesce(e->'plan_change'->>'id', pedido, ref, md5(p_corpo)), tipo, e->'plan_change'->>'status');
  -- cancelamento agendado chega duas vezes com a mesma chave e o mesmo efeito: descartar a segunda é seguro

  -- um aviso por vez para cada assinatura
  perform pg_advisory_xact_lock(hashtextextended('militar_kiwify:' || coalesce(ref, chave_), 0));
  if exists (select 1 from militar.kiwify_eventos k where k.chave = chave_ and k.aplicado) then
    return jsonb_build_object('http', 200, 'nota', 'repetido');
  end if;

  paga := tipo in ('order_approved', 'subscription_renewed') and e->>'order_status' = 'paid';
  novo := case when paga then 'active'
               when tipo in ('order_refunded', 'chargeback') or (tipo like 'subscription%' and e->>'order_status' in ('refunded', 'chargedback')) then 'refunded'
               when tipo = 'subscription_canceled' then 'canceled'
               when tipo = 'subscription_late' then 'past_due'
               when tipo = 'subscription_plan_changed' and s->>'status' = 'active' then 'active' end;

  if prod is distinct from (select c.produto_id from militar.venda_config c) or prod is null then
    nota_ := 'outro produto: sem efeito'; mail := null;
  elsif novo is null then
    nota_ := 'informativo: sem efeito'; mail := null;
  elsif ref is null then
    nota_ := 'venda sem assinatura recorrente: conferir na Kiwify';
  else
    select * into a from militar.assinaturas x where x.referencia = ref for update;
    if a.id is null and novo <> 'active' and (mail = '' or fim is null) then
      nota_ := 'sem compra anterior: sem efeito';
    elsif a.id is null and mail = '' then
      nota_ := 'compra sem e-mail: conferir na Kiwify';
    elsif novo = 'active' and fim is null then
      nota_ := 'compra sem data de acesso: conferir na Kiwify';
    -- avisos fora de ordem: depois de cancelar ou devolver, só um pagamento NOVO reabre
    elsif paga and a.status in ('canceled', 'refunded') and a.ultimo_pedido = pedido then
      nota_ := 'pagamento antigo de assinatura já encerrada: sem efeito';
    elsif a.status = 'refunded' and not paga then
      nota_ := 'assinatura já devolvida: sem efeito';
    elsif novo = 'past_due' and a.status = 'canceled' then
      nota_ := 'assinatura já cancelada: sem efeito';
    else
      if cod ~ '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$' then
        select x.id into aluno from militar.alunos x where x.codigo_compra = cod::uuid;
      end if;
      select p.id into plano_ from militar.planos p where p.frequencia = s->'plan'->>'frequency';
      insert into militar.assinaturas as x (referencia, aluno_id, email, plano, status, periodo_fim, ultimo_pedido)
      values (ref, aluno, mail, coalesce(plano_, s->'plan'->>'name', 'assinatura'), novo, coalesce(fim, now()), pedido)
      on conflict (referencia) do update set
        aluno_id = coalesce(x.aluno_id, excluded.aluno_id), status = excluded.status, atualizado_em = now(),
        plano = case when s ? 'plan' then excluded.plano else x.plano end,
        ultimo_pedido = coalesce(excluded.ultimo_pedido, x.ultimo_pedido),
        periodo_fim = case when paga then greatest(x.periodo_fim, fim) when novo = 'refunded' then now() else coalesce(fim, x.periodo_fim) end;
      nota_ := case novo when 'active' then 'acesso liberado' when 'canceled' then 'cancelada: vale até o fim do período'
                         when 'past_due' then 'renovação não paga' else 'devolvida: acesso encerrado' end;
      insert into militar.kiwify_eventos as k (chave, tipo, produto_id, email, aplicado, nota) values (chave_, tipo, prod, mail, true, nota_)
      on conflict (chave) do update set aplicado = true, nota = excluded.nota, email = excluded.email, produto_id = excluded.produto_id, recebido_em = now();
      return jsonb_build_object('http', 200, 'nota', nota_);
    end if;
  end if;
  insert into militar.kiwify_eventos as k (chave, tipo, produto_id, email, nota) values (chave_, tipo, prod, nullif(mail, ''), nota_)
  on conflict (chave) do update set nota = excluded.nota, email = excluded.email, produto_id = excluded.produto_id, recebido_em = now();
  return jsonb_build_object('http', 200, 'nota', nota_);
end $$;

-- 6) Painel de vendas (equipe)
create function militar.vendas_pendencias()
returns text[] language sql stable security definer set search_path = '' as $$
  select array_remove(array[
    case when not exists (select 1 from vault.secrets s where s.name = 'militar_kiwify_token') then 'Salvar o token do webhook' end,
    case when c.produto_id is null then 'Informar o ID do produto na Kiwify' end,
    case when not exists (select 1 from militar.planos where ativo) then 'Ativar pelo menos um plano, com preço e link' end,
    case when c.vendedor_nome is null or c.vendedor_documento is null or c.vendedor_endereco is null then 'Preencher nome, CPF ou CNPJ e endereço de quem vende' end,
    case when c.contato_email is null then 'Informar o e-mail de atendimento' end,
    case when not exists (select 1 from militar.kiwify_eventos) then 'Receber um aviso de teste da Kiwify' end], null)
  from militar.venda_config c;
$$;

create function militar.vendas_painel()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not militar.eh_equipe() then raise exception 'acesso restrito' using errcode = '42501'; end if;
  return (select to_jsonb(c) - 'unico' || jsonb_build_object('pendencias', to_jsonb(militar.vendas_pendencias()),
      'token_salvo', exists (select 1 from vault.secrets s where s.name = 'militar_kiwify_token'),
      'planos', (select jsonb_agg(to_jsonb(p) order by p.meses) from militar.planos p),
      'alunos', (select count(*) from militar.alunos),
      'em_dia', (select count(*) from militar.assinaturas a where militar.vale(a.status, a.periodo_fim) and a.referencia not like 'cortesia:%'),
      'assinaturas', (select coalesce(jsonb_agg(jsonb_build_object('email', a.email, 'plano', a.plano, 'status', a.status, 'fim', a.periodo_fim,
                          'vale', militar.vale(a.status, a.periodo_fim), 'cortesia', a.referencia like 'cortesia:%') order by a.atualizado_em desc), '[]')
                      from (select * from militar.assinaturas order by atualizado_em desc limit 50) a),
      'eventos', (select coalesce(jsonb_agg(jsonb_build_object('tipo', k.tipo, 'email', k.email, 'nota', k.nota, 'produto_id', k.produto_id,
                      'recebido_em', k.recebido_em) order by k.recebido_em desc), '[]')
                  from (select * from militar.kiwify_eventos order by recebido_em desc limit 15) k))
    from militar.venda_config c);
end $$;

-- p_acao: dados | plano | token | abrir | fechar | cortesia
create function militar.vendas_salvar(p_acao text, p_dados jsonb default '{}')
returns void language plpgsql volatile security definer set search_path = '' as $$
declare sid uuid; v text; falta text[]; mail text; dias int;
begin
  if not militar.eh_equipe() then raise exception 'acesso restrito' using errcode = '42501'; end if;
  if p_acao = 'dados' then
    if coalesce(p_dados->>'contato_email', '') !~ '^(|[^@\s]+@[^@\s]+\.[^@\s]+)$' then
      raise exception 'e-mail de atendimento inválido' using errcode = '22023'; end if;
    if (select aberta from militar.venda_config) and exists (select 1 from unnest(array['produto_id','vendedor_nome','vendedor_documento','vendedor_endereco','contato_email']) k
        where coalesce(trim(p_dados->>k), '') = '') then
      raise exception 'com as vendas abertas, nenhum campo pode ficar vazio' using errcode = '22023'; end if;
    update militar.venda_config set produto_id = nullif(trim(p_dados->>'produto_id'), ''),
      vendedor_nome = nullif(left(trim(p_dados->>'vendedor_nome'), 150), ''), vendedor_documento = nullif(left(trim(p_dados->>'vendedor_documento'), 30), ''),
      vendedor_endereco = nullif(left(trim(p_dados->>'vendedor_endereco'), 250), ''), contato_email = nullif(lower(trim(p_dados->>'contato_email')), '')
    where unico;
  elsif p_acao = 'plano' then
    -- aceita o link colado com parâmetros e guarda só o endereço
    v := nullif(regexp_replace(trim(coalesce(p_dados->>'checkout_url', '')), '[?#].*$', ''), '');
    if v !~ '^https://pay\.kiwify\.com\.br/[A-Za-z0-9]+$' then
      raise exception 'o link deve começar com https://pay.kiwify.com.br/' using errcode = '22023'; end if;
    if (p_dados->>'preco_centavos')::int < 500 then raise exception 'o preço mínimo da Kiwify é R$ 5,00' using errcode = '22023'; end if;
    if coalesce((p_dados->>'ativo')::boolean, false) and (v is null or p_dados->>'preco_centavos' is null) then
      raise exception 'para ativar o plano, informe preço e link' using errcode = '22023'; end if;
    update militar.planos set preco_centavos = (p_dados->>'preco_centavos')::int, checkout_url = v, ativo = coalesce((p_dados->>'ativo')::boolean, false)
     where id = p_dados->>'id';
    if not found then raise exception 'plano não encontrado' using errcode = 'P0002'; end if;
  elsif p_acao = 'token' then
    v := trim(coalesce(p_dados->>'token', ''));
    if length(v) not between 8 and 200 then raise exception 'o token precisa ter pelo menos 8 caracteres' using errcode = '22023'; end if;
    select s.id into sid from vault.secrets s where s.name = 'militar_kiwify_token';
    if sid is null then perform vault.create_secret(v, 'militar_kiwify_token', 'Assina os avisos de venda da Kiwify para a plataforma militar');
    else perform vault.update_secret(sid, v); end if;
  elsif p_acao = 'abrir' then
    falta := militar.vendas_pendencias();
    if cardinality(falta) > 0 then raise exception 'ainda falta: %', lower(array_to_string(falta, '; ')) using errcode = '22023'; end if;
    update militar.venda_config set aberta = true where unico;
  elsif p_acao = 'fechar' then
    update militar.venda_config set aberta = false where unico;   -- quem já assina continua com acesso
  elsif p_acao = 'cortesia' then
    mail := lower(trim(coalesce(p_dados->>'email', ''))); dias := (p_dados->>'dias')::int;
    if mail !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' or dias is null or dias not between 0 and 730 then
      raise exception 'e-mail ou número de dias inválido' using errcode = '22023'; end if;
    insert into militar.assinaturas (referencia, email, plano, status, periodo_fim)
    values ('cortesia:' || mail, mail, 'cortesia', 'canceled', now() + make_interval(days => dias))
    on conflict (referencia) do update set periodo_fim = excluded.periodo_fim, atualizado_em = now();
  else raise exception 'ação desconhecida' using errcode = '22023';
  end if;
end $$;

-- 7) Porta de entrada em public (sem privilégio próprio) e permissões
create function public.militar_vendas() returns jsonb language sql stable set search_path = '' as $$ select militar.vendas() $$;
create function public.militar_comprar(p_plano text) returns jsonb language sql volatile set search_path = '' as $$ select militar.comprar(p_plano) $$;
create function public.militar_vendas_painel() returns jsonb language sql stable set search_path = '' as $$ select militar.vendas_painel() $$;
create function public.militar_vendas_salvar(p_acao text, p_dados jsonb default '{}') returns void language sql volatile set search_path = ''
  as $$ select militar.vendas_salvar(p_acao, p_dados) $$;
create function public.militar_kiwify_receber(p_corpo text, p_assinatura text) returns jsonb language sql volatile set search_path = ''
  as $$ select militar.kiwify_receber(p_corpo, p_assinatura) $$;

do $$
declare f regprocedure;
begin
  for f in select unnest(array['militar.minha_assinatura()', 'militar.vale(text,timestamptz)', 'militar.vendas()', 'militar.comprar(text)',
      'militar.data_ou_nulo(text)', 'militar.kiwify_receber(text,text)', 'militar.vendas_pendencias()', 'militar.vendas_painel()', 'militar.vendas_salvar(text,jsonb)',
      'public.militar_vendas()', 'public.militar_comprar(text)', 'public.militar_vendas_painel()', 'public.militar_vendas_salvar(text,jsonb)',
      'public.militar_kiwify_receber(text,text)']::regprocedure[]) loop
    execute format('revoke execute on function %s from public, anon, authenticated', f);
    execute format('grant execute on function %s to service_role', f);
  end loop;
  grant execute on function militar.vendas(), public.militar_vendas() to anon, authenticated;
  grant execute on function militar.comprar(text), militar.vendas_painel(), militar.vendas_salvar(text,jsonb),
    public.militar_comprar(text), public.militar_vendas_painel(), public.militar_vendas_salvar(text,jsonb) to authenticated;
end $$;
