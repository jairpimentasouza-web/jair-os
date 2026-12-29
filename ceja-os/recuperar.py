#!/usr/bin/env python3
"""Transforma um arquivo de backup do CEJA OS num SQL que recria a escola num banco com a mesma estrutura.

Depois de restaurar: a direção entra pela chave de recuperação e usa "Nova senha" para cada pessoa (as senhas não ficam no backup).
Uso: python3 recuperar.py backup.json[.gz] saida.sql [--ensaio]
Aceita o arquivo dos backups automáticos e o de "Baixar cópia completa".
O SQL roda numa transação só e desiste se a escola já existir, se algum vínculo ficar quebrado ou se faltar linha.
--ensaio: confere tudo e desfaz no fim. O arquivo de saída tem dados pessoais: nunca guarde no repositório.
"""
import gzip, json, os, sys


def ler(caminho):
    bruto = open(caminho, 'rb').read()
    texto = (gzip.decompress(bruto) if bruto[:2] == b'\x1f\x8b' else bruto).decode('utf-8')
    linhas = [x for x in texto.split('\n') if x.strip()]
    um = json.loads(linhas[0])
    if um.get('formato') != 'ceja-os-backup':
        sys.exit('Este arquivo não é um backup do CEJA OS.')
    if um['versao'] == 1:
        if um['contagens'] != {t: len(v) for t, v in um['tabelas'].items()}:
            sys.exit('Backup incompleto: a contagem não bate.')
        return um['tabelas']
    copias = {}
    for i in range(0, len(linhas), 2):
        cab = json.loads(linhas[i])
        copias.setdefault(cab['execucao'], {})[cab['parte']] = (cab, json.loads(linhas[i + 1]))
    lista = []
    for partes in copias.values():
        cab = next(iter(partes.values()))[0]
        if sorted(partes) != list(range(1, cab['de'] + 1)):
            sys.exit(f"Backup incompleto: a cópia de {cab['dia']} tem {len(partes)} de {cab['de']} partes.")
        lista.append((cab, [partes[p] for p in sorted(partes)]))
    lista.sort(key=lambda x: x[0]['tipo'] != 'completa')
    if lista[0][0]['tipo'] != 'completa' or len(lista) > 2 or (len(lista) == 2 and lista[1][0]['base'] != lista[0][0]['execucao']):
        sys.exit('O arquivo precisa ter uma cópia completa e, no máximo, as alterações feitas depois dela.')
    tabelas = {}
    for cab, partes in lista:
        novas = {}
        for c, segs in partes:
            lido = {}
            for s in segs:
                novas.setdefault(s['tabela'], {}).update({r['id']: r for r in s['linhas']})
                lido[s['tabela']] = lido.get(s['tabela'], 0) + len(s['linhas'])
            if lido != c['contagens']:
                sys.exit(f"Parte {c['parte']} danificada: a contagem não bate.")
        for t, linhas_t in novas.items():
            if cab['tipo'] == 'alteracoes' and t in cab['incrementais']:
                tabelas.setdefault(t, {}).update(linhas_t)
            else:
                tabelas[t] = linhas_t
        if cab['tipo'] == 'alteracoes':
            # o que foi apagado depois da cópia completa está na auditoria
            for a in novas.get('auditoria', {}).values():
                if a['acao'] == 'delete' and a['tabela'] in cab['incrementais']:
                    tabelas.get(a['tabela'], {}).pop(a['registro_id'], None)
    return {t: list(v.values()) for t, v in tabelas.items()}


# A estrutura nova já nasce com o cadastro do CEJA vazio: ele dá lugar ao do backup. Se já houver uso, nada é tocado.
LIVRE = """
do $c$
declare t text;
begin
  if exists (select 1 from public.perfis) or exists (select 1 from public.turmas) or exists (select 1 from public.alunos) then
    raise exception 'esta escola já existe neste banco';
  end if;
  for t in select c.table_name from information_schema.columns c join information_schema.tables b using (table_schema, table_name)
            where c.table_schema = 'public' and c.column_name = 'escola_id' and b.table_type = 'BASE TABLE' loop
    execute format('delete from public.%I', t);
  end loop;
  delete from public.escolas;
end $c$;
"""
CONFERE = """
do $c$
declare f record; n bigint;
begin
  for f in select c.conrelid::regclass t, c.confrelid::regclass r, a.attname c, b.attname k from pg_constraint c
             join pg_attribute a on a.attrelid = c.conrelid and a.attnum = c.conkey[1] join pg_attribute b on b.attrelid = c.confrelid and b.attnum = c.confkey[1]
            where c.contype = 'f' and c.connamespace = 'public'::regnamespace and cardinality(c.conkey) = 1 loop
    execute format('select count(*) from %s x where x.%I is not null and not exists (select 1 from %s y where y.%I = x.%I)', f.t, f.c, f.r, f.k, f.c) into n;
    if n > 0 and f.r = 'auth.users'::regclass then raise notice 'AVISO: % conta(s) de % ainda sem login neste projeto', n, f.t;
    elsif n > 0 then raise exception 'vínculo quebrado: % linha(s) de %.% sem par em %', n, f.t, f.c, f.r; end if;
  end loop;
end $c$;
"""


def main():
    args = [a for a in sys.argv[1:] if a != '--ensaio']
    if len(args) != 2:
        sys.exit(__doc__)
    tabelas = ler(args[0])
    if len(tabelas.get('escolas', [])) != 1:
        sys.exit('O backup deve ter exatamente uma escola.')
    lit = lambda v: "'" + v.replace("'", "''") + "'"
    escola = tabelas['escolas'][0]['id']
    with os.fdopen(os.open(args[1], os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600), 'w', encoding='utf-8') as s:
        s.write("begin;\nset local standard_conforming_strings = on;\nset local session_replication_role = replica;\n")
        s.write(LIVRE)
        for t, linhas in tabelas.items():
            if not linhas:
                continue
            if not t.replace('_', '').isalnum():
                sys.exit('Nome de tabela inválido no arquivo.')
            cols = ', '.join('"' + c.replace('"', '""') + '"' for c in linhas[0])
            for i in range(0, len(linhas), 500):
                dados = lit(json.dumps(linhas[i:i + 500], ensure_ascii=False))
                s.write(f"insert into public.{t} ({cols}) overriding system value select {cols} from jsonb_populate_recordset(null::public.{t}, {dados}::jsonb);\n")
            s.write(f"do $c$ begin if (select count(*) from public.{t} where {'id' if t == 'escolas' else 'escola_id'} = {lit(escola)}) <> {len(linhas)} then raise exception 'faltam linhas em {t}'; end if; end $c$;\n")
            if isinstance(linhas[0]['id'], int):
                s.write(f"select setval(pg_get_serial_sequence('public.{t}', 'id'), (select max(id) from public.{t}));\n")
        s.write(CONFERE)
        s.write('rollback;\n' if '--ensaio' in sys.argv else 'commit;\n')
    print(f"{sum(map(len, tabelas.values()))} linhas em {len(tabelas)} tabelas")


if __name__ == '__main__':
    main()
