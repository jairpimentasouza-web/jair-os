import subprocess

import pytest

from robo import avatar


def _ff(*a):
    subprocess.run(["ffmpeg", "-v", "error", "-y", *a], check=True)


def _pixel(video, t, x, y):
    r = subprocess.run(["ffmpeg", "-v", "error", "-ss", str(t), "-i", str(video), "-frames:v", "1",
                        "-vf", f"crop=1:1:{x}:{y},format=rgb24", "-f", "rawvideo", "pipe:1"], capture_output=True, check=True)
    return tuple(r.stdout[:3])


def test_sem_chave_falha_cedo(monkeypatch):
    monkeypatch.delenv("HEYGEN_API_KEY", raising=False)
    with pytest.raises(avatar.ErroAvatar):
        avatar.verificar_config()


def test_gera_uma_vez_e_reaproveita(tmp_path, monkeypatch):
    monkeypatch.setenv("HEYGEN_API_KEY", "x")
    monkeypatch.setenv("ROBO_HEYGEN_AVATAR", "look1")
    wav = tmp_path / "fala.wav"
    _ff("-f", "lavfi", "-i", "sine=duration=1", str(wav))
    pedidos = []

    class Resp:
        status_code = 200
        content = b"mp4"

        def __init__(self, dados):
            self.dados = dados

        def json(self):
            return {"data": self.dados}

    def post(url, **kw):
        pedidos.append((url, kw.get("json")))
        return Resp({"asset_id": "a1"} if url.endswith("/v3/assets") else {"video_id": "v1"})

    monkeypatch.setattr(avatar.requests, "post", post)
    monkeypatch.setattr(avatar.requests, "get", lambda url, **kw: Resp({"status": "completed", "video_url": "http://v"}))
    c1 = avatar.gerar_clipe(wav, tmp_path / "av")
    c2 = avatar.gerar_clipe(wav, tmp_path / "av")
    assert c1 == c2 and c1.read_bytes() == b"mp4"
    assert len(pedidos) == 2  # um envio de áudio e um pedido de vídeo
    assert pedidos[1][1]["audio_asset_id"] == "a1" and pedidos[1][1]["avatar_id"] == "look1"


def test_sobrepor_so_dentro_da_cena(tmp_path):
    base, clipe = tmp_path / "base.mp4", tmp_path / "clipe.mp4"
    _ff("-f", "lavfi", "-i", "color=black:s=640x360:r=15:d=6", "-f", "lavfi", "-i", "sine=duration=6",
        "-pix_fmt", "yuv420p", "-shortest", str(base))
    _ff("-f", "lavfi", "-i", "color=blue:s=320x320:r=25:d=1", "-pix_fmt", "yuv420p", str(clipe))
    avatar.sobrepor(base, [(clipe, 2.0, 2.0)], 640, 360, 15, 0.45)
    lado = int(360 * 0.28) // 2 * 2
    x = 640 - round(640 * 0.028) - lado // 2
    y = 360 - round(360 * 0.19) - lado // 2
    azul = lambda t: _pixel(base, t, x, y)[2] > 200
    assert not azul(1.0)
    assert azul(2.2) and azul(3.8)  # quadro parado cobre a folga e o fim da cena
    assert not azul(5.0)
    dur = float(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(base)],
                               capture_output=True, text=True, check=True).stdout)
    assert 5.9 < dur < 6.2
