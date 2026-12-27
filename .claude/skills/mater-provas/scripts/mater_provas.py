#!/usr/bin/env python3
"""Listas, testes e provas: folha limpa, sem cabeçalho de escola (padrão), ou, com --modelo, no
cabeçalho oficial da escola: Legacy School (atual) ou Escola Mater / Colégio São Conrado (antiga).
A escola é reconhecida pelo próprio arquivo do modelo.

O gerador não recria o layout: abre o próprio MODELO AVALIAÇÕES (Drive), preenche
somente os campos em vermelho do cabeçalho, remove o conteúdo de exemplo e escreve
as questões com a formatação do corpo do modelo (Tahoma 11, entrelinha 1,15).

Subcomandos:
  modelo  decodifica o modelo baixado pelo MCP do Google Drive e confere a geometria oficial
  gerar   monta DOCX + PDF do aluno, gabarito do professor, prévias PNG e manifesto, com gate de entrega
  figura  renderiza uma ilustração SVG em PNG de alta resolução, em tons de cinza para impressão P&B
  livro   localiza páginas de um assunto no PDF do livro e exporta texto + PNG de cada página
  acervo-sql  gera o SQL que grava questões transcritas no banco de questões do Jair OS
"""
import argparse
import base64
import copy
import datetime as dt
import hashlib
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import zipfile
from concurrent.futures import ThreadPoolExecutor
from decimal import Decimal, InvalidOperation
from pathlib import Path

from docx import Document
from docx.enum.table import WD_ROW_HEIGHT_RULE
from docx.enum.text import WD_ALIGN_PARAGRAPH, WD_LINE_SPACING
from docx.image.image import Image as DocxImage
from docx.oxml import OxmlElement
from docx.oxml.parser import oxml_parser
from docx.oxml.ns import qn
from docx.shared import Cm, Pt, RGBColor, Twips
from docx.text.run import Run
from lxml import etree

DRIVE_FILE_ID = "1ZfmTSo7m8h9kpnhzaut7GaoN6jAor9sY"
DRIVE_TITULO = "MODELO AVALIAÇÕES - Fund II e Médio.docx"

PAGINA = {"w": "11906", "h": "16838"}
MARGENS = {"top": "426", "right": "707", "bottom": "720", "left": "709"}
GRADE_CABECALHO = ["4943", "851", "2126", "2838"]

# texto do campo em vermelho no modelo -> chave preenchida a partir da especificação
CAMPOS = ["XºAno", "/Xª Série", "MATÉRIA", "  /03/2026", "SEU NOME", "TESTE/PROVA X", "3,0/7,0"]

FONTE_CORPO = "Tahoma"
TAMANHO_CORPO = 22  # meios-pontos (11 pt)
RECUO_ALTERNATIVA = 284  # twips, igual às alternativas do modelo
ENTRELINHA = 1.15  # w:line=276 lineRule=auto

LETRAS = "abcdefgh"
SEGMENTOS_COM_SITUACAO_PROBLEMA = {"fundamental2", "fundamental_ii", "medio", "ensino_medio"}


class ErroModelo(Exception):
    pass


# ---------------------------------------------------------------- utilidades

def sha256(caminho):
    return hashlib.sha256(Path(caminho).read_bytes()).hexdigest()


def decimal_br(valor, campo):
    try:
        return Decimal(str(valor).strip().replace(",", "."))
    except InvalidOperation:
        raise ValueError(f"{campo}: valor numérico inválido {valor!r}")


def formatar_br(d):
    texto = format(d.normalize(), "f")
    if "." not in texto:
        texto += ".0"
    return texto.replace(".", ",")


def lista_sem_nota(spec):
    """Lista de exercícios sem total de pontos: sai sem valores nas questões e com VALOR em branco."""
    return str(spec.get("tipo", "")).upper().startswith("LISTA") and not spec.get("total_pontos")


def valor_br(valor, campo="valor"):
    return "—" if valor is None else formatar_br(decimal_br(valor, campo))


def titulo_disciplina(texto):
    return " ".join(p if p.isdigit() else p.capitalize() for p in texto.split())


def nome_base(spec):
    if spec.get("titulo"):
        return re.sub(r'[\\/:*?"<>|]+', "-", str(spec.get("nome_arquivo") or spec["titulo"]))
    # regra do modelo: "Turma(Série/Ano) – Avaliação – Disciplina"
    return spec.get("nome_arquivo") or f"{spec['serie']} – {'Lista' if str(spec['tipo']).upper().startswith('LISTA') else 'Avaliação'} – {titulo_disciplina(spec['disciplina'])}"


def texto_alternativa(alt):
    """A alternativa é um texto ou {texto, imagem: {arquivo, largura_cm, origem}} (gráfico, esquema)."""
    return str(alt.get("texto") or "") if isinstance(alt, dict) else str(alt)


def paragrafos_de(texto):
    if isinstance(texto, list):
        return [str(t).strip() for t in texto if str(t).strip()]
    return [t.strip() for t in re.split(r"\n\s*\n", str(texto or "")) if t.strip()]


def carregar_spec(caminho):
    texto = Path(caminho).read_text(encoding="utf-8")
    if Path(caminho).suffix.lower() in {".yaml", ".yml"}:
        import yaml
        return yaml.safe_load(texto)
    return json.loads(texto)


# ---------------------------------------------------------------- modelo oficial

def decodificar_modelo(origem, destino):
    """Aceita o .docx ou o arquivo JSON salvo pelo download_file_content do MCP do Drive."""
    dados = Path(origem).read_bytes()
    if not dados.startswith(b"PK"):
        conteudo = json.loads(dados.decode("utf-8"))
        if isinstance(conteudo, dict) and "content" in conteudo:
            conteudo = conteudo["content"]
        dados = base64.b64decode(conteudo)
    if not dados.startswith(b"PK"):
        raise ErroModelo("o arquivo decodificado não é um .docx")
    Path(destino).parent.mkdir(parents=True, exist_ok=True)
    Path(destino).write_bytes(dados)


def conferir_modelo(caminho):
    erros, avisos = [], []
    doc = Document(caminho)
    sect = doc.sections[0]._sectPr
    pg = sect.find(qn("w:pgSz"))
    if pg is None or pg.get(qn("w:w")) != PAGINA["w"] or pg.get(qn("w:h")) != PAGINA["h"]:
        avisos.append("tamanho de página diferente do A4 do modelo conhecido")
    mar = sect.find(qn("w:pgMar"))
    if mar is None or any(mar.get(qn(f"w:{k}")) != v for k, v in MARGENS.items()):
        avisos.append("margens diferentes das do modelo conhecido (0,75/1,25/1,27/1,25 cm)")
    if sect.find(qn("w:pgBorders")) is None:
        avisos.append("modelo sem borda de página")
    if not doc.tables:
        erros.append("tabela do cabeçalho não encontrada")
        return erros, avisos
    grade = [g.get(qn("w:w")) for g in doc.tables[0]._tbl.tblGrid.findall(qn("w:gridCol"))]
    if grade != GRADE_CABECALHO:
        avisos.append(f"grade da tabela do cabeçalho mudou: {grade}")
    contagem = {c: 0 for c in CAMPOS}
    for run in runs_da_tabela(doc.tables[0]):
        if run.text in contagem:
            contagem[run.text] += 1
    for campo, n in contagem.items():
        if n != 1:
            erros.append(f"campo do cabeçalho {campo!r} aparece {n} vez(es) (esperado 1)")
    textos = [p.text.strip() for p in doc.paragraphs]
    for titulo in ("ESCOLA MATER", "COLÉGIO SÃO CONRADO"):
        if titulo not in textos:
            erros.append(f"título {titulo!r} não encontrado")
    if not any(t.startswith("Questão 1") for t in textos):
        avisos.append("questão de exemplo não encontrada; não foi possível conferir a fonte do corpo")
    else:
        p = next(p for p in doc.paragraphs if p.text.strip().startswith("Questão 1"))
        fontes = {r._r.rPr.rFonts.get(qn("w:ascii")) for r in p.runs if r._r.rPr is not None and r._r.rPr.rFonts is not None}
        if fontes != {FONTE_CORPO}:
            avisos.append(f"fonte do corpo no modelo agora é {fontes}; o gerador usa {FONTE_CORPO}")
    if cabecalho_com_logo(doc) is None:
        erros.append("cabeçalho de página com o logo não encontrado")
    return erros, avisos


def runs_da_tabela(tabela):
    # percorre o XML direto: row.cells repete células mescladas (gridSpan)
    for r in tabela._tbl.iter(qn("w:r")):
        yield Run(r, tabela)


def cabecalho_com_logo(doc):
    rels = doc.part.rels
    for ref in doc.sections[0]._sectPr.findall(qn("w:headerReference")):
        parte = rels[ref.get(qn("r:id"))].target_part
        if parte.element.findall(".//" + qn("w:drawing")):
            return ref.get(qn("r:id"))
    return None


# ---------------------------------------------------------------- cabeçalho

