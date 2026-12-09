// Jair OS / IROS - worker do piloto AWS (executor = GitHub Actions com OIDC; sem segredo armazenado).
// Mesmo padrao do jair-os-action-bus (worker_claim / worker_complete com lease, CAS e auditoria):
//  - o Jair despacha pelo action-bus (op dispatch) -> politica -> aprovacao (Telegram) -> 'dispatched'
//  - o workflow aws-pilot.yml (ramo main) prova quem e com um JWT OIDC do GitHub e reivindica o job
//  - o resultado volta aqui; nunca marca sucesso sem evidencia e nunca ativa a capacidade sozinho.
import { createClient } from 'npm:@supabase/supabase-js@2.57.4'
import { createRemoteJWKSet, jwtVerify } from 'npm:jose@5.9.6'

const CFG_KEY = 'iros.aws_pilot.worker.v1'
const BEDROCK_EXC = 'cost_governor.exception.aws_pilot_bedrock.v1'
const JWKS = createRemoteJWKSet(new URL('https://token.actions.githubusercontent.com/.well-known/jwks'))
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { 'content-type': 'application/json' } })

type Gha = { run_id: string; run_attempt: string; sha: string; ref: string; workflow_ref: string; event: string; environment: string | null }

async function autenticar(req: Request, cfg: any): Promise<Gha | null> {
  const m = /^Bearer ([A-Za-z0-9_\-.]{100,4096})$/.exec(req.headers.get('Authorization') || '')
  if (!m) return null
  try {
    const { payload: p } = await jwtVerify(m[1], JWKS, { issuer: cfg.issuer, audience: cfg.audience, algorithms: ['RS256'], clockTolerance: 30 })
    const wf = String(p.job_workflow_ref || p.workflow_ref || '')
    if (p.repository !== cfg.repository) return null
    if (!wf.startsWith(cfg.workflow_ref_prefix)) return null              // so este workflow, versao do ramo main
    if (p.ref !== 'refs/heads/main') return null
    if (['pull_request', 'pull_request_target'].includes(String(p.event_name))) return null
    return { run_id: String(p.run_id), run_attempt: String(p.run_attempt), sha: String(p.sha), ref: String(p.ref),
             workflow_ref: wf, event: String(p.event_name), environment: p.environment ? String(p.environment) : null }
  } catch (_e) { return null }
}

function limitar(v: unknown, max: number): unknown {
  const s = JSON.stringify(v ?? null)
  if (s.length <= max) return v
  return { truncado: true, bytes_originais: s.length, inicio: s.slice(0, Math.max(0, max - 200)) }
}

