-- Jair OS / IROS - registro ADITIVO da capacidade "piloto AWS de homologacao".
-- Procedimento oficial: governance.change_policy = additive_first; nada existente e alterado.
-- Estado inicial deliberadamente FECHADO:
--   * action_registry.enabled = false (o action-bus responde "action not registered")
--   * platform_capabilities.status = 'planned' (nao declarado ativo sem evidencia AWS real)
--   * capability_change_registry.decision = 'pending' (decisao do dono)
--   * excecao paga do Bedrock registrada DESABILITADA; cost_governor zero_api intocado.
-- Idempotente: ON CONFLICT DO NOTHING em chaves unicas; reexecucao nao duplica.

do $$
declare
  v_owner uuid := '3a5c613e-1627-45f4-93c7-bc9a626c870c';
  v_base jsonb := jsonb_build_object(
    'run_id', jsonb_build_object('type','string','pattern','^[a-z0-9]{2,10}$'),
    'region', jsonb_build_object('type','string','enum', jsonb_build_array('us-east-1','sa-east-1')),
    'aws_account_id', jsonb_build_object('type','string','pattern','^[0-9]{12}$'));
begin
  -- 1) Configuracao do worker (autenticacao por OIDC do GitHub: nenhum segredo armazenado)
  insert into jair_os.settings(owner_id, key, value)
  values (v_owner, 'iros.aws_pilot.worker.v1', jsonb_build_object(
    'enabled', true,
    'status', 'awaiting_aws_bootstrap',
    'owner_id', v_owner,
    'auth', 'github_actions_oidc',
    'issuer', 'https://token.actions.githubusercontent.com',
    'audience', 'jair-os-aws-pilot',
    'repository', 'jairpimentasouza-web/jair-os',
    'workflow_ref_prefix', 'jairpimentasouza-web/jair-os/.github/workflows/aws-pilot.yml@refs/heads/main',
    'connector', 'aws_github_oidc',
    'allowed_actions', jsonb_build_array('aws.pilot.inventory.read.v1','aws.pilot.provision.v1',
                                         'aws.pilot.test.v1','aws.pilot.bedrock.invoke.v1','aws.pilot.teardown.v1'),
    'lease_seconds', 5400,
    'max_attempts', 3,
    'max_output_bytes', 65536,
    'created_at', now()))
  on conflict (owner_id, key) do nothing;

  -- 2) Excecao de custo ESPECIFICA do piloto (desabilitada; so o dono habilita)
  insert into jair_os.settings(owner_id, key, value)
  values (v_owner, 'cost_governor.exception.aws_pilot_bedrock.v1', jsonb_build_object(
    'enabled', false,
    'scope', 'aws.pilot.bedrock.invoke.v1 somente; politica geral zero_api permanece',
    'model_id', 'amazon.nova-micro-v1:0',
    'operation', 'bedrock:InvokeModel (Converse, sem streaming)',
    'max_calls_total', 3,
    'max_output_tokens', 120,
    'max_usd', 0.01,
    'data_sent', 'somente contagens agregadas ficticias (data,total,concluidas,agendadas,canceladas)',
    'expires_at', null,
    'approved_by', null,
    'requires', 'aprovacao do dono (codigo Telegram) + expires_at definido'))
  on conflict (owner_id, key) do nothing;

  -- 3) Acoes (separadas: leitura, criacao, testes, chamada paga, encerramento)
  insert into jair_os.action_registry(owner_id, action_key, connector, operation, mode, enabled, input_contract, output_contract, metadata)
  values
   (v_owner, 'aws.pilot.inventory.read.v1', 'aws_github_oidc', 'inventory_read', 'managed_queue', false,
    jsonb_build_object('type','object','required', jsonb_build_array('run_id','region'), 'properties', v_base),
    jsonb_build_object('required', jsonb_build_array('identidade','criterios','ok')),
    jsonb_build_object('aws_role','jairos-pilot-gha-inventory','writes',false,'paid_resources',false,
                       'executor','github_actions_oidc -> (opcional) codebuild na VPC','version','1.0.0')),
   (v_owner, 'aws.pilot.provision.v1', 'aws_github_oidc', 'provision_pilot', 'managed_queue', false,
    jsonb_build_object('type','object','required', jsonb_build_array('run_id','region','ttl_hours'),
      'properties', v_base || jsonb_build_object(
        'ttl_hours', jsonb_build_object('type','integer','minimum',1,'maximum',8),
        'vpc_cidr', jsonb_build_object('type','string','pattern','^10\.[0-9]{1,3}\.0\.0/16$'),
        'acm_cert_arn', jsonb_build_object('type','string','pattern','^arn:aws:acm:'),
        'bedrock_enabled', jsonb_build_object('type','boolean','const', false))),
    jsonb_build_object('required', jsonb_build_array('stack','criterios','ok')),
    jsonb_build_object('aws_role','jairos-pilot-gha-deploy','paid_resources',true,'ttl_enforced_by','reaper lambda 15 min',
                       'tags', jsonb_build_array('jairos:pilot','jairos:run-id','jairos:expires-at'),'version','1.0.0')),
   (v_owner, 'aws.pilot.test.v1', 'aws_github_oidc', 'run_pilot_tests', 'managed_queue', false,
    jsonb_build_object('type','object','required', jsonb_build_array('run_id','region'), 'properties', v_base),
    jsonb_build_object('required', jsonb_build_array('recuperacao','escala','criterios','ok')),
    jsonb_build_object('aws_role','jairos-pilot-gha-deploy','load_bounded_seconds',180,'version','1.0.0')),
   (v_owner, 'aws.pilot.bedrock.invoke.v1', 'aws_github_oidc', 'bedrock_summary_once', 'managed_queue', false,
    jsonb_build_object('type','object','required', jsonb_build_array('run_id','region'), 'properties', v_base),
    jsonb_build_object('required', jsonb_build_array('request_id','tokens','numeros_preservados')),
    jsonb_build_object('paid', true,'cost_exception','cost_governor.exception.aws_pilot_bedrock.v1',
                       'model_id','amazon.nova-micro-v1:0','max_output_tokens',120,'version','1.0.0')),
   (v_owner, 'aws.pilot.teardown.v1', 'aws_github_oidc', 'teardown_pilot', 'managed_queue', false,
    jsonb_build_object('type','object','required', jsonb_build_array('run_id','region'), 'properties', v_base),
    jsonb_build_object('required', jsonb_build_array('stacks_restantes','recursos_restantes','ok')),
    jsonb_build_object('aws_role','jairos-pilot-gha-teardown','reduces_cost',true,
                       'fallback','reaper lambda (TTL) independente desta conversa e do GitHub','version','1.0.0'))
  on conflict (owner_id, action_key) do nothing;

  -- 4) Politicas (o action-bus casa action_key_pattern exato; sem regra = deny)
  insert into jair_os.policy_rules(owner_id, rule_key, name, action_key_pattern, risk_level, decision, priority, conditions, approval_ttl_minutes, enabled, metadata)
  values
   (v_owner, 'aws_pilot_inventory_read', 'AWS piloto: inventario somente leitura', 'aws.pilot.inventory.read.v1',
    'low', 'audit_allow', 10, '{"read_only": true}', 30, true, '{"capability":"aws_pilot_homologation"}'),
   (v_owner, 'aws_pilot_provision', 'AWS piloto: criar recursos pagos com TTL', 'aws.pilot.provision.v1',
    'high', 'requires_approval', 10, '{"paid_resources": true, "ttl_hours_max": 8, "teardown_prepared": true}', 60, true, '{"capability":"aws_pilot_homologation"}'),
   (v_owner, 'aws_pilot_test', 'AWS piloto: testes (pod, escala, HTTPS)', 'aws.pilot.test.v1',
    'medium', 'requires_approval', 10, '{"bounded_load": true, "fictitious_data_only": true}', 60, true, '{"capability":"aws_pilot_homologation"}'),
   (v_owner, 'aws_pilot_bedrock_invoke', 'AWS piloto: UMA chamada paga ao Bedrock (excecao)', 'aws.pilot.bedrock.invoke.v1',
    'high', 'requires_approval', 10, '{"cost_exception_required": "cost_governor.exception.aws_pilot_bedrock.v1"}', 30, true, '{"capability":"aws_pilot_homologation"}'),
   (v_owner, 'aws_pilot_teardown', 'AWS piloto: encerramento (nunca bloqueado)', 'aws.pilot.teardown.v1',
    'low', 'audit_allow', 10, '{"reduces_cost": true}', 30, true, '{"capability":"aws_pilot_homologation"}')
  on conflict (owner_id, rule_key) do nothing;

  -- 5) Registro de mudanca de capacidade (decisao do dono)
  if not exists (select 1 from jair_os.capability_change_registry where owner_id = v_owner and capability_key = 'aws_pilot_homologation') then
    insert into jair_os.capability_change_registry(owner_id, capability_key, change_kind, expected_benefit, added_security_surface,
      added_observability, test_strategy, owner_agent_key, maintenance_cost, decision, evidence)
    values (v_owner, 'aws_pilot_homologation', 'new',
      'Homologar arquitetura AWS (VPC 3 camadas, EKS, RDS, ECR, Bedrock) governada pelo IROS, com dados ficticios e encerramento automatico.',
      'Papeis IAM via OIDC do GitHub (sem chaves); edge function worker que valida JWT OIDC; API EKS e RDS somente privados; ALB restrito ao CloudFront.',
      'Evidencias JSON por fase em S3 e em action_jobs.output; audit_events por claim/complete/watchdog; logs do reaper.',
      'Validacao gratuita local (31 testes app, 3 reaper, cfn-lint, kubeconform) antes; depois inventario somente leitura; depois janela curta paga.',
      'jair_os_control_plane',
      'Zero fora da janela; ECR+S3 de evidencias residuais (centavos/mes); reaper Lambda gratuito no free tier.',
      'pending',
      jsonb_build_object('repo_branch','claude/gallant-johnson-p39dyt','artifacts_missing',
                         jsonb_build_array('Jair_OS_AWS_Homologacao.zip','Jair_OS_AWS_Piloto_amd64.oci.tar'),
                         'aws_identity','nao comprovada (sem conta AWS vinculada)'));
  end if;

  -- 6) Capacidade de plataforma: PLANEJADA (nao ativa)
  insert into jair_os.platform_capabilities(owner_id, capability_key, display_name, status, provider, version, config, evidence)
  values (v_owner, 'aws_pilot_homologation', 'Piloto AWS de homologacao (IROS)', 'planned', 'AWS', '1.0.0',
    jsonb_build_object('regiao_padrao','us-east-1','stacks', jsonb_build_array('jairos-pilot-bootstrap','jairos-pilot-<run>','jairos-pilot-<run>-edge'),
                       'acoes', jsonb_build_array('aws.pilot.inventory.read.v1','aws.pilot.provision.v1','aws.pilot.test.v1','aws.pilot.bedrock.invoke.v1','aws.pilot.teardown.v1')),
    jsonb_build_object('bloqueio','identidade AWS inexistente: bootstrap nao implantado; STS GetCallerIdentity nao executado com credencial real'))
  on conflict do nothing;

  insert into jair_os.audit_events(owner_id, execution_id, event_type, severity, message, payload)
  values (v_owner, 'e2e7e4f8-b9a0-4f19-9d5d-b88a216df125', 'aws.pilot.capability.registered', 'info',
    'Capacidade aws_pilot_homologation registrada (planejada, acoes desabilitadas, excecao Bedrock desabilitada)',
    jsonb_build_object('migration','20261209_aws_pilot_capability_register','enabled_actions',0,'cost_policy','zero_api inalterada'));
end $$;
