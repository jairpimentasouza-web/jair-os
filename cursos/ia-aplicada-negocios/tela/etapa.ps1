# etapa.ps1 -blocos 164,165 -montar a43,a48 : grava quando o Asus estiver livre (3 min sem uso), monta em sequencia e gera as folhas de revisao
param($blocos,$montar)
cd C:\Users\HOME1\JairOS\gravacao_claude
Remove-Item videos\cadeia.ok,videos\lote.ok,videos\fila.ok,videos\regrava.log,videos\lote.log,videos\etapa.ok -ea 0
$ff="$env:LOCALAPPDATA\Microsoft\WinGet\Packages\Gyan.FFmpeg_Microsoft.Winget.Source_8wekyb3d8bbwe\ffmpeg-9.1-full_build\bin\ffmpeg.exe"
Add-Type -Name I -Namespace W -MemberDefinition '[StructLayout(LayoutKind.Sequential)] public struct L{public uint cbSize; public uint dwTime;} [DllImport("user32.dll")] public static extern bool GetLastInputInfo(ref L l);'
function Livre { $l=New-Object W.I+L; $l.cbSize=8; [void][W.I]::GetLastInputInfo([ref]$l); (([Environment]::TickCount - $l.dwTime)/1000) -gt 180 }
function Gravar { "gravando $(Get-Date)" | Set-Content videos\regrava.log; $b=@($blocos.Split(',')); & powershell -ExecutionPolicy Bypass -File fila.ps1 @b
  for($i=0;$i -lt $b.Count;$i+=2){ (Get-Content folha2.py -Raw).Replace('videos/chk.png',"videos/chk_$($b[$i]).png") | Set-Content folha_c.py; $k=@($b[$i..([Math]::Min($i+1,$b.Count-1))]); python folha_c.py @k }
  'ok' | Set-Content videos\gravou.ok }
Remove-Item videos\gravou.ok -ea 0
$g=$false
if($blocos -and (Livre)){ Gravar; $g=$true }
if($montar){ .\cadeia.ps1 $montar
  foreach($id in $montar.Split(',')){ $f=(Select-String "videos\monta_$id.log" -Pattern 'FINAL (.+\.mp4)').Matches | select -Last 1; if(-not $f){ "$id FALHOU" >> videos\lote.log; continue }
    $v=$f.Groups[1].Value; $n=Split-Path $v -Leaf; $n >> videos\lote.log; .\densa.ps1 $n $id *>> videos\lote.log
    & $ff -y -v error -i $v -vf 'fps=1/3,scale=300:-1,tile=9x9' -frames:v 1 "videos\seg_$id.jpg" }
  'ok' | Set-Content videos\lote.ok }
if($blocos -and -not $g){ for($t=0;$t -lt 36000;$t+=20){ if(Livre){ Gravar; break }; Start-Sleep 20 } }
'ok' | Set-Content videos\etapa.ok
