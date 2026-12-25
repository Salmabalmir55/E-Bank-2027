"""Partie 1: parcours Telegram (MCP), demande interrompue, isolation et droits."""
import sys
from demo_lib import *

CHAT = 555000111
t1, t2, tadv = token("client1"), token("client2"), token("conseiller1")

print("=== T1. Liaison du compte Telegram (depuis une session Angular authentifiee) ===")
code, link = call("POST", CREDIT + "/telegram/link-code", t1, {})
show("client1 genere un code de liaison", code, link)
m = Mcp(); show("Ouverture de la session MCP (cle de service du bot)", m.open())
code, res = m.tool("linkTelegramAccount", code=link["code"], telegramChatId=CHAT)
show("MCP linkTelegramAccount(code, chatId)", code, res)

print("\n=== T2. Echange Telegram interrompu avant confirmation ===")
_, before = call("GET", CREDIT + "/credits/mine", t1)
code, res = m.tool("prepareCreditRequest", telegramChatId=CHAT, amount=15000, durationMonths=36)
show("MCP prepareCreditRequest(15000, 36 mois) - AUCUNE demande creee", code, res)
code, res = m.tool("cancelCreditRequest", telegramChatId=CHAT)
show("Le client abandonne: MCP cancelCreditRequest", code, res)
_, after = call("GET", CREDIT + "/credits/mine", t1)
show("Nombre de demandes de client1 avant / apres l'echange interrompu", None,
     "avant = %d, apres = %d  ->  %s" % (len(before), len(after), "OK, rien n'a ete cree" if len(before) == len(after) else "ECHEC"))

print("\n=== T3. Depot par Telegram avec confirmation explicite ===")
code, prep = m.tool("prepareCreditRequest", telegramChatId=CHAT, amount=8000, durationMonths=24)
show("1) prepareCreditRequest(8000, 24 mois): recapitulatif au client, attente du 'oui'", code, prep)
code, res = m.tool("confirmCreditRequest", telegramChatId=CHAT, confirmationToken=prep["data"])
show("2) Le client repond 'oui' -> MCP confirmCreditRequest", code, res)
tg_ref = res["data"]
open("tg_ref.txt", "w").write(tg_ref)

print("\n=== T4. Les deux demandes du meme compte client ===")
code, mine = call("GET", CREDIT + "/credits/mine", t1)
show("client1 - GET /credits/mine (via la gateway)", code,
     [{k: r[k] for k in ("reference", "amount", "durationMonths", "status", "channel") if k in r} for r in mine])
code, res = m.tool("myCreditRequests", telegramChatId=CHAT)
show("Extension - MCP myCreditRequests (suivi depuis Telegram)", code,
     {"message": res["message"], "requests": [{k: r[k] for k in ("reference", "status")} for r in res["requests"]]})

print("\n=== S1. Vue conseiller et tableau de bord (avant decision) ===")
code, allr = call("GET", CREDIT + "/credits", tadv)
show("conseiller1 - GET /credits", code,
     [{k: r.get(k) for k in ("reference", "customerId", "amount", "status", "channel")} for r in allr][:6])
code, dash = call("GET", CREDIT + "/credits/dashboard", tadv)
show("conseiller1 - GET /credits/dashboard", code, dash)

print("\n=== C. Droits et isolation (cote serveur) ===")
ref_c1 = [r["reference"] for r in mine if r.get("channel") == "ANGULAR"][0]
checks = [
    ("Sans jeton: GET /credits/mine", call("GET", CREDIT + "/credits/mine"), 401),
    ("client2 lit la demande de client1: GET /credits/" + ref_c1, call("GET", CREDIT + "/credits/" + ref_c1, t2), (403, 404)),
    ("client1 consulte le tableau de bord", call("GET", CREDIT + "/credits/dashboard", t1), 403),
    ("client1 liste toutes les demandes", call("GET", CREDIT + "/credits", t1), 403),
    ("client1 tente une decision", call("POST", CREDIT + "/credits/%s/decision" % ref_c1, t1,
                                        {"decision": "ACCEPTED", "reason": "essai"}), 403),
    ("conseiller1 tente de deposer une demande", call("POST", CREDIT + "/credits", tadv,
                                                      {"amount": 5000, "durationMonths": 12}), 403),
    ("conseiller1 decide SANS motif", call("POST", CREDIT + "/credits/%s/decision" % ref_c1, tadv,
                                           {"decision": "REFUSED", "reason": ""}), 400),
]
for title, (code, body), expected in checks:
    ok = code in expected if isinstance(expected, tuple) else code == expected
    show(title, None, "HTTP %s  (attendu %s)  ->  %s" % (code, expected, "OK" if ok else "ECHEC"))
bad = Mcp(key="mauvaise-cle")
show("Serveur MCP sans cle de service valide", None,
     "HTTP %s (attendu 401/403)" % bad.open())
nokey = Mcp(key="")
show("Serveur MCP sans en-tete X-Service-Key", None, "HTTP %s (attendu 401/403)" % nokey.open())
