<#
  Relie les utilisateurs Keycloak aux clients du socle (customer-service): ajoute l'attribut utilisateur
  "customer_id", l'expose dans le jeton d'acces (revendication customer_id) et renseigne client1 -> 1 (Acil),
  client2 -> 2 (Celia). A lancer une fois sur un realm "ebank" deja importe. Idempotent.
  (Un realm importe avec ebank-realm.json contient deja tout cela.)
#>
param([string]$KeycloakUrl = "http://localhost:8180")
$ErrorActionPreference = "Stop"

$token = (Invoke-RestMethod -Method Post -Uri "$KeycloakUrl/realms/master/protocol/openid-connect/token" `
    -Body @{ grant_type = "password"; client_id = "admin-cli"; username = "admin"; password = "admin" }).access_token
$h = @{ Authorization = "Bearer $token" }
$realm = "$KeycloakUrl/admin/realms/ebank"

# 1. L'attribut doit etre declare dans le profil utilisateur (Keycloak 24+ ignore les attributs inconnus)
$profile = Invoke-RestMethod -Uri "$realm/users/profile" -Headers $h
if (-not ($profile.attributes | Where-Object { $_.name -eq "customer_id" })) {
    $attr = [pscustomobject]@{
        name = "customer_id"; displayName = "Identifiant client"
        validations = @{}; annotations = @{}
        permissions = [pscustomobject]@{ view = @("admin"); edit = @("admin") }
        multivalued = $false
    }
    $profile.attributes += $attr
    Invoke-RestMethod -Method Put -Uri "$realm/users/profile" -Headers $h -ContentType "application/json" `
        -Body ($profile | ConvertTo-Json -Depth 20) | Out-Null
    Write-Host "Attribut customer_id declare."
}

# 2. Revendication customer_id dans le jeton du client ebank-front
$client = (Invoke-RestMethod -Uri "$realm/clients?clientId=ebank-front" -Headers $h)[0]
$mappers = Invoke-RestMethod -Uri "$realm/clients/$($client.id)/protocol-mappers/models" -Headers $h
if (-not ($mappers | Where-Object { $_.name -eq "customer_id" })) {
    $mapper = @{
        name = "customer_id"; protocol = "openid-connect"; protocolMapper = "oidc-usermodel-attribute-mapper"
        config = @{ "user.attribute" = "customer_id"; "claim.name" = "customer_id"; "jsonType.label" = "int"
                    "access.token.claim" = "true"; "id.token.claim" = "true"; "userinfo.token.claim" = "true" }
    }
    Invoke-RestMethod -Method Post -Uri "$realm/clients/$($client.id)/protocol-mappers/models" -Headers $h `
        -ContentType "application/json" -Body ($mapper | ConvertTo-Json -Depth 5) | Out-Null
    Write-Host "Mapper customer_id ajoute."
}

# 3. Liaison des comptes de demonstration
foreach ($pair in @(@("client1", "1"), @("client2", "2"))) {
    $user = (Invoke-RestMethod -Uri "$realm/users?username=$($pair[0])&exact=true" -Headers $h)[0]
    $user | Add-Member -NotePropertyName attributes -NotePropertyValue @{ customer_id = @($pair[1]) } -Force
    Invoke-RestMethod -Method Put -Uri "$realm/users/$($user.id)" -Headers $h -ContentType "application/json" `
        -Body ($user | ConvertTo-Json -Depth 10) | Out-Null
    Write-Host "$($pair[0]) -> client du socle $($pair[1])"
}
