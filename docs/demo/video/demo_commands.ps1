# Commandes de la video de demonstration E-Bank (PowerShell). A charger une fois : . .\demo_commands.ps1
# Prerequis : pile demarree (Docker + services + Angular), variable BOT_SERVICE_KEY = demo-service-key-local.
$KC   = "http://localhost:8180/realms/ebank/protocol/openid-connect/token"
$GW   = "http://localhost:9999"
$KAFKA = "ebdemo-kafka"
$KBIN  = "/opt/kafka/bin"

function Get-Token($user, $pass) {
  (Invoke-RestMethod -Method Post -Uri $KC -Body @{grant_type="password"; client_id="ebank-front"; username=$user; password=$pass}).access_token
}
function Call($url, $tok, $method = "GET", $body = $null) {
  # Affiche le code HTTP et le debut de la reponse, sans lever d'exception sur 4xx.
  $h = @{}; if ($tok) { $h["Authorization"] = "Bearer $tok" }
  try {
    $r = Invoke-WebRequest -Method $method -Uri $url -Headers $h -ContentType "application/json" -Body $body -UseBasicParsing
    "HTTP $($r.StatusCode)  " + $r.Content.Substring(0, [Math]::Min(300, $r.Content.Length))
  } catch { "HTTP $([int]$_.Exception.Response.StatusCode)  (refuse)" }
}

# ---------- Scene 4 : securite cote serveur ----------
function Demo-Securite($reference) {
  $c1 = Get-Token client1 client123      # proprietaire de la demande (a adapter si la demande est a client2)
  $c2 = Get-Token client2 client123      # un autre client
  $adv = Get-Token conseiller1 conseiller123
  Write-Host "`n1) Sans jeton : la demande est protegee"          -ForegroundColor Cyan
  Call "$GW/CREDIT-SERVICE/credits/$reference" $null
  Write-Host "`n2) Le proprietaire lit sa demande"                -ForegroundColor Cyan
  Call "$GW/CREDIT-SERVICE/credits/$reference" $c1
  Write-Host "`n3) Un AUTRE client ne peut pas la lire (403/404)" -ForegroundColor Cyan
  Call "$GW/CREDIT-SERVICE/credits/$reference" $c2
  Write-Host "`n4) Un client ne voit pas le tableau de bord (403)" -ForegroundColor Cyan
  Call "$GW/CREDIT-SERVICE/credits/dashboard" $c1
  Write-Host "`n5) Un client ne peut pas decider (403)"           -ForegroundColor Cyan
  Call "$GW/CREDIT-SERVICE/credits/$reference/decision" $c1 "POST" '{"decision":"ACCEPTED","reason":"tentative client"}'
  Write-Host "`n6) Le conseiller, lui, accede au tableau de bord (200)" -ForegroundColor Cyan
  Call "$GW/CREDIT-SERVICE/credits/dashboard" $adv
}

# ---------- Scene 2 : rien en base apres un depot Telegram interrompu ----------
function Demo-AucuneDemande($user = "client1", $pass = "client123") {
  $t = Get-Token $user $pass
  (Invoke-RestMethod -Uri "$GW/CREDIT-SERVICE/credits/mine" -Headers @{Authorization="Bearer $t"}) |
    Select-Object reference, amount, durationMonths, status, channel | Format-Table
}
function Demo-CompteDemandesEnBase {
  docker exec ebdemo-postgres psql -U ebank -d credit_db -c "select reference, status, channel, created_at from credit_request order by created_at desc limit 5;"
}

# ---------- Scene 5 : resilience Kafka et idempotence ----------
function Stop-Notifications {
  # Arrete notification-service (le consommateur Kafka). Alternative : bouton Stop dans IntelliJ.
  $p = (Get-NetTCPConnection -State Listen -LocalPort 8069 -ErrorAction SilentlyContinue).OwningProcess | Select-Object -Unique
  if ($p) { Stop-Process -Id $p -Force; "notification-service arrete (PID $p)" } else { "notification-service n'est pas lance" }
}
function Start-Notifications {
  # Relance depuis la racine du depot. Alternative : relancer la configuration IntelliJ.
  Start-Process -WindowStyle Minimized -FilePath ".\mvnw.cmd" -ArgumentList "-q","-f","notification-service/pom.xml","spring-boot:run"
  "notification-service redemarre (attendre ~40 s)"
}
function Show-NotificationsClient($user = "client1", $pass = "client123") {
  $t = Get-Token $user $pass
  Invoke-RestMethod -Uri "$GW/NOTIFICATION-SERVICE/notifications/mine" -Headers @{Authorization="Bearer $t"} |
    Select-Object reference, status, eventId | Format-Table
}
function Show-EvenementsDecides($reference) {
  # Lit le topic et garde les evenements de la reference (cle|valeur).
  docker exec $KAFKA $KBIN/kafka-console-consumer.sh --bootstrap-server localhost:9092 --topic credit.request.decided `
    --from-beginning --timeout-ms 8000 --property print.key=true --property key.separator="|" 2>$null |
    Select-String -SimpleMatch $reference
}
function Replay-Evenement($reference, [int]$fois = 2) {
  # Republie le MEME evenement (meme eventId, meme cle) : le consommateur doit l'ignorer.
  $ligne = Show-EvenementsDecides $reference | Select-Object -Last 1
  if (-not $ligne) { "Aucun evenement trouve pour $reference"; return }
  1..$fois | ForEach-Object { $ligne.Line | docker exec -i $KAFKA $KBIN/kafka-console-producer.sh --bootstrap-server localhost:9092 --topic credit.request.decided --property parse.key=true --property key.separator="|" }
  "$fois republication(s) de l'evenement : $($ligne.Line.Substring(0,90))..."
}
function Logs-Notifications { Get-Content "$env:USERPROFILE\ebdemo-logs\notification-service.log" -Wait -Tail 5 | Select-String "deja traite|Notification" }

# ---------- Scene 6 : extension (suivi Telegram) cote serveur ----------
function Demo-SuiviMcp {
  # Appel MCP direct de l'outil de suivi, avec la cle de service (ce que fait le bot).
  python "$PSScriptRoot\..\e2e_test.py"   # 25 controles, dont le suivi MCP
}
"Commandes chargees : Demo-Securite <ref>, Demo-AucuneDemande, Demo-CompteDemandesEnBase, Stop-Notifications, Start-Notifications, Show-NotificationsClient, Show-EvenementsDecides <ref>, Replay-Evenement <ref>, Logs-Notifications"
