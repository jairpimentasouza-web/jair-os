"""API HTTP local do Cérebro (FastAPI). Escuta só em 127.0.0.1 por padrão.

    GET  /                 interface do cérebro (animação, voz, microfone, confirmações)
    GET  /classico         console web simples (texto + microfone)
    GET  /v1/saude         estado dos executores e do léxico
    GET  /v1/habilidades   catálogo de habilidades
    POST /v1/entender      {"texto"} → hipóteses (não executa)
    POST /v1/comando       {"texto", "sessao"?, "executar"?} → resposta falada + execução
    POST /v1/audio         arquivo de áudio (webm/ogg/wav/m4a) → transcrição + comando
    POST /v1/falar         {"texto"} → MP3 com a voz neural (a interface toca e anima o cérebro)
    WS   /v1/conversa      {"texto"} ↔ respostas; também recebe lembretes e o estado do ouvido

Com ``com_telegram`` e o PC pareado ao Jair OS, sobe junto o agente que atende "Jarvis, …" no
bot do Jair OS e manda os lembretes também para o Telegram.
"""
from __future__ import annotations

import asyncio
import contextlib
import os
import tempfile
import threading
from typing import Any, Dict, List, Set

from fastapi import Depends, FastAPI, File, Form, HTTPException, Request, UploadFile, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import HTMLResponse, Response
from pydantic import BaseModel, Field


from pathlib import Path

PAGINA_CEREBRO = Path(__file__).resolve().parent / "web" / "cerebro.html"


class PedidoFala(BaseModel):
    texto: str = Field(..., min_length=1, max_length=1500)


class PedidoTexto(BaseModel):
    texto: str = Field(..., min_length=1, max_length=4000)
    sessao: str = Field("api", max_length=80)
    executar: bool = True
    alternativas: List[str] = Field(default_factory=list, max_length=5)  # outras leituras do reconhecimento de voz


class PedidoOuvido(BaseModel):
    pausar_s: float = Field(0, ge=0, le=120)


def escolher_leitura(cerebro, texto: str, alternativas: List[str], sessao: str) -> str:
    """Entre as leituras do reconhecimento de voz, fica com a que o Jarvis entende melhor."""
    if not alternativas or cerebro.sessao(sessao).pendente is not None:
        return texto
    melhor, nota = texto, -1.0
    for i, t in enumerate([texto] + [a for a in alternativas if a and a != texto][:4]):
        hips = cerebro.entender(t, sessao).get("hipoteses") or []
        conf = float(hips[0]["confianca"]) if hips else 0.0
        conf -= 0.03 * i  # empate: a primeira leitura é a mais provável
        if conf > nota + 0.05:
            melhor, nota = t, conf
    return melhor


