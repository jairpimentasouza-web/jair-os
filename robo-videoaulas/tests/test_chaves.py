import os
import stat

from robo import chaves


def test_guarda_sem_mostrar_e_carrega(tmp_path, monkeypatch, capsys):
    destino = tmp_path / "c" / "chaves.env"
    monkeypatch.setenv("ROBO_CHAVES", str(destino))
    monkeypatch.setattr(chaves.sys.stdin, "isatty", lambda: True, raising=False)
    segredos = iter(["tem espaço", "sk_abc-123", ""])
    monkeypatch.setattr(chaves.getpass, "getpass", lambda *a: next(segredos))
    ids = iter(["voz1", ""])
    monkeypatch.setattr("builtins.input", lambda *a: next(ids))
    assert chaves.guardar() == 0
    assert "sk_abc-123" not in capsys.readouterr().out
    assert stat.S_IMODE(destino.stat().st_mode) == 0o600
    assert chaves.ler() == {"ELEVENLABS_API_KEY": "sk_abc-123", "ROBO_ELEVENLABS_VOZ": "voz1"}

    monkeypatch.delenv("ELEVENLABS_API_KEY", raising=False)
    monkeypatch.setenv("ROBO_ELEVENLABS_VOZ", "outra")
    chaves.carregar()
    assert os.environ["ELEVENLABS_API_KEY"] == "sk_abc-123"
    assert os.environ["ROBO_ELEVENLABS_VOZ"] == "outra"  # o que já estava definido vence
    monkeypatch.delenv("ELEVENLABS_API_KEY")


def test_recusa_fora_do_terminal(tmp_path, monkeypatch):
    monkeypatch.setenv("ROBO_CHAVES", str(tmp_path / "x.env"))
    monkeypatch.setattr(chaves.sys.stdin, "isatty", lambda: False, raising=False)
    assert chaves.guardar() == 1
    assert not (tmp_path / "x.env").exists()