def preencher_cabecalho(doc, spec, preto):
    tipo = str(spec.get("tipo", "TESTE")).upper()
    valores = {
        "XºAno": spec["serie"],
        "/Xª Série": "",
        "MATÉRIA": spec["disciplina"].upper(),
        "  /03/2026": spec.get("data") or f"___/___/{spec.get('ano', dt.date.today().year)}",
        "SEU NOME": spec["professor"],
        "TESTE/PROVA X": f"{tipo} {spec['bimestre']}",
        "3,0/7,0": valor_br(spec.get("total_pontos"), "total_pontos"),
    }
    usados = set()
    for run in runs_da_tabela(doc.tables[0]):
        if run.text in valores and run.text not in usados:
            usados.add(run.text)
            run.text = valores[run.text]
            if preto:
                run.font.color.rgb = RGBColor(0, 0, 0)
    faltando = set(valores) - usados
    if faltando:
        raise ErroModelo(f"campos do cabeçalho não encontrados no modelo: {sorted(faltando)}")


def cabecalho_so_na_primeira_pagina(doc):
    """O logo do cabeçalho de página fica só na 1ª página (no modelo ele se repete e invade o texto)."""
    sect = doc.sections[0]._sectPr
    rid_logo = cabecalho_com_logo(doc)
    primeira = None
    for ref in sect.findall(qn("w:headerReference")):
        if ref.get(qn("w:type")) == "first":
            primeira = ref
        elif ref.get(qn("w:type")) == "default":
            sect.remove(ref)
    if primeira is None:
        primeira = OxmlElement("w:headerReference")
        primeira.set(qn("w:type"), "first")
        sect.insert(0, primeira)
    primeira.set(qn("r:id"), rid_logo)
    section = doc.sections[0]
    section.different_first_page_header_footer = True
    section.header.is_linked_to_previous = False  # cria um cabeçalho padrão vazio
    rodape = next((r for r in sect.findall(qn("w:footerReference")) if r.get(qn("w:type")) == "default"), None)
    if rodape is not None and not any(r.get(qn("w:type")) == "first" for r in sect.findall(qn("w:footerReference"))):
        primeiro = copy.deepcopy(rodape)
        primeiro.set(qn("w:type"), "first")
        rodape.addnext(primeiro)


def remover_exemplo_do_corpo(doc):
    corpo = doc.element.body
    filhos = list(corpo)
    alvo = next((i for i, el in enumerate(filhos)
                 if el.tag == qn("w:p") and "COLÉGIO SÃO CONRADO" in "".join(el.itertext())), None)
    if alvo is None:
        raise ErroModelo("parágrafo 'COLÉGIO SÃO CONRADO' não encontrado")
    for el in filhos[alvo + 1:]:
        if el.tag in (qn("w:p"), qn("w:tbl")):
            corpo.remove(el)


def garantir_lista_de_letras(doc):
    """Cria a lista "a)" das alternativas em numbering.xml."""
    numeracao = doc.part.numbering_part.element
    ids = [int(a.get(qn("w:abstractNumId"))) for a in numeracao.findall(qn("w:abstractNum"))]
    abstrato = etree.fromstring(
        f'<w:abstractNum xmlns:w="{numeracao.nsmap["w"]}" w:abstractNumId="{max(ids, default=0) + 1}">'
        '<w:multiLevelType w:val="singleLevel"/><w:lvl w:ilvl="0"><w:start w:val="1"/><w:numFmt w:val="lowerLetter"/>'
        '<w:lvlText w:val="%1)"/><w:lvlJc w:val="left"/></w:lvl></w:abstractNum>', parser=oxml_parser)
    primeiro = numeracao.find(qn("w:num"))
    if primeiro is None:
        numeracao.append(abstrato)
    else:
        primeiro.addprevious(abstrato)


def folha_limpa(spec):
    """Documento sem cabeçalho de escola: título, subtítulo opcional e número de página."""
    doc = Document()
    sec = doc.sections[0]
    sec.page_width, sec.page_height = Twips(int(PAGINA["w"])), Twips(int(PAGINA["h"]))
    sec.left_margin = sec.right_margin = sec.bottom_margin = Cm(1.8)
    sec.top_margin = Cm(1.5)
    garantir_lista_de_letras(doc)
    for texto, tamanho, negrito in ((spec["titulo"], 15, True), (spec.get("subtitulo"), 10.5, False)):
        if texto:
            p = doc.add_paragraph()
            p.alignment = WD_ALIGN_PARAGRAPH.CENTER
            p.paragraph_format.space_after = Pt(2)
            run = p.add_run(str(texto))
            run.font.name, run.font.size, run.bold = FONTE_CORPO, Pt(tamanho), negrito
    rodape = sec.footer.paragraphs[0]
    rodape.alignment = WD_ALIGN_PARAGRAPH.CENTER
    campo = OxmlElement("w:fldSimple")
    campo.set(qn("w:instr"), "PAGE")
    rodape._p.append(campo)
    return doc


# ---------------------------------------------------------------- Legacy School

LEGACY_DRIVE_ID = "1Pxvbr2UF7SnnWZNvPK73qvgYAQBcozrH"
LEGACY_TITULO = "_CABEÇALHO AVALIAÇÃO EF II E MEDIO (com borda).docx"
LEGACY_FAIXA = "AV1 - MATÉRIA - 0º ANO ou 0ª SÉRIE - 1º BIMESTRE"
LEGACY_CINZA = "534F59"  # cor da faixa do cabeçalho
LEGACY_MARGEM = 1134  # 2 cm: a mesma das provas em uso na escola (o arquivo do cabeçalho traz 3 cm)
LEGACY_LARGURA = 11910 - 2 * LEGACY_MARGEM


def textos_do_xml(el):
    return "".join(t.text or "" for t in el.iter(qn("w:t")))


def modelo_legacy(caminho):
    """O cabeçalho da Legacy se reconhece pela faixa 'AV1 - MATÉRIA - …'."""
    return any(LEGACY_FAIXA == textos_do_xml(t._tbl).strip() for t in Document(caminho).tables)


def grau_legacy(spec):
    """'1ª SÉRIE EM' no campo GRADE; '1ª SÉRIE' na faixa."""
    serie = str(spec["serie"]).upper().replace(" EM", "").strip()
    return serie, f"{serie} EM" if "SÉRIE" in serie else serie


def periodo_legacy(spec):
    """'1º BIMESTRE'; recuperação e prova final informam o período por extenso ('1º SEMESTRE', '2027')."""
    return str(spec.get("periodo") or f"{spec['bimestre']}º BIMESTRE").upper()


def unidade_legacy(spec):
    return f"Legacy School - {spec.get('unidade') or 'Barra da Tijuca'}"


def cabecalho_legacy(doc, spec):
    """Preenche o cabeçalho oficial, apaga as instruções do modelo e ajusta margens e rodapé."""
    serie, grau = grau_legacy(spec)
    campos = {"TEACHER:": f" TEACHER: {str(spec['professor']).upper()}", "GRADE:": f" GRADE: {grau}",
              LEGACY_FAIXA: f"{str(spec['tipo']).upper()} - {spec['disciplina'].upper()} - {serie} - {periodo_legacy(spec)}"}
    if spec.get("data"):
        campos["DATE:"] = f" DATE: {spec['data']}"
    faixa = None
    for tabela in doc.tables:
        for t in tabela._tbl.iter(qn("w:t")):
            for inicio in [c for c in campos if (t.text or "").strip().startswith(c)]:
                t.text = campos.pop(inicio)
                t.set("{http://www.w3.org/XML/1998/namespace}space", "preserve")
                if inicio == LEGACY_FAIXA:
                    faixa = tabela._tbl
    if campos:
        raise ErroModelo(f"campos do cabeçalho da Legacy não encontrados: {sorted(campos)}")
    corpo = doc.element.body
    depois = list(corpo)[list(corpo).index(faixa) + 1:]
    for el in depois:
        if el.tag in (qn("w:p"), qn("w:tbl")):
            corpo.remove(el)
    # margens de 2 cm; o logo está preso à margem, então recua a diferença para não sair do lugar
    sec = doc.sections[0]
    antiga, topo = sec.left_margin, sec.top_margin
    sec.left_margin = sec.right_margin = sec.top_margin = sec.bottom_margin = Twips(LEGACY_MARGEM)
    for h in corpo.iter(qn("wp:positionH")):
        if h.get("relativeFrom") == "column":
            desloc = h.find(qn("wp:posOffset"))
            desloc.text = str(int(desloc.text) + antiga - sec.left_margin)
    # na 1ª página um cabeçalho de página vazio mantém a altura original, onde as tabelas do modelo se ancoram
    sec.different_first_page_header_footer = True
    calco = sec.first_page_header.paragraphs[0].paragraph_format
    calco.space_before = calco.space_after = Pt(0)
    calco.line_spacing = Twips(round((topo - sec.header_distance) / 635))
    calco.line_spacing_rule = WD_LINE_SPACING.EXACTLY
    sec.footer_distance = Cm(1.1)
    for rodape in (sec.first_page_footer, sec.footer):
        p = rodape.paragraphs[0]
        p.alignment = WD_ALIGN_PARAGRAPH.CENTER
        nome = f"{titulo_disciplina(spec['disciplina'])} | {grau.replace('SÉRIE', 'Série')} | {str(spec['tipo']).upper()} - {periodo_legacy(spec).capitalize()}"
        texto_colorido(p, f"{unidade_legacy(spec)} | {nome} | Página ", 8, "555555")
        for tipo, conteudo in (("begin", None), (None, "PAGE"), ("end", None)):
            r = texto_colorido(p, "", 8, "555555")
            el = OxmlElement("w:fldChar" if tipo else "w:instrText")
            if tipo:
                el.set(qn("w:fldCharType"), tipo)
            else:
                el.text = conteudo
            r._r.append(el)
    # lista "a)" exigida pelo Corpo (o modelo só tem marcadores)
    garantir_lista_de_letras(doc)