def criar_app(cerebro, com_voz: bool = True, com_ouvido: bool = False, microfone=None,
              com_telegram: bool = False) -> FastAPI:
    laco: Dict[str, Any] = {}
    sockets: Set[WebSocket] = set()
    ouvido: Dict[str, Any] = {"ativo": False, "erro": None, "assistente": None}
    estado: Dict[str, Any] = {"stt": None, "erro_stt": None}
    telegram: Dict[str, Any] = {"agente": None, "erro": None}

    def transmitir(msg: Dict[str, Any]) -> None:
        loop = laco.get("loop")
        if loop is None:
            return
        for ws in list(sockets):
            asyncio.run_coroutine_threadsafe(ws.send_json(msg), loop)

    def avisar_lembrete(item: Dict) -> None:
        transmitir({"tipo": "lembrete", "texto": item["texto"], "quando": item["quando"]})
        a = ouvido.get("assistente")
        if a is not None:
            a.falar("Lembrete: %s" % item["texto"])
        ag = telegram.get("agente")
        if ag is not None:
            def mandar() -> None:
                try:
                    from .telegram import enviar_telegram
                    enviar_telegram("⏰ Lembrete: %s" % item["texto"], fila=ag.fila)
                except Exception as e:  # noqa: BLE001
                    transmitir({"tipo": "estado", "texto": "Lembrete não foi ao Telegram: %s" % e})
            threading.Thread(target=mandar, daemon=True).start()

    def ligar_telegram() -> None:
        try:
            from .telegram.agente import AgenteTelegram
            from .telegram.fila import cliente_padrao
            fila = cliente_padrao(cerebro.config.pasta)
            if not fila.disp.pareado:
                telegram["erro"] = "PC não pareado (python -m cerebro telegram parear CODIGO)"
                return
            ag = AgenteTelegram(cerebro, fila, registro=lambda m: transmitir({"tipo": "telegram", "texto": m}))
            telegram["agente"] = ag
            ag.iniciar()
        except Exception as e:  # noqa: BLE001
            telegram["erro"] = "%s: %s" % (type(e).__name__, e)

    def ligar_ouvido() -> None:
        """Carrega Whisper e microfone e deixa o Jarvis ouvindo (em segundo plano)."""
        try:
            from .voz.assistente import AssistenteVoz
            from .voz.ouvido import Microfone
            from .voz.stt import TranscritorWhisper
            from .voz.tts import criar_voz
            cfg = cerebro.config
            transmitir({"tipo": "estado", "texto": "Carregando o reconhecimento de voz…"})
            if estado["stt"] is None:
                estado["stt"] = TranscritorWhisper(cfg.modelo_stt, computacao=cfg.computacao_stt, termos=cerebro.lexico.hotwords())
            rapido = TranscritorWhisper(cfg.modelo_stt_despertar, computacao=cfg.computacao_stt,
                                        termos=["Jarvis", "Jair"]) if cfg.modelo_stt_despertar else None
            voz = criar_voz(cfg.voz_tts, cfg.voz_say, cfg.velocidade_fala, cfg.modelo_piper, cfg.voz_neural, cfg.velocidade_neural)

            def registro(msg: str) -> None:
                transmitir({"tipo": "voz", "texto": msg})

            def ao_estado(e: str, nivel=None) -> None:
                transmitir({"tipo": "cerebro", "estado": e, "nivel": nivel})

            def ao_resposta(t, r) -> None:
                transmitir({"tipo": "resposta_voz", "transcricao": t.texto, "confianca": round(t.confianca, 3), **r.json()})

            if hasattr(voz, "ao_falar"):
                def ao_falar(pcm, taxa) -> None:
                    passo = max(1, int(taxa * 0.05))
                    niveis = [round(float(abs(pcm[i:i + passo]).mean()) * 6, 3) for i in range(0, len(pcm), passo)]
                    transmitir({"tipo": "fala", "passo": 0.05, "niveis": niveis[:1200]})
                voz.ao_falar = ao_falar

            a = AssistenteVoz(cerebro, estado["stt"], voz, None, cfg.janela_conversa_s, sessao="voz",
                              registro=registro, transcritor_rapido=rapido, bips=False,
                              ao_estado=ao_estado, ao_resposta=ao_resposta)
            ouvido["assistente"] = a
            ouvido["ativo"] = True
            transmitir({"tipo": "estado", "texto": "Ouvindo. Diga \"Jarvis…\""})
            a.rodar(microfone or Microfone())
        except Exception as e:  # noqa: BLE001 - sem microfone, a janela continua funcionando por texto
            ouvido["erro"] = "%s: %s" % (type(e).__name__, e)
            transmitir({"tipo": "estado", "texto": "Voz indisponível (%s). Use o campo de texto." % e})
        finally:
            ouvido["ativo"] = False

    @contextlib.asynccontextmanager
    async def ciclo(_app):
        laco["loop"] = asyncio.get_running_loop()
        cerebro.iniciar_lembretes(avisar_lembrete)
        if com_ouvido:
            threading.Thread(target=ligar_ouvido, name="jarvis-ouvido", daemon=True).start()
        if com_telegram:
            ligar_telegram()
        yield
        if telegram.get("agente") is not None:
            telegram["agente"].parar()
        if ouvido.get("assistente") is not None:
            ouvido["assistente"].parar()
        cerebro.lembretes.parar()

    app = FastAPI(title="Cérebro JOS (Jarvis)", version="1.0.0", lifespan=ciclo)
    app.add_middleware(CORSMiddleware, allow_origins=["http://127.0.0.1:3000", "http://localhost:3000"],
                       allow_methods=["GET", "POST"], allow_headers=["*"])
    token = cerebro.config.token_api
    trava = threading.Lock()

    def auth(request: Request) -> None:
        if not token:
            return
        h = request.headers.get("authorization", "")
        if h != "Bearer " + token and request.query_params.get("token") != token:
            raise HTTPException(401, "token inválido")

    def stt():
        if estado["stt"] is None and com_voz and estado["erro_stt"] is None:
            try:
                from .voz.stt import TranscritorWhisper
                cfg = cerebro.config
                estado["stt"] = TranscritorWhisper(cfg.modelo_stt, computacao=cfg.computacao_stt, termos=cerebro.lexico.hotwords())
            except Exception as e:  # noqa: BLE001
                estado["erro_stt"] = str(e)
        if estado["stt"] is None:
            raise HTTPException(503, "transcrição indisponível: %s" % (estado["erro_stt"] or "voz desativada"))
        return estado["stt"]

    @app.get("/", response_class=HTMLResponse)
    def pagina_cerebro() -> str:
        try:
            return PAGINA_CEREBRO.read_text(encoding="utf-8")
        except OSError:
            return CONSOLE

    @app.get("/classico", response_class=HTMLResponse)
    def console() -> str:
        return CONSOLE

    @app.post("/v1/falar")
    async def falar(p: PedidoFala, _: None = Depends(auth)) -> Response:
        """Voz neural para a interface; 503 quando não há internet (a página usa a voz do navegador)."""
        from .voz.tts import gerar_mp3
        cfg = cerebro.config
        try:
            dados = await asyncio.wait_for(gerar_mp3(p.texto, cfg.voz_neural, cfg.velocidade_neural), 10)
        except Exception as e:  # noqa: BLE001
            raise HTTPException(503, "voz neural indisponível: %s" % type(e).__name__)
        return Response(dados, media_type="audio/mpeg", headers={"cache-control": "no-store"})

    @app.get("/v1/saude")
    def saude(_: None = Depends(auth)) -> Dict[str, Any]:
        e = cerebro.estatisticas()
        e["voz"] = {"carregada": estado["stt"] is not None, "erro": estado["erro_stt"] or ouvido["erro"],
                    "modelo": cerebro.config.modelo_stt, "ouvindo": ouvido["ativo"]}
        e["lembretes_pendentes"] = len(cerebro.lembretes.pendentes())
        ag = telegram.get("agente")
        e["telegram"] = {"ativo": ag is not None, "atendidos": ag.atendidos if ag else 0, "erro": telegram["erro"]}
        e["rotina"] = bool(getattr(cerebro, "rotina", None))
        e["usuario"] = cerebro.config.nome_usuario
        e["jos_configurado"] = bool(getattr(cerebro.jos, "configurado", False))
        e["voz_neural"] = cerebro.config.voz_neural
        return e

    @app.get("/v1/habilidades")
    def habilidades(_: None = Depends(auth)) -> List[Dict[str, Any]]:
        return [{"id": h.id, "descricao": h.descricao, "risco": h.risco, "dominio": h.dominio,
                 "exemplos": h.exemplos[:3], "slots": list(h.slots)} for h in cerebro.motor.habilidades.values()]

    @app.post("/v1/entender")
    def entender(p: PedidoTexto, _: None = Depends(auth)) -> Dict[str, Any]:
        with trava:
            return cerebro.entender(p.texto, p.sessao)

    @app.post("/v1/comando")
    def comando(p: PedidoTexto, _: None = Depends(auth)) -> Dict[str, Any]:
        with trava:
            texto = escolher_leitura(cerebro, p.texto, p.alternativas, p.sessao)
            r = cerebro.processar(texto, sessao=p.sessao, executar=p.executar).json()
            r["ouvido_como"] = texto
            return r

    @app.post("/v1/ouvido")
    def ouvido_pausar(p: PedidoOuvido, _: None = Depends(auth)) -> Dict[str, Any]:
        """A janela está ouvindo pelo navegador: o microfone do servidor descansa por ``pausar_s``."""
        import time as _t
        a = ouvido.get("assistente")
        if a is not None:
            a.pausado_ate = _t.time() + p.pausar_s
        return {"ok": True, "servidor_ouvindo": bool(ouvido["ativo"]), "pausado_s": p.pausar_s if a is not None else 0}

    @app.post("/v1/audio")
    async def audio(arquivo: UploadFile = File(...), sessao: str = Form("api"), executar: bool = Form(True),
                    _: None = Depends(auth)) -> Dict[str, Any]:
        bruto = await arquivo.read()
        if not bruto or len(bruto) > 25_000_000:
            raise HTTPException(400, "áudio vazio ou grande demais")
        sufixo = os.path.splitext(arquivo.filename or "")[1][:6] or ".webm"
        with tempfile.NamedTemporaryFile(suffix=sufixo, delete=False) as f:
            f.write(bruto)
            caminho = f.name
        try:
            t = await asyncio.to_thread(lambda: stt().transcrever(caminho))
        finally:
            os.unlink(caminho)
        if t.vazia or cerebro.norm.eh_alucinacao(t.texto):
            return {"transcricao": t.texto, "confianca": t.confianca, "resposta": None}
        with trava:
            r = await asyncio.to_thread(cerebro.processar, t.texto, sessao, executar)
        return {"transcricao": t.texto, "confianca": round(t.confianca, 3), "resposta": r.json()}

    @app.websocket("/v1/conversa")
    async def conversa(ws: WebSocket) -> None:
        if token and ws.query_params.get("token") != token:
            await ws.close(code=4401)
            return
        await ws.accept()
        sockets.add(ws)
        try:
            while True:
                msg = await ws.receive_json()
                texto = str(msg.get("texto") or "").strip()
                if not texto:
                    continue
                r = await asyncio.to_thread(cerebro.processar, texto, str(msg.get("sessao") or "ws"), bool(msg.get("executar", True)))
                await ws.send_json({"tipo": "resposta", **r.json()})
        except WebSocketDisconnect:
            pass
        finally:
            sockets.discard(ws)

    return app