Deno.serve(async (req: Request) => {
  if (req.method !== 'POST') return json({ ok: false, error: 'POST required' }, 405)
  const url = Deno.env.get('SUPABASE_URL')!
  const key = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') ?? '{}').default ?? Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  if (!key) return json({ ok: false, error: 'server_config' }, 503)
  const db = createClient(url, key, { auth: { persistSession: false } }).schema('jair_os')
  try {
    const { data: row, error: ce } = await db.from('settings').select('owner_id,value').eq('key', CFG_KEY).limit(1).maybeSingle()
    const cfg = row?.value
    if (ce || !cfg || cfg.enabled !== true) return json({ ok: false, error: 'worker_disabled' }, 503)
    const gha = await autenticar(req, cfg)
    if (!gha) return json({ ok: false, error: 'worker_unauthorized' }, 401)
    const owner = String(row!.owner_id)
    let body: any; try { body = await req.json() } catch { return json({ ok: false, error: 'invalid_json' }, 400) }
    if (!body || typeof body !== 'object' || Array.isArray(body)) return json({ ok: false, error: 'invalid_body' }, 400)
    const op = String(body.op || '')
    const allowed: string[] = Array.isArray(cfg.allowed_actions) ? cfg.allowed_actions : []
    const audit = (event_type: string, severity: string, message: string, payload: unknown, execution_id: string | null = null) =>
      db.from('audit_events').insert({ owner_id: owner, execution_id, event_type, severity, message, payload })

    if (op === 'worker_health') {
      const { data: regs } = await db.from('action_registry').select('action_key,enabled').eq('owner_id', owner).in('action_key', allowed)
      return json({ ok: true, service: 'jair-os-aws-pilot-worker', version: '1.0.0', status: cfg.status, run_id: gha.run_id, actions: regs ?? [] })
    }

    if (op === 'worker_claim') {
      const since = new Date(Date.now() - 86400000).toISOString()
      const { data: jobs, error: je } = await db.from('action_jobs')
        .select('id,action_key,operation,attempt,input,metadata,policy_evaluation_id,approval_request_id,execution_id')
        .eq('owner_id', owner).eq('connector', cfg.connector).eq('status', 'dispatched').in('action_key', allowed)
        .gte('created_at', since).order('created_at', { ascending: true }).limit(10)
      if (je) return json({ ok: false, error: 'queue_unavailable' }, 503)
      for (const j of jobs || []) {
        if (j.attempt >= Number(cfg.max_attempts || 3) || !j.policy_evaluation_id) continue
        const { data: reg } = await db.from('action_registry').select('input_contract,operation,connector')
          .eq('owner_id', owner).eq('action_key', j.action_key).eq('enabled', true).maybeSingle()
        if (!reg || reg.operation !== j.operation || reg.connector !== cfg.connector) continue
        const { data: ev } = await db.from('policy_evaluations').select('decision,requires_approval,matched_rule_id')
          .eq('id', j.policy_evaluation_id).eq('owner_id', owner).eq('action_key', j.action_key).maybeSingle()
        if (!ev?.matched_rule_id || !['audit_allow', 'requires_approval'].includes(ev.decision)) continue
        const { data: rule } = await db.from('policy_rules').select('id').eq('id', ev.matched_rule_id).eq('owner_id', owner)
          .eq('enabled', true).eq('action_key_pattern', j.action_key).maybeSingle()
        if (!rule) continue
        if (ev.requires_approval || ev.decision === 'requires_approval') {
          if (!j.approval_request_id) continue
          const { data: ap } = await db.from('approval_requests').select('status').eq('id', j.approval_request_id).eq('owner_id', owner).maybeSingle()
          if (ap?.status !== 'approved') continue
        }
        const { data: errs } = await db.rpc('jos_contract_errors', { p_schema: reg.input_contract, p_value: j.input ?? {}, p_path: '$' })
        if (Array.isArray(errs) && errs.length) {
          await db.from('action_jobs').update({ status: 'blocked', error: 'contract_violation: ' + errs.join('; ').slice(0, 900), finished_at: new Date().toISOString() })
            .eq('id', j.id).eq('owner_id', owner).eq('status', 'dispatched')
          continue
        }
        if (j.action_key === 'aws.pilot.bedrock.invoke.v1') {   // excecao de custo especifica, com prazo
          const { data: ex } = await db.from('settings').select('value').eq('owner_id', owner).eq('key', BEDROCK_EXC).maybeSingle()
          const v = ex?.value
          if (!v || v.enabled !== true || !v.expires_at || Date.parse(v.expires_at) <= Date.now()) {
            await db.from('action_jobs').update({ status: 'blocked', error: 'cost_exception_not_active', finished_at: new Date().toISOString() })
              .eq('id', j.id).eq('owner_id', owner).eq('status', 'dispatched')
            await audit('aws.pilot.bedrock.blocked', 'warning', 'Chamada paga bloqueada: excecao de custo inativa ou vencida', { job_id: j.id }, j.execution_id)
            continue
          }
        }
        const claim = crypto.randomUUID(), now = new Date().toISOString()
        const metadata = { ...(j.metadata || {}), iros_aws: { claim_id: claim, gha, lease_expires_at: new Date(Date.now() + Number(cfg.lease_seconds || 5400) * 1000).toISOString() } }
        const { data: got, error: ge } = await db.from('action_jobs').update({ status: 'running', attempt: j.attempt + 1, started_at: now, updated_at: now, metadata })
          .eq('id', j.id).eq('owner_id', owner).eq('status', 'dispatched').eq('attempt', j.attempt).select('id,action_key,operation,input,execution_id').maybeSingle()
        if (ge) return json({ ok: false, error: 'claim_failed' }, 503)
        if (got) {
          await audit('aws.pilot.job.claimed', 'info', `Job ${j.action_key} reivindicado pelo executor GitHub OIDC`, { job_id: j.id, claim_id: claim, gha }, j.execution_id)
          return json({ ok: true, claimed: true, job: got, claim_id: claim })
        }
      }
      return json({ ok: true, claimed: false, job: null })
    }

    const carregar = async () => {
      const id = body.job_id, claim = body.claim_id
      if (typeof id !== 'string' || !UUID.test(id) || typeof claim !== 'string' || !UUID.test(claim)) return { erro: json({ ok: false, error: 'invalid_identifiers' }, 400) }
      const { data: j } = await db.from('action_jobs').select('id,status,action_key,metadata,execution_id,output,approval_request_id')
        .eq('id', id).eq('owner_id', owner).eq('connector', cfg.connector).in('action_key', allowed).maybeSingle()
      if (!j) return { erro: json({ ok: false, error: 'job_not_found' }, 404) }
      if (j.metadata?.iros_aws?.claim_id !== claim) return { erro: json({ ok: false, error: 'claim_mismatch' }, 409) }
      if (j.metadata?.iros_aws?.gha?.run_id !== gha.run_id) return { erro: json({ ok: false, error: 'run_mismatch' }, 409) }
      return { j, id, claim }
    }

    if (op === 'worker_heartbeat') {
      const r = await carregar(); if (r.erro) return r.erro
      const { j, id, claim } = r as any
      if (j.status !== 'running') return json({ ok: false, error: 'not_running' }, 409)
      const md = { ...j.metadata, iros_aws: { ...j.metadata.iros_aws, heartbeat_at: new Date().toISOString(),
        lease_expires_at: new Date(Date.now() + Number(cfg.lease_seconds || 5400) * 1000).toISOString(), fase: String(body.fase || '').slice(0, 40) } }
      const { data: ok } = await db.from('action_jobs').update({ metadata: md, updated_at: new Date().toISOString() })
        .eq('id', id).eq('owner_id', owner).eq('status', 'running').contains('metadata', { iros_aws: { claim_id: claim } }).select('id').maybeSingle()
      return json({ ok: Boolean(ok) }, ok ? 200 : 409)
    }

    if (op === 'worker_complete') {
      const r = await carregar(); if (r.erro) return r.erro
      const { j, id, claim } = r as any
      const status = String(body.status || '')
      if (!['succeeded', 'failed'].includes(status)) return json({ ok: false, error: 'invalid_status' }, 400)
      const output = limitar(body.output, Number(cfg.max_output_bytes || 65536)) as any
      // Sem evidencia, nao ha sucesso: exige criterios e ok=true no proprio relatorio do executor.
      if (status === 'succeeded' && !(output && output.ok === true && output.criterios && typeof output.criterios === 'object')) {
        return json({ ok: false, error: 'evidence_required_for_success' }, 422)
      }
      if (['succeeded', 'failed'].includes(j.status)) return json({ ok: j.status === status, replayed: true, job_id: id }, j.status === status ? 200 : 409)
      if (j.status !== 'running') return json({ ok: false, error: 'not_running' }, 409)
      const now = new Date().toISOString()
      const patch: Record<string, unknown> = { status, output: { ...output, executor: 'github_actions_oidc', gha, verified_by: 'jair-os-aws-pilot-worker' }, finished_at: now, updated_at: now }
      if (status === 'failed') patch.error = String(body.error || 'executor_reported_failure').slice(0, 1000)
      const { data: done } = await db.from('action_jobs').update(patch).eq('id', id).eq('owner_id', owner).eq('status', 'running')
        .contains('metadata', { iros_aws: { claim_id: claim } }).select('id').maybeSingle()
      if (!done) return json({ ok: false, error: 'job_state_changed' }, 409)
      if (j.approval_request_id) {   // como no action-bus: aprovacao usada uma unica vez
        await db.from('approval_requests').update({ status: 'consumed', consumed_at: now, updated_at: now })
          .eq('id', j.approval_request_id).eq('owner_id', owner).eq('status', 'approved')
        await db.from('approval_events').insert({ owner_id: owner, approval_request_id: j.approval_request_id, event_type: 'consumed',
          payload: { action_job_id: id, terminal_status: status, executor: 'github_actions_oidc' } })
      }
      await audit(`aws.pilot.job.${status}`, status === 'succeeded' ? 'info' : 'warning', `Job ${j.action_key} ${status}`,
        { job_id: id, claim_id: claim, gha, criterios: output?.criterios ?? null, evidencia: output?.evidencia_uri ?? null }, j.execution_id)
      // Evidencia anexada a capacidade; o STATUS so muda por decisao de governanca, nunca aqui.
      const { data: cap } = await db.from('platform_capabilities').select('evidence').eq('owner_id', owner).eq('capability_key', 'aws_pilot_homologation').maybeSingle()
      if (cap) {
        const hist = Array.isArray(cap.evidence?.observacoes) ? cap.evidence.observacoes.slice(-19) : []
        hist.push({ t: now, acao: j.action_key, status, job_id: id, criterios: output?.criterios ?? null })
        await db.from('platform_capabilities').update({ evidence: { ...(cap.evidence || {}), observacoes: hist }, updated_at: now })
          .eq('owner_id', owner).eq('capability_key', 'aws_pilot_homologation')
      }
      return json({ ok: true, completed: true, job_id: id, status })
    }

    if (op === 'watchdog_report') {   // vigia agendado: reaper vivo? stacks vencidas? (so registra)
      const rep = limitar(body.report, 16384) as any
      const grave = rep && (rep.reaper_atrasado === true || (Array.isArray(rep.vencidas) && rep.vencidas.length > 0))
      await audit('aws.pilot.watchdog', grave ? 'warning' : 'info', grave ? 'Vigia AWS: atencao (reaper atrasado ou stack vencida)' : 'Vigia AWS: sem pendencias', { gha, report: rep })
      return json({ ok: true, recorded: true })
    }

    return json({ ok: false, error: 'unsupported_worker_operation' }, 400)
  } catch (e) {
    console.error('aws_pilot_worker_error', e instanceof Error ? e.name : 'unknown')
    return json({ ok: false, error: 'internal_error' }, 503)
  }
})
