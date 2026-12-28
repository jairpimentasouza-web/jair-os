# fila.ps1 160 161 ... : grava os blocos em sequencia. Se o Claude avisar limite de uso (erro LIMITE_USO), espera 30 min e o Asus livre, e repete o mesmo bloco (ate 14 vezes).
cd C:\Users\HOME1\JairOS\gravacao_claude
Add-Type -Namespace W -Name P -MemberDefinition '[System.Runtime.InteropServices.DllImport("kernel32.dll")] public static extern uint SetThreadExecutionState(uint f); [System.Runtime.InteropServices.DllImport("user32.dll")] public static extern void mouse_event(uint f, int x, int y, uint d, System.UIntPtr e); [System.Runtime.InteropServices.StructLayout(System.Runtime.InteropServices.LayoutKind.Sequential)] public struct L{public uint cbSize; public uint dwTime;} [System.Runtime.InteropServices.DllImport("user32.dll")] public static extern bool GetLastInputInfo(ref L l);'
function Ocioso { $l=New-Object W.P+L; $l.cbSize=8; [void][W.P]::GetLastInputInfo([ref]$l); ([Environment]::TickCount - $l.dwTime)/1000 }
function Acordar { "estado=" + [W.P]::SetThreadExecutionState([uint32]"0x80000003") > videos\acordar.log
  [W.P]::mouse_event(1, 2, 0, 0, [UIntPtr]::Zero); Start-Sleep -Milliseconds 300; [W.P]::mouse_event(1, -2, 0, 0, [UIntPtr]::Zero); Start-Sleep 4 }
Acordar
$esperas=0
foreach($n in $args){
  while($true){
    node bloco.js $n
    $erro=''; if(Test-Path "videos\bloco$n.json"){ $erro=(Get-Content "videos\bloco$n.json" -Raw -Encoding UTF8 | ConvertFrom-Json).erro }
    if($erro -notmatch 'LIMITE_USO' -or $esperas -ge 14){ break }
    $esperas++; "limite no bloco $n $(Get-Date)" >> videos\regrava.log
    Start-Sleep 1800; while((Ocioso) -lt 180){ Start-Sleep 20 }; Acordar
  }
}
python folha2.py @args
Set-Content videos\fila.ok ok
