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


def test_envio_cifrado_de_outro_pc(tmp_path, monkeypatch):
    import base64
    import subprocess

    monkeypatch.setenv("ROBO_CHAVES", str(tmp_path / "c" / "chaves.env"))
    xml = chaves.preparar_envio()
    assert xml.startswith("<RSAKeyValue><Modulus>") and xml == chaves.preparar_envio()
    par = tmp_path / "c" / "transporte.pem"
    assert stat.S_IMODE(par.stat().st_mode) == 0o600
    pub = tmp_path / "pub.pem"
    subprocess.run(["openssl", "rsa", "-in", str(par), "-pubout", "-out", str(pub)], check=True, capture_output=True)
    cifrado = subprocess.run(["openssl", "pkeyutl", "-encrypt", "-pubin", "-inkey", str(pub), "-pkeyopt", "rsa_padding_mode:oaep"],
                             input=b"sk_abc-12345", capture_output=True, check=True).stdout
    envio = tmp_path / "envio.txt"
    envio.write_text(f"HEYGEN_API_KEY={base64.b64encode(cifrado).decode()}\r\nOUTRA=xx\r\n")
    assert chaves.importar(envio) == ["HEYGEN_API_KEY"]
    assert chaves.ler()["HEYGEN_API_KEY"] == "sk_abc-12345"
    assert not envio.exists()