CONSOLE = """<!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Jarvis · Cérebro JOS</title>
<style>
:root{--fundo:#0f1115;--cartao:#181b22;--texto:#e8eaf0;--suave:#9aa3b2;--acento:#4f8cff;--ok:#2fbf71;--alerta:#e5a50a}
@media (prefers-color-scheme: light){:root{--fundo:#f4f6fa;--cartao:#fff;--texto:#14171f;--suave:#5b6474;--acento:#2563eb}}
*{box-sizing:border-box}body{margin:0;background:var(--fundo);color:var(--texto);font:16px/1.45 system-ui,-apple-system,"Segoe UI",sans-serif}
main{max-width:760px;margin:0 auto;padding:20px 16px 120px}h1{font-size:20px;margin:0 0 4px}p.sub{color:var(--suave);margin:0 0 18px}
#log{display:flex;flex-direction:column;gap:10px}.msg{background:var(--cartao);border-radius:12px;padding:10px 14px;max-width:88%}
.eu{align-self:flex-end;background:var(--acento);color:#fff}.meta{font-size:12px;color:var(--suave);margin-top:4px}
form{position:fixed;left:0;right:0;bottom:0;background:var(--fundo);padding:12px 16px;display:flex;gap:8px;max-width:760px;margin:0 auto}
input{flex:1;padding:12px;border-radius:10px;border:1px solid #3334;background:var(--cartao);color:var(--texto);font-size:16px}
button{padding:0 16px;border-radius:10px;border:0;background:var(--acento);color:#fff;font-size:16px;cursor:pointer}
button.gravando{background:#d33}
</style></head><body><main>
<h1>Jarvis</h1><p class="sub">Cérebro do Jair OS · <span id="estado">fale ou digite um comando</span></p><div id="log"></div></main>
<form id="f"><button type="button" id="mic" title="Segure para falar">🎙</button><input id="t" placeholder="Ex.: me lembra amanhã às 3 de ligar para a coordenação" autocomplete="off"><button>Enviar</button></form>
<script>
const log=document.getElementById('log'),t=document.getElementById('t'),mic=document.getElementById('mic');
function add(txt,eu,meta){const d=document.createElement('div');d.className='msg'+(eu?' eu':'');d.textContent=txt;if(meta){const m=document.createElement('div');m.className='meta';m.textContent=meta;d.appendChild(m)}log.appendChild(d);d.scrollIntoView()}
function falar(txt){try{const u=new SpeechSynthesisUtterance(txt);u.lang='pt-BR';speechSynthesis.cancel();speechSynthesis.speak(u)}catch(e){}}
function mostrar(r){if(!r){add('(não ouvi nada)',false);return}add(r.fala||'…',false,[r.estado,r.intencao,(r.confianca||0).toFixed(2),r.fonte].filter(Boolean).join(' · '));falar(r.fala)}
document.getElementById('f').onsubmit=async e=>{e.preventDefault();const x=t.value.trim();if(!x)return;t.value='';add(x,true);
 const r=await fetch('/v1/comando',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({texto:x,sessao:'console'})});mostrar(await r.json())};
let rec,partes=[];
mic.onclick=async()=>{if(rec&&rec.state==='recording'){rec.stop();return}
 const s=await navigator.mediaDevices.getUserMedia({audio:true});rec=new MediaRecorder(s);partes=[];
 rec.ondataavailable=e=>partes.push(e.data);rec.onstop=async()=>{mic.classList.remove('gravando');s.getTracks().forEach(x=>x.stop());
  const fd=new FormData();fd.append('arquivo',new Blob(partes,{type:'audio/webm'}),'fala.webm');fd.append('sessao','console');
  const r=await fetch('/v1/audio',{method:'POST',body:fd});const j=await r.json();if(j.transcricao)add(j.transcricao,true,'voz · conf. '+(j.confianca||0));mostrar(j.resposta)};
 rec.start();mic.classList.add('gravando')};
const est=document.getElementById('estado');
function conectar(){try{const ws=new WebSocket((location.protocol==='https:'?'wss://':'ws://')+location.host+'/v1/conversa');
 ws.onmessage=e=>{const m=JSON.parse(e.data);
  if(m.tipo==='lembrete'){add('⏰ Lembrete: '+m.texto,false)}
  else if(m.tipo==='estado'){est.textContent=m.texto}
  else if(m.tipo==='voz'){const t=m.texto||'';if(t.startsWith('🎙'))add(t.replace(/^🎙\\s*/,'').replace(/\\s*\\(conf\\.[^)]*\\)\\s*$/,''),true,'voz');else if(t.startsWith('🤖'))add(t.replace(/^🤖\\s*/,''),false,'Jarvis falou');else est.textContent=t}};
 ws.onclose=()=>setTimeout(conectar,2000)}catch(e){}}
conectar();
fetch('/v1/saude').then(r=>r.json()).then(s=>{if(s.voz&&s.voz.ouvindo)est.textContent='Ouvindo. Diga "Jarvis…"'}).catch(()=>{});
</script></body></html>"""
