# Pede as chaves no Windows e grava só a versão criptografada, para o Mac abrir.
# A chave pública (publica.xml) só cifra; quem decifra é o Mac, onde o robô roda.
$ErrorActionPreference = 'Stop'
$pasta = Join-Path $env:LOCALAPPDATA 'robo-videoaulas'
$saida = Join-Path $pasta 'envio.txt'
$rsa = New-Object System.Security.Cryptography.RSACryptoServiceProvider
$rsa.PersistKeyInCsp = $false
$rsa.FromXmlString((Get-Content -Raw (Join-Path $pasta 'publica.xml')))

$campos = @(
  @{ nome = 'ELEVENLABS_API_KEY';  pergunta = 'Chave da ElevenLabs';        segredo = $true },
  @{ nome = 'ROBO_ELEVENLABS_VOZ'; pergunta = 'ID da sua voz na ElevenLabs'; segredo = $false },
  @{ nome = 'HEYGEN_API_KEY';      pergunta = 'Chave da API do HeyGen';      segredo = $true },
  @{ nome = 'ROBO_HEYGEN_AVATAR';  pergunta = 'ID do seu avatar no HeyGen';  segredo = $false }
)

$valores = [ordered]@{}
if (Test-Path $saida) {
  foreach ($linha in Get-Content $saida) { $p = $linha -split '=', 2; if ($p.Count -eq 2) { $valores[$p[0]] = $p[1] } }
}

Write-Host 'Para colar, clique com o BOTÃO DIREITO do mouse e aperte Enter.'
Write-Host 'Nas chaves aparecem só asteriscos. Enter vazio pula o campo.'
Write-Host ''
foreach ($c in $campos) {
  while ($true) {
    if ($c.segredo) {
      $oculto = Read-Host -AsSecureString $c.pergunta
      $texto = (New-Object System.Net.NetworkCredential('', $oculto)).Password
    } else {
      $texto = Read-Host $c.pergunta
    }
    $texto = $texto.Trim()
    if ($texto -eq '') { break }
    if ($texto.Length -ge 8 -and $texto -match '^[A-Za-z0-9_\-.=+/]+$') {
      $cifrado = $rsa.Encrypt([Text.Encoding]::UTF8.GetBytes($texto), $true)
      $valores[$c.nome] = [Convert]::ToBase64String($cifrado)
      Set-Content -Path $saida -Encoding Ascii -Value ($valores.GetEnumerator() | ForEach-Object { "$($_.Key)=$($_.Value)" })
      Write-Host "  OK, guardado ($($texto.Length) caracteres)" -ForegroundColor Green
      break
    }
    Write-Host '  Não parece um código completo. Copie de novo e cole com o botão direito.' -ForegroundColor Yellow
  }
}
Write-Host ''
if ($valores.Count) { Write-Host 'Pronto. Volte ao chat e escreva: guardei.' } else { Write-Host 'Nada foi preenchido.' }
