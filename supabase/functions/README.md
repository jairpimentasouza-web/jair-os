# Funções do Jair OS no Supabase (código publicado)

| Pasta (slug) | O que faz |
|---|---|
| `jair-os-telegram-v2` | API do Mini App do Telegram (Escola, Finanças, Tarefas, Listas) e porteiro do chat. Autoteste: `op: selftest`. |
| `jair-os-telegram-v3` | Sincronização com o ProfGestor (Firebase): espelho de alunos, aulas e despesas, e gravação de aulas. |
| `jair-os-telegram-v8-bootstrap` | Porta de entrada do webhook do Telegram: voz (transcrição local), RAM e `/pc`; o resto, **inclusive os botões**, segue para a `jair-os-telegram-v8`, que roteia `ja:` → v4 e `jc:` → v2. Diagnóstico: `action: webhook_info`. |
| `jair-os-telegram-v4` | Aulas particulares no Telegram + **Central** (`central.ts`): dia unificado, briefings, lembretes, eventos e contas pelo chat, revisão do backlog e autodiagnóstico. Autoteste: `op: central_selftest`. |

| `jair-os-morning-brief` → publicada no slug **`jair-os-telegram-v8-smoketest`** | Resumo da manhã no Telegram (cron `jair_os_morning_brief`, 7h): dia da Central (v4 `day_preview`) + e-mails importantes do Gmail + Classroom (CEJA/pessoal e Legacy). Se a conta Google pessoal expirar, o resumo traz o botão 🔑 Reconectar Google. Prévia sem enviar: `op: preview`. |

Os slugs `-v2/-v3/-v4` foram reaproveitados por causa do limite de funções do plano.
Publicação: `import_map_path: deno.json`, `verify_jwt: false` (as funções fazem a própria autenticação).
