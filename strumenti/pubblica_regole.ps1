<#
Pallino Prenota - pubblica regole_database.json sui progetti Firebase dei circoli.

I circoli sono quelli di circoli.json (la stessa lista da cui nascono le cartelle dell'app), con il loro firebase.projectId.
Per ogni circolo lo script:
  1. salva le regole oggi pubblicate in regole_pubblicate\<circolo>\<data>_prima.json (se non riesce, salta il circolo);
  2. pubblica regole_database.json (firebase deploy --only database);
  3. scrive l'esito in regole_pubblicate\registro.csv.

Uso, dalla cartella dell'app (OneDrive\Biliardo\Pallino\Pallino Prenota):
  powershell -ExecutionPolicy Bypass -File strumenti\pubblica_regole.ps1                  tutti i circoli
  powershell -ExecutionPolicy Bypass -File strumenti\pubblica_regole.ps1 -Circoli pallino solo quelli indicati (separati da virgola)
  powershell -ExecutionPolicy Bypass -File strumenti\pubblica_regole.ps1 -Prova           solo controlli e copie, nessuna pubblicazione

Prima volta: npm install -g firebase-tools, poi firebase login (account Google di Enrico, collaboratore di ogni progetto).
#>
param(
  [string[]]$Circoli,
  [switch]$Prova
)

$cartella = Split-Path -Parent $PSScriptRoot
Set-Location -LiteralPath $cartella

function Ferma($messaggio) {
  Write-Host $messaggio -ForegroundColor Red
  exit 1
}

if (-not (Get-Command firebase -ErrorAction SilentlyContinue)) {
  Ferma "Manca la Firebase CLI: npm install -g firebase-tools, poi firebase login"
}
if (-not (Test-Path -LiteralPath "firebase.json")) { Ferma "Manca firebase.json nella cartella $cartella" }
if (-not (Test-Path -LiteralPath "circoli.json")) { Ferma "Manca circoli.json nella cartella $cartella" }

try {
  $null = Get-Content -LiteralPath "regole_database.json" -Raw -Encoding UTF8 | ConvertFrom-Json
} catch {
  Ferma "regole_database.json non e' un JSON valido: non pubblico niente"
}
$md5 = (Get-FileHash -LiteralPath "regole_database.json" -Algorithm MD5).Hash.ToLower()

try {
  $elenco = Get-Content -LiteralPath "circoli.json" -Raw -Encoding UTF8 | ConvertFrom-Json
} catch {
  Ferma "circoli.json non e' un JSON valido"
}
$tutti = @($elenco.PSObject.Properties | Where-Object { -not $_.Name.StartsWith("_") } | ForEach-Object {
  [pscustomobject]@{ Name = $_.Name; Value = $_.Value.firebase.projectId }
})
if ($tutti.Count -eq 0) { Ferma "Nessun circolo in circoli.json" }
$senza = @($tutti | Where-Object { -not $_.Value })
if ($senza.Count -gt 0) { Ferma ("Manca firebase.projectId per: " + (($senza | ForEach-Object { $_.Name }) -join ", ")) }

if ($Circoli) {
  $Circoli = @($Circoli | ForEach-Object { $_ -split "," } | ForEach-Object { $_.Trim() } | Where-Object { $_ })
  $nomi = @($tutti | ForEach-Object { $_.Name })
  $mancanti = @($Circoli | Where-Object { $nomi -notcontains $_ })
  if ($mancanti.Count -gt 0) { Ferma ("Circoli non presenti in circoli.json: " + ($mancanti -join ", ")) }
  $scelti = @($tutti | Where-Object { $Circoli -contains $_.Name })
} else {
  $scelti = $tutti
}

Write-Host ""
Write-Host "Regole: regole_database.json (md5 $md5)"
Write-Host "Circoli:"
$scelti | ForEach-Object { Write-Host ("  " + $_.Name + "  ->  " + $_.Value) }
if ($Prova) {
  Write-Host "Modalita' prova: salvo solo le copie delle regole attuali, non pubblico." -ForegroundColor Yellow
} else {
  $risposta = Read-Host ("Pubblico le regole su " + $scelti.Count + " circoli? (s/n)")
  if ($risposta -ne "s") { Ferma "Annullato." }
}

$registro = Join-Path "regole_pubblicate" "registro.csv"
New-Item -ItemType Directory -Force -Path "regole_pubblicate" | Out-Null
if (-not (Test-Path -LiteralPath $registro)) {
  "data;circolo;progetto;md5_regole;esito" | Out-File -LiteralPath $registro -Encoding UTF8
}

$errori = 0
foreach ($c in $scelti) {
  $alias = $c.Name
  $progetto = $c.Value
  $ora = Get-Date -Format "yyyyMMdd_HHmm"
  Write-Host ""
  Write-Host "== $alias ($progetto) ==" -ForegroundColor Cyan

  $dir = Join-Path "regole_pubblicate" $alias
  New-Item -ItemType Directory -Force -Path $dir | Out-Null
  $copia = Join-Path $dir ($ora + "_prima.json")
  & firebase database:get /.settings/rules --project $progetto -o $copia
  if ($LASTEXITCODE -ne 0 -or -not (Test-Path -LiteralPath $copia)) {
    Write-Host "Copia delle regole attuali non riuscita: salto questo circolo." -ForegroundColor Red
    "$ora;$alias;$progetto;$md5;copia non riuscita" | Out-File -LiteralPath $registro -Append -Encoding UTF8
    $errori++
    continue
  }
  Write-Host "Copia delle regole attuali: $copia"

  if ($Prova) {
    "$ora;$alias;$progetto;$md5;prova (non pubblicate)" | Out-File -LiteralPath $registro -Append -Encoding UTF8
    continue
  }

  & firebase deploy --only database --project $progetto
  if ($LASTEXITCODE -ne 0) {
    Write-Host "Pubblicazione NON riuscita su $alias" -ForegroundColor Red
    "$ora;$alias;$progetto;$md5;errore" | Out-File -LiteralPath $registro -Append -Encoding UTF8
    $errori++
  } else {
    Write-Host "Pubblicate su $alias" -ForegroundColor Green
    "$ora;$alias;$progetto;$md5;pubblicate" | Out-File -LiteralPath $registro -Append -Encoding UTF8
  }
}

Write-Host ""
if ($errori -gt 0) {
  Ferma "Finito con $errori errori: vedi sopra e regole_pubblicate\registro.csv"
}
Write-Host "Finito senza errori. Registro: $registro" -ForegroundColor Green