def texto_colorido(p, texto, tamanho, cor, negrito=False, italico=False):
    r = p.add_run(texto)
    r.font.name, r.font.size, r.bold, r.italic = "Arial", Pt(tamanho), negrito, italico
    r.font.color.rgb = RGBColor.from_string(cor)
    return r


# ---------------------------------------------------------------- texto e fórmulas

MARCAS = re.compile(
    r"\\\((?P<math>.+?)\\\)"
    r"|\*\*(?P<b>.+?)\*\*"
    r"|\*(?P<i>[^*\n]+?)\*"
    r"|\^\{(?P<sup>[^}]*)\}"
    r"|_\{(?P<sub>[^}]*)\}"
)
ESCAPES = {"\\*": "\ue000", "\\^": "\ue001", "\\_": "\ue002"}


def restaurar_escapes(texto):
    for marca, substituto in ESCAPES.items():
        texto = texto.replace(substituto, marca)
    return texto


def formulas_do_texto(texto):
    return [m.group("math").strip() for m in MARCAS.finditer(texto or "") if m.group("math")]


def converter_formulas(latex):
    """Converte LaTeX em OMML (equação nativa do Word) numa única chamada ao pandoc."""
    latex = list(dict.fromkeys(latex))
    if not latex:
        return {}
    if not shutil.which("pandoc"):
        raise ErroModelo("há fórmulas \\( \\) na especificação, mas o pandoc não está instalado")
    markdown = "\n\n".join(f"${f}$" for f in latex)
    with tempfile.TemporaryDirectory() as tmp:
        saida = Path(tmp) / "formulas.docx"
        subprocess.run(["pandoc", "-f", "markdown", "-t", "docx", "-o", str(saida)],
                       input=markdown.encode("utf-8"), check=True, capture_output=True)
        xml = zipfile.ZipFile(saida).read("word/document.xml")
    paragrafos = etree.fromstring(xml).find(qn("w:body")).findall(qn("w:p"))
    resultado = {}
    for formula, p in zip(latex, paragrafos):
        omath = p.find(".//" + qn("m:oMath"))
        if omath is None:
            raise ErroModelo(f"o pandoc não conseguiu converter a fórmula: {formula}")
        for mr in omath.iter(qn("m:r")):
            rpr = mr.find(qn("w:rPr"))
            if rpr is None:
                rpr = OxmlElement("w:rPr")
                mrpr = mr.find(qn("m:rPr"))
                mr.insert(0 if mrpr is None else 1, rpr)
            for tag in ("w:sz", "w:szCs"):
                el = rpr.find(qn(tag))
                if el is None:
                    el = OxmlElement(tag)
                    rpr.append(el)
                el.set(qn("w:val"), str(TAMANHO_CORPO))
        resultado[formula] = omath
    return resultado


def propriedades_run(negrito=False, italico=False, vertical=None):
    rpr = OxmlElement("w:rPr")
    fontes = OxmlElement("w:rFonts")
    for atributo in ("ascii", "eastAsia", "hAnsi", "cs"):
        fontes.set(qn(f"w:{atributo}"), FONTE_CORPO)
    rpr.append(fontes)
    if negrito:
        rpr.append(OxmlElement("w:b"))
        rpr.append(OxmlElement("w:bCs"))
    if italico:
        rpr.append(OxmlElement("w:i"))
        rpr.append(OxmlElement("w:iCs"))
    for tag in ("w:sz", "w:szCs"):
        el = OxmlElement(tag)
        el.set(qn("w:val"), str(TAMANHO_CORPO))
        rpr.append(el)
    if vertical:
        el = OxmlElement("w:vertAlign")
        el.set(qn("w:val"), vertical)
        rpr.append(el)
    return rpr


def adicionar_run(p, texto, negrito=False, italico=False, vertical=None):
    for i, linha in enumerate(texto.split("\n")):
        if i:
            r = p.add_run()
            r._r.insert(0, propriedades_run(negrito, italico, vertical))
            r.add_break()
        if linha:
            for marca, original in ESCAPES.items():
                linha = linha.replace(original, marca[1])
            r = p.add_run(linha)
            r._r.insert(0, propriedades_run(negrito, italico, vertical))


def escrever_texto(p, texto, formulas, negrito=False, italico=False):
    for marca, substituto in ESCAPES.items():
        texto = texto.replace(marca, substituto)
    pos = 0
    for m in MARCAS.finditer(texto):
        if m.start() > pos:
            adicionar_run(p, texto[pos:m.start()], negrito, italico)
        if m.group("math"):
            p._p.append(copy.deepcopy(formulas[restaurar_escapes(m.group("math").strip())]))
        elif m.group("b"):
            escrever_texto(p, m.group("b"), formulas, True, italico)
        elif m.group("i"):
            escrever_texto(p, m.group("i"), formulas, negrito, True)
        elif m.group("sup") is not None:
            adicionar_run(p, m.group("sup"), negrito, italico, "superscript")
        else:
            adicionar_run(p, m.group("sub"), negrito, italico, "subscript")
        pos = m.end()
    if pos < len(texto):
        adicionar_run(p, texto[pos:], negrito, italico)


# ---------------------------------------------------------------- corpo

class Corpo:
    def __init__(self, doc, formulas, base):
        self.doc = doc
        self.formulas = formulas
        self.base = base
        numeracao = doc.part.numbering_part.element
        self.numeracao = numeracao
        self.abstrato_letras = next(
            (a.get(qn("w:abstractNumId")) for a in numeracao.findall(qn("w:abstractNum"))
             if a.find(qn("w:lvl")).find(qn("w:numFmt")).get(qn("w:val")) == "lowerLetter"),
            None)
        if self.abstrato_letras is None:
            raise ErroModelo("lista 'a)' do modelo não encontrada em numbering.xml")

    def nova_lista(self):
        """Cada questão reinicia as alternativas em a)."""
        ids = [int(n.get(qn("w:numId"))) for n in self.numeracao.findall(qn("w:num"))]
        num = OxmlElement("w:num")
        num.set(qn("w:numId"), str(max(ids) + 1))
        abstrato = OxmlElement("w:abstractNumId")
        abstrato.set(qn("w:val"), self.abstrato_letras)
        num.append(abstrato)
        sobrescrita = OxmlElement("w:lvlOverride")
        sobrescrita.set(qn("w:ilvl"), "0")
        inicio = OxmlElement("w:startOverride")
        inicio.set(qn("w:val"), "1")
        sobrescrita.append(inicio)
        num.append(sobrescrita)
        limpeza = self.numeracao.find(qn("w:numIdMacAtCleanup"))
        if limpeza is None:
            self.numeracao.append(num)
        else:
            limpeza.addprevious(num)
        return max(ids) + 1

    def paragrafo(self, alinhamento=None, manter_com_proximo=False, lista=None):
        p = self.doc.add_paragraph()
        fmt = p.paragraph_format
        fmt.line_spacing = ENTRELINHA
        fmt.space_before = Pt(0)
        fmt.space_after = Pt(0)
        if manter_com_proximo:
            fmt.keep_with_next = True
            fmt.keep_together = True
        if lista is not None:
            num_pr = p._p.get_or_add_pPr().get_or_add_numPr()
            num_pr.get_or_add_ilvl().val = 0
            num_pr.get_or_add_numId().val = lista
            fmt.left_indent = Twips(RECUO_ALTERNATIVA)
            fmt.first_line_indent = Twips(-RECUO_ALTERNATIVA)
        if alinhamento is not None:
            fmt.alignment = alinhamento
        marca = propriedades_run()
        p._p.get_or_add_pPr().append(marca)
        return p

    def linhas_em_branco(self, n, manter_com_proximo=False):
        for _ in range(n):
            self.paragrafo(manter_com_proximo=manter_com_proximo)

    def imagem(self, img):
        p = self.paragrafo(WD_ALIGN_PARAGRAPH.CENTER, manter_com_proximo=True)
        p.add_run().add_picture(str(self.base / img["arquivo"]), width=Cm(float(img.get("largura_cm", 8))))

    def questao(self, numero, q):
        """Enunciado, figuras, alternativas/itens e espaço de resposta ficam juntos na mesma página."""
        if q.get("secao"):
            p = self.paragrafo(manter_com_proximo=True)
            p.paragraph_format.space_after = Pt(4)
            adicionar_run(p, str(q["secao"]), negrito=True)
        paragrafos = paragrafos_de(q["enunciado"])
        valor = f" ({valor_br(q['valor'])})" if q.get("valor") is not None else ""
        imagens = q.get("imagens") or ([q["imagem"]] if q.get("imagem") else [])
        for i, texto in enumerate(paragrafos):
            p = self.paragrafo(WD_ALIGN_PARAGRAPH.JUSTIFY, manter_com_proximo=True)
            if i == 0:
                adicionar_run(p, f"Questão {numero} – ", negrito=True)
                if q.get("rotulo"):
                    adicionar_run(p, f"{q['rotulo'].strip()} ")
            # cada linha vira um parágrafo: quebra dentro de texto justificado estica as palavras
            primeira, *demais = texto.split("\n")
            escrever_texto(p, primeira, self.formulas)
            for linha in demais:
                p = self.paragrafo(WD_ALIGN_PARAGRAPH.JUSTIFY, manter_com_proximo=True)
                escrever_texto(p, linha, self.formulas)
            if valor and i == len(paragrafos) - 1:
                adicionar_run(p, valor)
            # a figura entra depois do parágrafo indicado (padrão: depois do enunciado inteiro)
            for img in imagens:
                if int(img.get("apos_paragrafo", len(paragrafos))) == i + 1:
                    self.imagem(img)
        if q.get("alternativas"):
            lista = self.nova_lista()
            for alt in q["alternativas"]:
                p = self.paragrafo(lista=lista, manter_com_proximo=True)
                escrever_texto(p, texto_alternativa(alt), self.formulas)
                if isinstance(alt, dict) and alt.get("imagem"):
                    img = alt["imagem"]
                    p.add_run().add_picture(str(self.base / img["arquivo"]), width=Cm(float(img.get("largura_cm", 4))))
        if q.get("itens"):
            lista = self.nova_lista()
            for item in q["itens"]:
                p = self.paragrafo(WD_ALIGN_PARAGRAPH.JUSTIFY, lista=lista, manter_com_proximo=True)
                escrever_texto(p, str(item["texto"]), self.formulas)
                if item.get("valor") is not None:
                    adicionar_run(p, f" ({formatar_br(decimal_br(item['valor'], 'valor do item'))})")
                self.linhas_em_branco(int(item.get("espaco_linhas", 4)), manter_com_proximo=True)
        padrao = 3 if q.get("tipo") == "objetiva" else (0 if q.get("itens") else 7)
        self.linhas_em_branco(max(int(q.get("espaco_linhas", padrao)), 1), manter_com_proximo=True)
        self.doc.paragraphs[-1].paragraph_format.keep_with_next = False


class CorpoLegacy(Corpo):
    """Corpo das provas da Legacy: 'QUESTÃO 01 | 0,8 ponto', alternativas A–E e caixas de resposta."""

    adaptada = False

    def tabela(self, colunas, borda=None):
        t = self.doc.add_table(rows=1, cols=colunas)
        t.autofit = False
        pr = t._tbl.tblPr
        bordas = OxmlElement("w:tblBorders")
        for lado in ("top", "left", "bottom", "right"):
            el = OxmlElement(f"w:{lado}")
            for k, v in (("val", "single" if borda else "nil"), ("sz", "6"), ("space", "0"), ("color", borda or "auto")):
                el.set(qn(f"w:{k}"), v)
            bordas.append(el)
        pr.append(bordas)
        largura = Twips(LEGACY_LARGURA // colunas)
        for coluna in t.columns:
            coluna.width = largura
            for celula in coluna.cells:
                celula.width = largura
        t.rows[0]._tr.get_or_add_trPr().append(OxmlElement("w:cantSplit"))
        return t

    def formatar(self, p, depois=0):
        f = p.paragraph_format
        f.space_before, f.space_after, f.line_spacing = Pt(0), Pt(depois), ENTRELINHA
        f.keep_with_next = f.keep_together = True
        return p

    def respiro(self, pontos, manter=True):
        f = self.doc.add_paragraph().paragraph_format
        f.space_before = f.space_after = Pt(0)
        f.line_spacing, f.line_spacing_rule = Pt(pontos), WD_LINE_SPACING.EXACTLY
        f.keep_with_next = manter

    def caixa(self, rotulo, linhas):
        t = self.tabela(1, "8A94A8")
        t.rows[0].height_rule, t.rows[0].height = WD_ROW_HEIGHT_RULE.AT_LEAST, Cm(0.6 * linhas)
        texto_colorido(self.formatar(t.cell(0, 0).paragraphs[0]), rotulo, 8, "777777")

    def orientacao(self, texto):
        t = self.tabela(1, LEGACY_CINZA)
        p = self.formatar(t.cell(0, 0).paragraphs[0], 4)
        p.paragraph_format.space_before = Pt(4)
        p.alignment = WD_ALIGN_PARAGRAPH.CENTER
        escrever_texto(p, texto, self.formulas)
        self.respiro(10)

    def alternativas(self, alternativas):
        textos = [texto_alternativa(a) for a in alternativas]
        figuras = [a.get("imagem") if isinstance(a, dict) else None for a in alternativas]
        visivel = [re.sub(r"\\\(|\\\)|\\[a-zA-Z]+|[{}^_\\]", "", t) for t in textos]
        if len(alternativas) == 5 and (all(figuras) or max(map(len, visivel)) <= 14):  # lado a lado
            colunas = 3 if all(figuras) else 5  # gráficos precisam de largura para os números dos eixos
            t = self.tabela(colunas)
            if all(figuras):
                t.add_row()._tr.get_or_add_trPr().append(OxmlElement("w:cantSplit"))
            for celula, letra, texto, figura in zip([c for linha in t.rows for c in linha.cells], "ABCDE", textos, figuras):
                margens = OxmlElement("w:tcMar")
                for lado in ("left", "right"):
                    el = OxmlElement(f"w:{lado}")
                    el.set(qn("w:w"), "40")
                    el.set(qn("w:type"), "dxa")
                    margens.append(el)
                celula._tc.get_or_add_tcPr().append(margens)
                p = self.formatar(celula.paragraphs[0])
                adicionar_run(p, f"{letra}. ", negrito=True)
                escrever_texto(p, texto, self.formulas)
                if figura:
                    p = self.formatar(celula.add_paragraph())
                    p.add_run().add_picture(str(self.base / figura["arquivo"]), width=Cm(min(float(figura.get("largura_cm", 4)), 5)))
            return
        for letra, texto, figura in zip("ABCDE", textos, figuras):
            p = self.formatar(self.doc.add_paragraph(), 6 if self.adaptada else 1)
            p.alignment = self.alinhamento()
            p.paragraph_format.left_indent, p.paragraph_format.first_line_indent = Cm(1), Cm(-0.6)
            p.paragraph_format.tab_stops.add_tab_stop(Cm(1))
            adicionar_run(p, f"{letra}.", negrito=True)
            p.add_run("\t")
            escrever_texto(p, texto, self.formulas)
            if figura:
                p.add_run().add_picture(str(self.base / figura["arquivo"]), width=Cm(float(figura.get("largura_cm", 4))))

    def questao(self, numero, q):
        valor = decimal_br(q["valor"], "valor")
        p = self.formatar(self.doc.add_paragraph(), 3)
        p.paragraph_format.page_break_before = bool(q.get("nova_pagina"))
        texto_colorido(p, f"QUESTÃO {numero:02d}", 11, LEGACY_CINZA, negrito=True)
        texto_colorido(p, f"  |  {pontos_br(valor)}", 11, LEGACY_CINZA)
        bordas = OxmlElement("w:pBdr")
        base = OxmlElement("w:bottom")
        for k, v in (("val", "single"), ("sz", "6"), ("space", "1"), ("color", LEGACY_CINZA)):
            base.set(qn(f"w:{k}"), v)
        bordas.append(base)
        ppr = p._p.get_or_add_pPr()
        ppr.insert_element_before(bordas, "w:shd", "w:tabs", "w:suppressAutoHyphens", "w:spacing", "w:ind", "w:jc", "w:rPr")
        paragrafos = paragrafos_de(q["enunciado"])
        imagens = q.get("imagens") or ([q["imagem"]] if q.get("imagem") else [])
        for i, texto in enumerate(paragrafos):
            for j, linha in enumerate(texto.split("\n")):
                p = self.formatar(self.doc.add_paragraph(), 6 if self.adaptada else 3)
                p.alignment = self.alinhamento()
                if i == j == 0 and q.get("rotulo"):
                    adicionar_run(p, f"{q['rotulo'].strip()} ", negrito=True)
                escrever_texto(p, linha, self.formulas)
            for img in imagens:
                if int(img.get("apos_paragrafo", len(paragrafos))) == i + 1:
                    self.imagem(img)
        discursiva = q.get("tipo") == "discursiva"
        linhas = int(q.get("espaco_linhas", 6 if discursiva and not q.get("itens") else 0))
        if q.get("alternativas"):
            self.alternativas(q["alternativas"])
        for letra, item in zip("ABCDEFGH", q.get("itens") or []):
            p = self.formatar(self.doc.add_paragraph(), 3)
            p.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
            adicionar_run(p, f"{letra}. ", negrito=True)
            for j, linha in enumerate(str(item["texto"]).split("\n")):
                if j:  # quebra dentro de texto justificado estica as palavras
                    p = self.formatar(self.doc.add_paragraph(), 3)
                    p.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
                escrever_texto(p, linha, self.formulas)
            if item.get("valor") is not None:
                adicionar_run(p, f" ({pontos_br(decimal_br(item['valor'], 'valor do item'))})", negrito=True)
            self.caixa("Resolução:", int(item.get("espaco_linhas", 4)))
            self.respiro(5)
        if linhas:
            if not discursiva:
                self.respiro(5)
            self.caixa("Resolução:" if discursiva else "Cálculos:", linhas)
        self.respiro(20 if self.adaptada else 11, manter=False)

    def alinhamento(self):  # texto adaptado fica à esquerda: o justificado abre buracos entre as palavras
        return WD_ALIGN_PARAGRAPH.LEFT if self.adaptada else WD_ALIGN_PARAGRAPH.JUSTIFY

    def encerrar(self):
        p = self.doc.add_paragraph()
        p.alignment = WD_ALIGN_PARAGRAPH.CENTER
        texto_colorido(p, "Boa prova!", 10, LEGACY_CINZA, italico=not self.adaptada)


def pontos_br(valor):
    return f"{formatar_br(valor)} ponto{'s' if valor >= 2 else ''}"


# ---------------------------------------------------------------- validação da especificação

def validar_spec(spec, base, com_modelo=True, legacy=False):
    erros, avisos = [], []
    if not com_modelo:
        spec["tipo"] = spec.get("tipo") or "LISTA"
    sem_nota = lista_sem_nota(spec)
    obrigatorios = ("tipo", "periodo" if legacy and spec.get("periodo") else "bimestre", "serie", "disciplina", "professor", "total_pontos", "questoes")
    for campo in obrigatorios if com_modelo else ("titulo", "total_pontos", "questoes"):
        if campo == "total_pontos" and sem_nota:
            continue
        if not spec.get(campo):
            erros.append(f"campo obrigatório ausente: {campo}")
    if erros:
        return erros, avisos, {}
    politica = spec.get("politica_questoes", "fonte")
    if politica not in {"fonte", "autoral_autorizado"}:
        erros.append("politica_questoes deve ser 'fonte' ou 'autoral_autorizado'")
    soma = Decimal(0)
    qtd_alternativas = set()
    distribuicao = {}
    tem_situacao_problema = False
    imagens = []
    for n, q in enumerate(spec["questoes"], 1):
        rot = f"Questão {n}"
        tipo = q.get("tipo")
        if tipo not in {"objetiva", "discursiva"}:
            erros.append(f"{rot}: tipo deve ser 'objetiva' ou 'discursiva'")
        if not paragrafos_de(q.get("enunciado")):
            erros.append(f"{rot}: enunciado vazio")
        if sem_nota and (q.get("valor") is not None or any(i.get("valor") is not None for i in q.get("itens") or [])):
            erros.append(f"{rot}: tem valor, mas a lista não tem total_pontos (informe o total ou tire os valores)")
        try:
            valor = Decimal(1) if sem_nota else decimal_br(q.get("valor"), f"{rot} valor")
            if valor <= 0:
                raise ValueError(f"{rot}: valor deve ser positivo")
            soma += valor
            if not sem_nota and q.get("itens") and all(i.get("valor") is not None for i in q["itens"]):
                soma_itens = sum(decimal_br(i["valor"], f"{rot} item") for i in q["itens"])
                if soma_itens != valor:
                    erros.append(f"{rot}: itens somam {formatar_br(soma_itens)}, valor da questão é {formatar_br(valor)}")
        except ValueError as e:
            erros.append(str(e))
        if q.get("autoral"):
            if politica != "autoral_autorizado":
                erros.append(f"{rot}: questão autoral sem autorização (politica_questoes: fonte)")
            else:
                avisos.append(f"{rot}: questão autoral — exige revisão do professor antes da aplicação")
        elif not str(q.get("fonte", "")).strip():
            erros.append(f"{rot}: sem 'fonte' (proveniência obrigatória: livro/capítulo/página, caderno ou banca/ano)")
        if tipo == "objetiva":
            alternativas = q.get("alternativas") or []
            if not 2 <= len(alternativas) <= len(LETRAS):
                erros.append(f"{rot}: objetiva precisa de 2 a {len(LETRAS)} alternativas")
            qtd_alternativas.add(len(alternativas))
            gabarito = str(q.get("gabarito", "")).strip().lower().rstrip(")")
            if len(gabarito) != 1 or gabarito not in LETRAS[:len(alternativas)]:
                erros.append(f"{rot}: gabarito ausente ou fora das alternativas")
            else:
                distribuicao[gabarito] = distribuicao.get(gabarito, 0) + 1
        elif tipo == "discursiva" and not (q.get("gabarito") or q.get("resposta_esperada")):
            avisos.append(f"{rot}: discursiva sem resposta esperada no gabarito do professor")
        if not q.get("resolucao"):
            avisos.append(f"{rot}: sem resolução registrada (a auditoria científica precisa da resolução)")
        texto_total = " ".join(paragrafos_de(q.get("enunciado")) + [texto_alternativa(a) for a in q.get("alternativas") or []])
        n_alt = len(q.get("alternativas") or [])
        if legacy and tipo == "objetiva" and not (3 <= n_alt <= 5 if spec.get("adaptada") else n_alt == 5):
            erros.append(f"{rot}: a Legacy pede " + ("de 3 a 5 alternativas na prova adaptada" if spec.get("adaptada")
                                                     else "5 alternativas do 9º ano à 3ª série"))
        if legacy and spec.get("adaptada") and re.search(r"(?<![*\\])\*(?!\*)[^*\n]+\*(?!\*)", texto_total):
            erros.append(f"{rot}: a prova adaptada não usa itálico")
        if not legacy and re.search(r"formul[áa]rio|gloss[áa]rio", texto_total, re.I):
            erros.append(f"{rot}: o modelo proíbe fórmulas/glossário na prova")
        if q.get("situacao_problema"):
            tem_situacao_problema = True
        figuras_alternativas = [a["imagem"] for a in q.get("alternativas") or [] if isinstance(a, dict) and a.get("imagem")]
        for img in (q.get("imagens") or ([q["imagem"]] if q.get("imagem") else [])) + figuras_alternativas:
            caminho = base / str(img.get("arquivo", ""))
            if not caminho.is_file():
                erros.append(f"{rot}: imagem não encontrada: {caminho}")
                continue
            n_par = len(paragrafos_de(q.get("enunciado")))
            if not 1 <= int(img.get("apos_paragrafo", n_par)) <= max(n_par, 1):
                erros.append(f"{rot}: apos_paragrafo deve estar entre 1 e {n_par}")
            largura = float(img.get("largura_cm", 8))
            px = DocxImage.from_file(str(caminho)).px_width
            dpi = px / (largura / 2.54)
            imagens.append({"questao": n, "arquivo": str(img["arquivo"]), "dpi_efetivo": round(dpi)})
            if dpi < 150:
                erros.append(f"{rot}: imagem {img['arquivo']} com {dpi:.0f} dpi no tamanho impresso (mínimo 150)")
            elif dpi < 220:
                avisos.append(f"{rot}: imagem {img['arquivo']} com {dpi:.0f} dpi (recomendado ≥ 220)")
            origem = str(img.get("origem", "")).lower()
            if not origem:
                avisos.append(f"{rot}: imagem sem 'origem' declarada")
            elif re.search(r"\bfoto", origem) and not re.search(r"\bsem\s+fotos?\b", origem):
                erros.append(f"{rot}: o modelo não aceita fotos de documentos/livros")
    total = soma if sem_nota else decimal_br(spec["total_pontos"], "total_pontos")
    if soma != total:
        erros.append(f"soma dos valores ({formatar_br(soma)}) diferente do total de pontos ({formatar_br(total)})")
    if len(qtd_alternativas) > 1:
        avisos.append(f"objetivas com quantidades diferentes de alternativas: {sorted(qtd_alternativas)}")
    segmento = str(spec.get("segmento", "medio")).lower()
    lista = str(spec["tipo"]).upper().startswith("LISTA")
    if legacy and spec.get("adaptada") and "ADAPTADA" not in str(spec["tipo"]).upper():
        erros.append("a prova adaptada precisa trazer ADAPTADA no tipo")
    if legacy and str(spec["tipo"]).upper() == "AV1 ADAPTADA" and total != 8:
        erros.append("a AV1 da Legacy vale 8,0 pontos (os outros 2,0 são do Estudo Orientado)")
    if legacy and str(spec["tipo"]).upper() == "AV1":
        if total != 8:
            erros.append("a AV1 da Legacy vale 8,0 pontos (os outros 2,0 são do Estudo Orientado)")
        if {q.get("tipo") for q in spec["questoes"]} != {"objetiva", "discursiva"}:
            erros.append("a AV1 da Legacy pede ao menos uma objetiva e uma discursiva")
    if com_modelo and not legacy and not lista and segmento in SEGMENTOS_COM_SITUACAO_PROBLEMA and not tem_situacao_problema:
        erros.append("o modelo exige ao menos uma questão com situação-problema (marque situacao_problema: true)")
    if distribuicao:
        maior = max(distribuicao.values())
        if len(distribuicao) > 1 and maior > 2 * min(distribuicao.values()) + 1:
            avisos.append(f"gabarito concentrado: {dict(sorted(distribuicao.items()))}")
    return erros, avisos, {"soma": None if sem_nota else formatar_br(soma), "distribuicao_gabarito": dict(sorted(distribuicao.items())),
                           "imagens": imagens}


# ---------------------------------------------------------------- saída

def docx_sem_fontes_embutidas(origem, destino):
    """Remove as fontes TrueType embutidas (~3 MB). Tahoma/Arial existem no Windows, macOS e Google Docs."""
    with zipfile.ZipFile(origem) as zin, zipfile.ZipFile(destino, "w", zipfile.ZIP_DEFLATED) as zout:
        for item in zin.infolist():
            if item.filename.startswith("word/fonts/"):
                continue
            dados = zin.read(item.filename)
            if item.filename == "word/fontTable.xml":
                dados = re.sub(rb"<w:embed(Regular|Bold|Italic|BoldItalic)\b[^>]*/>", b"", dados)
            elif item.filename == "word/_rels/fontTable.xml.rels":
                dados = re.sub(rb"<Relationship\b[^>]*/>", b"", dados)
            elif item.filename == "word/settings.xml":
                dados = dados.replace(b"<w:embedTrueTypeFonts/>", b"")
            zout.writestr(item, dados)


def libreoffice_math_instalado():
    """Sem o módulo Math, o LibreOffice descarta as equações OMML ao gerar o PDF."""
    soffice = shutil.which("soffice")
    if not soffice:
        return False
    raiz = Path(soffice).resolve().parent.parent
    return any(raiz.rglob("libsmlo.*"))


def renderizar_pdf(docx, pasta):
    perfil = Path(tempfile.mkdtemp(prefix="lo-mater-"))
    try:
        subprocess.run(["soffice", f"-env:UserInstallation=file://{perfil}", "--headless",
                        "--convert-to", "pdf", "--outdir", str(pasta), str(docx)],
                       check=True, capture_output=True, timeout=180)
    finally:
        shutil.rmtree(perfil, ignore_errors=True)
    return Path(pasta) / (Path(docx).stem + ".pdf")


def auditar_pdf(pdf, spec, erros, avisos, legacy=False):
    info = subprocess.run(["pdfinfo", str(pdf)], capture_output=True, text=True).stdout
    paginas = int(re.search(r"Pages:\s+(\d+)", info).group(1))
    fontes = subprocess.run(["pdffonts", str(pdf)], capture_output=True, text=True).stdout
    if FONTE_CORPO == "Tahoma" and "Tahoma" not in fontes:
        avisos.append("o PDF foi renderizado sem Tahoma (fonte substituta); confira o DOCX no Word")
    texto = subprocess.run(["pdftotext", "-layout", str(pdf), "-"], capture_output=True, text=True).stdout
    for campo in ("XºAno", "Xª Série", "MATÉRIA", "SEU NOME", "TESTE/PROVA", "3,0/7,0", "/03/2026") if not legacy else (
            "MATÉRIA", "0º ANO", "0ª SÉRIE", "Parnasianismo", "Formatação do texto"):
        if campo in texto:
            erros.append(f"campo do modelo não preenchido no PDF: {campo!r}")
    posicoes = []
    for n in range(1, len(spec["questoes"]) + 1):
        titulo = f"QUESTÃO {n:02d}" if legacy else f"Questão {n} –"
        achados = [m.start() for m in re.finditer(titulo, texto)]
        if len(achados) != 1:
            erros.append(f"'{titulo}' aparece {len(achados)} vez(es) no PDF")
        else:
            posicoes.append(achados[0])
    if posicoes != sorted(posicoes):
        erros.append("questões fora de ordem no PDF")
    if legacy:  # o manual da escola proíbe dividir questão entre páginas
        ultima = 0
        for n, pagina in enumerate(texto.split("\f")[:paginas], 1):
            if n > 1 and not pagina.strip().startswith("QUESTÃO"):
                erros.append(f"questão {ultima} dividida entre as páginas {n - 1} e {n}: use nova_pagina: true nela")
            ultima = max([ultima, *map(int, re.findall(r"QUESTÃO (\d+)", pagina))])
    return paginas


def gerar_previas(pdf, pasta):
    pasta.mkdir(parents=True, exist_ok=True)
    for antigo in pasta.glob("pagina-*.png"):
        antigo.unlink()
    subprocess.run(["pdftoppm", "-r", "80", "-png", str(pdf), str(pasta / "pagina")], check=True)
    return sorted(pasta.glob("pagina-*.png"))


def gerar_gabarito(spec, formulas, destino, legacy=False):
    doc = Document()
    sec = doc.sections[0]
    sec.page_width, sec.page_height = Twips(int(PAGINA["w"])), Twips(int(PAGINA["h"]))
    for lado in ("left_margin", "right_margin", "top_margin", "bottom_margin"):
        setattr(sec, lado, Cm(2))
    estilo = doc.styles["Normal"]
    estilo.font.name = FONTE_CORPO
    estilo.font.size = Pt(11)
    estilo.element.rPr.rFonts.set(qn("w:eastAsia"), FONTE_CORPO)
    tipo = str(spec.get("tipo", "TESTE")).upper()
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    r = p.add_run("GABARITO DO PROFESSOR — USO INTERNO, NÃO DISTRIBUIR")
    r.bold = True
    if spec.get("titulo"):
        doc.add_paragraph(str(spec["titulo"])).alignment = WD_ALIGN_PARAGRAPH.CENTER
    else:
        escola = unidade_legacy(spec) if legacy else "Escola Mater / Colégio São Conrado"
        periodo = periodo_legacy(spec) if legacy and spec.get("periodo") else f"{spec['bimestre']}º BIM"
        doc.add_paragraph(f"{escola} — {tipo} {periodo} — {spec['serie']} — "
                          f"{spec['disciplina'].upper()} — Prof. {spec['professor']} — Total: "
                          f"{valor_br(spec.get('total_pontos'), 'total_pontos')}")
    # segunda coluna: nível de Bloom, assunto ou valor, conforme o que a especificação traz
    coluna, rotulo = next(((c, r) for c, r in (("bloom", "Nível de Bloom"), ("assunto", "Assunto"))
                           if any(q.get(c) for q in spec["questoes"])), (None, "Valor"))
    abertas = any(q.get("tipo") == "discursiva" for q in spec["questoes"])
    tabela = doc.add_table(rows=1, cols=4)
    tabela.style = "Table Grid"
    for celula, texto in zip(tabela.rows[0].cells, ("Questão", rotulo, "Resposta", "Fonte")):
        celula.paragraphs[0].add_run(texto).bold = True
    for n, q in enumerate(spec["questoes"], 1):
        resposta = str(q.get("gabarito") or q.get("resposta_esperada") or "—")
        if q.get("tipo") == "objetiva":
            resposta = resposta.strip().lower().rstrip(")") + ")"
        linha = tabela.add_row().cells
        linha[0].text = str(n)
        linha[1].text = str(q.get(coluna) or "—") if coluna else valor_br(q.get("valor"))
        escrever_texto(linha[2].paragraphs[0], resposta, formulas)
        linha[3].text = "AUTORAL (revisar)" if q.get("autoral") else str(q.get("fonte", ""))
    tabela.autofit = False
    larguras = [Cm(x) for x in ((2.2, 3.4, 6.8, 4.6) if coluna and abertas else (2.2, 3.6, 2.4, 8.8) if coluna else (1.8, 1.6, 7.6, 6.0))]
    for coluna, largura in zip(tabela.columns, larguras):  # o LibreOffice lê a grade; o Word, as células
        coluna.width = largura
        for celula in coluna.cells:
            celula.width = largura
    doc.add_paragraph()
    titulo = doc.add_paragraph()
    titulo.add_run("Resoluções").bold = True
    for n, q in enumerate(spec["questoes"], 1):
        if not q.get("resolucao"):
            continue
        for i, texto in enumerate(paragrafos_de(q["resolucao"])):
            p = doc.add_paragraph()
            if i == 0:
                adicionar_run(p, f"Questão {n} – ", negrito=True)
            escrever_texto(p, texto, formulas)
    doc.save(destino)


RENDER_SVG_JS = """
const { chromium } = require('playwright');
const fs = require('fs');
(async () => {
  const [svg, png, w, h, escala] = process.argv.slice(1);
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: +w, height: +h }, deviceScaleFactor: +escala });
  await page.setContent('<html><body style="margin:0;background:#fff">' + fs.readFileSync(svg, 'utf8') + '</body></html>');
  await page.screenshot({ path: png, clip: { x: 0, y: 0, width: +w, height: +h } });
  await browser.close();
})().catch(e => { console.error(e.message); process.exit(1); });
"""


def comando_figura(args):
    from PIL import Image

    svg = Path(args.svg)
    tag = re.search(r"<svg\b[^>]*>", svg.read_text(encoding="utf-8"))
    medidas = {k: re.search(rf'\b{k}="([\d.]+)', tag.group(0)) if tag else None for k in ("width", "height")}
    if not all(medidas.values()):
        raise ErroModelo("o <svg> precisa de width e height em px")
    largura, altura = (float(medidas[k].group(1)) for k in ("width", "height"))
    escala = args.largura_cm / 2.54 * args.dpi / largura
    png = svg.with_suffix(".png")
    try:
        subprocess.run(["node", "-e", RENDER_SVG_JS, str(svg), str(png), str(largura), str(altura), f"{escala:.4f}"],
                       check=True, capture_output=True, text=True, timeout=120)
    except (FileNotFoundError, subprocess.CalledProcessError) as e:
        raise ErroModelo(f"falha ao renderizar com Node + Playwright (npm i -g playwright): {getattr(e, 'stderr', e)}")
    imagem = Image.open(png)
    imagem = imagem.convert("RGB").quantize(64) if args.cores else imagem.convert("L").quantize(16, dither=Image.Dither.NONE)
    imagem.save(png, optimize=True, dpi=(args.dpi, args.dpi))
    largura_px = imagem.size[0]
    print(json.dumps({"png": str(png), "px": list(imagem.size), "bytes": png.stat().st_size,
                      "dpi_efetivo": round(largura_px / (args.largura_cm / 2.54)),
                      "fonte_minima_px_para_9pt": round(0.3175 * largura / args.largura_cm)},
                     ensure_ascii=False, indent=2))
    return 0


def comando_livro(args):
    pdf = Path(args.pdf)
    info = subprocess.run(["pdfinfo", str(pdf)], capture_output=True, text=True, check=True).stdout
    total = int(re.search(r"Pages:\s+(\d+)", info).group(1))
    if args.buscar:
        texto = subprocess.run(["pdftotext", "-layout", str(pdf), "-"], capture_output=True, text=True, check=True).stdout
        padrao = re.compile(args.buscar, re.I)
        achados = []
        for n, pagina in enumerate(texto.split("\f"), 1):
            hits = padrao.findall(pagina)
            if hits:
                linha = next((l.strip() for l in pagina.splitlines() if padrao.search(l)), "")
                achados.append({"pagina": n, "ocorrencias": len(hits), "trecho": linha[:120]})
        print(json.dumps({"paginas_no_livro": total, "achados": achados}, ensure_ascii=False, indent=2))
        return 0
    if not args.paginas or not args.saida:
        raise ErroModelo("use --buscar REGEX ou --paginas A-B --saida PASTA")
    inicio, _, fim = args.paginas.partition("-")
    inicio, fim = int(inicio), int(fim or inicio)
    saida = Path(args.saida)
    saida.mkdir(parents=True, exist_ok=True)
    fim = min(fim, total)
    if not 1 <= inicio <= fim:
        raise ErroModelo(f"intervalo de páginas inválido: o PDF tem {total} página(s)")
    texto = subprocess.run(["pdftotext", "-layout", "-f", str(inicio), "-l", str(fim), str(pdf), "-"],
                           capture_output=True, text=True, check=True).stdout
    for n, pagina in zip(range(inicio, fim + 1), texto.split("\f")):
        (saida / f"pagina-{n:03d}.txt").write_text(pagina, encoding="utf-8")

    def imagem(n):
        subprocess.run(["pdftoppm", "-r", str(args.dpi), "-png", "-singlefile", "-f", str(n), "-l", str(n),
                        str(pdf), str(saida / f"pagina-{n:03d}")], check=True, capture_output=True)

    with ThreadPoolExecutor(min(os.cpu_count() or 1, 8)) as fila:
        list(fila.map(imagem, range(inicio, fim + 1)))
    print(json.dumps({"saida": str(saida), "paginas": list(range(inicio, fim + 1))}, ensure_ascii=False))
    return 0


def impressao_digital(q):
    texto = " ".join(paragrafos_de(q.get("enunciado")) + [texto_alternativa(a) for a in q.get("alternativas") or []])
    texto = re.sub(r"[*^_{}\\]", "", texto)
    return hashlib.sha256(re.sub(r"\s+", " ", texto).strip().lower().encode("utf-8")).hexdigest()


def comando_acervo_sql(args):
    acervo = carregar_spec(args.acervo)
    fonte = acervo.get("fonte_jair_os", "Poliedro P+ Conteudos")
    if not acervo.get("disciplina"):
        raise ErroModelo("informe a 'disciplina' do acervo (ex.: Matemática)")
    if "$mp$" in fonte:
        raise ErroModelo("o texto contém a sequência reservada $mp$")
    linhas = []
    for q in acervo["questoes"]:
        if not paragrafos_de(q.get("enunciado")) or q.get("pagina") is None:
            raise ErroModelo(f"questão sem enunciado ou página: {q.get('numero')}")
        alternativas = [{"label": LETRAS[i].upper(), "text": texto_alternativa(a)} for i, a in enumerate(q.get("alternativas") or [])]
        metadados = {"livro_id": acervo.get("livro_id"), "livro": acervo.get("livro"), "pagina": q["pagina"],
                     "numero": q.get("numero"), "capitulo": acervo.get("capitulo"),
                     "transcrito_por": "claude-code mater-provas", "transcrito_em": dt.date.today().isoformat()}
        valores = {
            "ref": f"POLIEDRO-{str(acervo.get('livro_id', 'livro'))[:8]}-p{q['pagina']}-ex{q.get('numero', '?')}",
            "banca": q.get("banca") or "POLIEDRO",
            "ano": str(int(q["ano"])) if q.get("ano") else "null",
            "materia": acervo["disciplina"],
            "assunto": q.get("assunto") or acervo.get("assunto", ""),
            "subassunto": q.get("subassunto", ""),
            "series": "{" + ",".join(f'"{x}"' for x in acervo.get("series", [])) + "}",
            "tipo": "multiple_choice" if alternativas else "open",
            "enunciado": "\n\n".join(paragrafos_de(q["enunciado"])),
            "opcoes": json.dumps(alternativas, ensure_ascii=False),
            "gabarito": (str(q.get("gabarito") or "").strip().rstrip(")").upper() if alternativas
                         else str(q.get("resposta_esperada") or q.get("gabarito") or "")),
            "resolucao": "\n\n".join(paragrafos_de(q.get("resolucao"))),
            "imagem": "true" if q.get("imagem") or q.get("imagens") else "false",
            "oficial": "official" if q.get("banca") else "unknown",
            "fidelidade": q.get("fidelidade", "verified_text_only"),
            "tags": "{" + ",".join(f'"{t}"' for t in ["mater", "poliedro", *acervo.get("tags", [])]) + "}",
            "fp": impressao_digital(q),
            "meta": json.dumps(metadados, ensure_ascii=False),
        }
        for chave in ("enunciado", "opcoes", "gabarito", "resolucao", "meta", "assunto", "subassunto", "materia", "banca", "ref"):
            if "$mp$" in valores[chave]:
                raise ErroModelo("o texto contém a sequência reservada $mp$")
        linhas.append(
            "($mp${ref}$mp$, $mp${banca}$mp$, {ano}::int, $mp${materia}$mp$, $mp${assunto}$mp$, $mp${subassunto}$mp$, "
            "'{series}'::text[], '{tipo}', $mp${enunciado}$mp$, $mp${opcoes}$mp$::jsonb, $mp${gabarito}$mp$, "
            "$mp${resolucao}$mp$, {imagem}, '{oficial}', '{fidelidade}', '{tags}'::text[], '{fp}', $mp${meta}$mp$::jsonb)"
            .format(**valores))
    # A fonte é recriada se tiver sido apagada: sem ela, o insert não gravaria nada e não daria erro.
    chave_fonte = f"poliedro:{hashlib.sha256(fonte.encode('utf-8')).hexdigest()[:16]}"
    sql = (
        "insert into jair_os.question_sources (owner_id, drive_file_id, drive_url, title, source_kind, ingestion_status)\n"
        f"select d.owner_id, '{chave_fonte}', 'https://livro-digital.p4ed.com/', $mp${fonte}$mp$, 'collection', 'partial'\n"
        "from (select distinct owner_id from jair_os.question_sources) d\n"
        f"where not exists (select 1 from jair_os.question_sources where title = $mp${fonte}$mp$)\n"
        "on conflict (owner_id, drive_file_id) do nothing;\n"
        "insert into jair_os.questions (owner_id, source_id, source_question_ref, exam_board, exam_year, subject, topic, "
        "subtopic, series_suggested, question_type, statement, options, answer_key, solution, has_image, official_status, "
        "fidelity_status, audit_status, tags, fingerprint, metadata)\n"
        "select s.owner_id, s.id, v.ref, v.banca, v.ano, v.materia, v.assunto, v.subassunto, v.series, v.tipo, v.enunciado, "
        "v.opcoes, nullif(v.gabarito, ''), nullif(v.resolucao, ''), v.imagem, v.oficial, v.fidelidade, 'pending', v.tags, "
        "v.fp, v.meta\nfrom jair_os.question_sources s cross join (values\n" + ",\n".join(linhas) +
        "\n) as v(ref, banca, ano, materia, assunto, subassunto, series, tipo, enunciado, opcoes, gabarito, resolucao, "
        "imagem, oficial, fidelidade, tags, fp, meta)\n"
        f"where s.title = $mp${fonte}$mp$\non conflict (owner_id, fingerprint) do nothing\nreturning source_question_ref;"
    )
    if args.saida:
        Path(args.saida).write_text(sql, encoding="utf-8")
        print(json.dumps({"sql": args.saida, "questoes": len(linhas)}, ensure_ascii=False))
    else:
        print(sql)
    return 0


def comando_modelo(args):
    destino = Path(args.saida)
    decodificar_modelo(args.origem, destino)
    erros, avisos = conferir_modelo(destino)
    print(json.dumps({"modelo": str(destino), "sha256": sha256(destino), "erros": erros, "avisos": avisos},
                     ensure_ascii=False, indent=2))
    return 1 if erros else 0


def comando_gerar(args):
    spec_path = Path(args.spec)
    spec = carregar_spec(spec_path)
    base = spec_path.parent
    global FONTE_CORPO
    if not args.modelo:
        FONTE_CORPO = "Arial"
    elif not Path(args.modelo).is_file():
        raise ErroModelo(f"modelo não encontrado em {args.modelo}: baixe-o do Drive (Legacy: file ID {LEGACY_DRIVE_ID}; Mater: {DRIVE_FILE_ID})")
    legacy = bool(args.modelo) and modelo_legacy(args.modelo)
    if legacy:
        FONTE_CORPO = "Arial"
    erros, avisos, resumo = validar_spec(spec, base, com_modelo=bool(args.modelo), legacy=legacy)
    erros_modelo, avisos_modelo = conferir_modelo(args.modelo) if args.modelo and not legacy else ([], [])
    erros += erros_modelo
    avisos += [f"modelo: {a}" for a in avisos_modelo]
    if erros or args.so_validar:
        print(json.dumps({"gate": "BLOQUEADO" if erros else "ESPECIFICAÇÃO OK", "erros": erros,
                          "avisos": avisos, **resumo}, ensure_ascii=False, indent=2))
        return 1 if erros else 0

    saida = Path(args.saida)
    saida.mkdir(parents=True, exist_ok=True)
    nome = nome_base(spec)
    textos = []
    for q in spec["questoes"]:
        textos += paragrafos_de(q.get("enunciado")) + [texto_alternativa(a) for a in q.get("alternativas") or []]
        textos += [str(i.get("texto", "")) for i in q.get("itens") or []]
        textos += paragrafos_de(q.get("resolucao")) + [str(q.get("gabarito") or q.get("resposta_esperada") or "")]
    formulas = converter_formulas([f for t in textos for f in formulas_do_texto(t)])
    if formulas and not libreoffice_math_instalado():
        raise ErroModelo("há fórmulas \\( \\), mas o LibreOffice está sem o módulo Math e as apagaria do PDF: "
                         "sudo apt-get install -y libreoffice-math")

    if legacy:
        doc = Document(args.modelo)
        cabecalho_legacy(doc, spec)
    elif args.modelo:
        doc = Document(args.modelo)
        preencher_cabecalho(doc, spec, preto=args.cabecalho_preto)
        cabecalho_so_na_primeira_pagina(doc)
        remover_exemplo_do_corpo(doc)
    else:
        doc = folha_limpa(spec)
    corpo = (CorpoLegacy if legacy else Corpo)(doc, formulas, base)
    if legacy:
        corpo.adaptada = bool(spec.get("adaptada"))
        corpo.respiro(8)
        if spec.get("orientacao"):
            corpo.orientacao(spec["orientacao"])
    else:
        corpo.linhas_em_branco(1)
    for n, q in enumerate(spec["questoes"], 1):
        corpo.questao(n, q)
    if legacy:
        corpo.encerrar()

    gab_docx = saida / f"{nome} – GABARITO PROFESSOR.docx"
    gerar_gabarito(spec, formulas, gab_docx, legacy)
    with tempfile.TemporaryDirectory() as tmp, ThreadPoolExecutor(2) as fila:
        com_fontes = Path(tmp) / f"{nome}.docx"
        doc.save(com_fontes)
        gabarito = fila.submit(renderizar_pdf, gab_docx, saida)
        pdf = renderizar_pdf(com_fontes, tmp)  # renderiza com as fontes do modelo embutidas
        gab_pdf = gabarito.result()
        shutil.move(str(pdf), saida / f"{nome}.pdf")
        docx_final = saida / f"{nome}.docx"
        if args.docx_com_fontes:
            shutil.copy(com_fontes, docx_final)
        else:
            docx_sem_fontes_embutidas(com_fontes, docx_final)
    pdf = saida / f"{nome}.pdf"
    paginas = auditar_pdf(pdf, spec, erros, avisos, legacy)
    previas = gerar_previas(pdf, saida / "previa")

    manifesto = {
        "gate": "BLOQUEADO" if erros else "APROVADO (falta inspeção visual de todas as páginas)",
        "gerado_em": dt.datetime.now().isoformat(timespec="seconds"),
        "modelo": {"drive_file_id": LEGACY_DRIVE_ID if legacy else DRIVE_FILE_ID,
                   "titulo": LEGACY_TITULO if legacy else DRIVE_TITULO, "sha256": sha256(args.modelo)} if args.modelo else None,
        "avaliacao": {k: spec.get(k) for k in ("tipo", "bimestre", "serie", "disciplina", "professor",
                                               "data", "total_pontos", "segmento", "politica_questoes")},
        "paginas": paginas,
        **resumo,
        "questoes": [{"numero": n, "tipo": q.get("tipo"), "valor": q.get("valor"), "fonte": q.get("fonte"),
                      "rotulo": q.get("rotulo"), "autoral": bool(q.get("autoral")),
                      "situacao_problema": bool(q.get("situacao_problema")), "bloom": q.get("bloom"),
                      "gabarito": q.get("gabarito") or q.get("resposta_esperada")}
                     for n, q in enumerate(spec["questoes"], 1)],
        "arquivos": {p.name: {"sha256": sha256(p), "bytes": p.stat().st_size}
                     for p in (docx_final, pdf, gab_docx, gab_pdf)},
        "previas": [str(p) for p in previas],
        "erros": erros,
        "avisos": avisos,
    }
    caminho_manifesto = saida / f"{nome} – manifesto.json"
    caminho_manifesto.write_text(json.dumps(manifesto, ensure_ascii=False, indent=2), encoding="utf-8")
    print(json.dumps({"gate": manifesto["gate"], "paginas": paginas, "saida": str(saida),
                      "arquivos": list(manifesto["arquivos"]), "previas": manifesto["previas"],
                      "erros": erros, "avisos": avisos}, ensure_ascii=False, indent=2))
    return 1 if erros else 0


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = parser.add_subparsers(dest="comando", required=True)
    m = sub.add_parser("modelo", help="decodifica e confere o modelo oficial baixado do Drive")
    m.add_argument("origem", help=".docx ou JSON salvo pelo download_file_content do MCP do Drive")
    m.add_argument("--saida", required=True, help="caminho do .docx do modelo a gravar")
    m.set_defaults(func=comando_modelo)
    g = sub.add_parser("gerar", help="gera a avaliação a partir de uma especificação JSON/YAML")
    g.add_argument("spec")
    g.add_argument("--modelo", help="cabeçalho oficial da escola (.docx da Legacy ou do Mater); sem ele, folha limpa")
    g.add_argument("--saida", required=True, help="pasta de saída")
    g.add_argument("--so-validar", action="store_true", help="só valida a especificação e o modelo")
    g.add_argument("--cabecalho-preto", action="store_true", help="campos preenchidos em preto (padrão: cor do modelo)")
    g.add_argument("--docx-com-fontes", action="store_true", help="mantém as fontes embutidas do modelo (~3 MB)")
    g.set_defaults(func=comando_gerar)
    f = sub.add_parser("figura", help="renderiza uma ilustração SVG em PNG de alta resolução")
    f.add_argument("svg", help="arquivo .svg com width/height em px; o PNG sai ao lado")
    f.add_argument("--largura-cm", type=float, required=True, help="largura que a figura terá na prova")
    f.add_argument("--dpi", type=int, default=400)
    f.add_argument("--cores", action="store_true", help="mantém cores (padrão: 16 tons de cinza)")
    f.set_defaults(func=comando_figura)
    lv = sub.add_parser("livro", help="localiza páginas no PDF do livro e exporta texto + PNG")
    lv.add_argument("pdf")
    lv.add_argument("--buscar", help="expressão regular, ex.: 'ímã|bússola|polo magnético'")
    lv.add_argument("--paginas", help="intervalo, ex.: 120-128")
    lv.add_argument("--saida", help="pasta para pagina-NNN.txt/.png")
    lv.add_argument("--dpi", type=int, default=150)
    lv.set_defaults(func=comando_livro)
    ac = sub.add_parser("acervo-sql", help="gera o SQL de gravação no banco de questões do Jair OS")
    ac.add_argument("acervo", help="YAML/JSON com as questões transcritas (livro_id, pagina, numero…)")
    ac.add_argument("--saida", help="arquivo .sql (padrão: imprime)")
    ac.set_defaults(func=comando_acervo_sql)
    args = parser.parse_args()
    try:
        sys.exit(args.func(args))
    except (ErroModelo, ValueError, OSError, subprocess.CalledProcessError) as e:
        print(json.dumps({"gate": "BLOQUEADO", "erros": [str(e)]}, ensure_ascii=False, indent=2))
        sys.exit(1)


if __name__ == "__main__":
    main()
