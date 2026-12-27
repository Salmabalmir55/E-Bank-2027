"""Test de bout en bout automatise (necessite la pile lancee et BOT_SERVICE_KEY identique pour tous les services).

Parcours verifie, avec client2 et conseiller1:
  liaison Telegram -> depot via MCP (avec confirmation) -> depot Angular (REST) -> suivi -> decision du conseiller
  -> evenement Kafka -> notification unique -> droits et isolation.
Code de sortie 0 si tout est conforme, 1 sinon.   Usage: python e2e_test.py
"""
import random
import sys
import time

from demo_lib import *

failures = []


def check(label, ok, detail=""):
    print(("OK    " if ok else "ECHEC ") + label + ("  " + str(detail) if detail and not ok else ""))
    if not ok:
        failures.append(label)


def wait_for(fn, seconds=25):
    end = time.time() + seconds
    while time.time() < end:
        value = fn()
        if value:
            return value
        time.sleep(1)
    return None


if not SERVICE_KEY:
    sys.exit("Definir BOT_SERVICE_KEY (meme valeur que celle des services)")

client, advisor, other = token("client2"), token("conseiller1"), token("client1")
chat_id = random.randint(10 ** 9, 2 * 10 ** 9)

# 1. Liaison du compte Telegram
code, link = call("POST", CREDIT + "/telegram/link-code", client, {})
check("code de liaison genere par le client", code == 200 and link and link.get("code"), (code, link))
mcp = Mcp()
check("session MCP ouverte avec la cle de service", mcp.open() == 200)
code, res = mcp.tool("linkTelegramAccount", code=link["code"], telegramChatId=chat_id)
check("liaison du chat Telegram", code == 200 and res.get("ok") is True, res)

# 2. Depot via MCP: rien n'est cree avant la confirmation
_, before = call("GET", CREDIT + "/credits/mine", client)
code, prep = mcp.tool("prepareCreditRequest", telegramChatId=chat_id, amount=7000, durationMonths=18)
check("preparation sans creation", code == 200 and prep.get("ok") is True, prep)
_, mid = call("GET", CREDIT + "/credits/mine", client)
check("aucune demande creee avant le 'oui'", len(mid) == len(before))
code, conf = mcp.tool("confirmCreditRequest", telegramChatId=chat_id, confirmationToken=prep["data"])
telegram_ref = conf.get("data") if isinstance(conf, dict) else None
check("confirmation: reference recue", code == 200 and conf.get("ok") is True and str(telegram_ref).startswith("CR-"), conf)

# 3. Depot via l'API (parcours Angular)
code, req = call("POST", CREDIT + "/credits", client, {"amount": 12000, "durationMonths": 24})
angular_ref = req.get("reference") if isinstance(req, dict) else None
check("depot REST: 201 et statut PENDING", code == 201 and req.get("status") == "PENDING", (code, req))
check("canal ANGULAR", isinstance(req, dict) and req.get("channel") == "ANGULAR")

# 4. Validation des regles metier
check("montant trop bas refuse", call("POST", CREDIT + "/credits", client, {"amount": 10, "durationMonths": 12})[0] == 400)
check("duree trop courte refusee", call("POST", CREDIT + "/credits", client, {"amount": 5000, "durationMonths": 1})[0] == 400)

# 5. Suivi: les deux canaux apparaissent chez le client et chez le conseiller
_, mine = call("GET", CREDIT + "/credits/mine", client)
refs = {r["reference"]: r for r in mine}
check("les deux demandes sont chez le client", telegram_ref in refs and angular_ref in refs)
check("canal TELEGRAM conserve", refs.get(telegram_ref, {}).get("channel") == "TELEGRAM")
code, track = mcp.tool("myCreditRequests", telegramChatId=chat_id)
check("suivi MCP (extension)", code == 200 and track.get("ok") is True and telegram_ref in str(track), track)
_, allr = call("GET", CREDIT + "/credits", advisor)
check("le conseiller voit les deux demandes", {telegram_ref, angular_ref} <= {r["reference"] for r in allr})

# 6. Decision du conseiller
check("decision sans motif refusee (400)", call("POST", CREDIT + "/credits/%s/decision" % telegram_ref, advisor,
                                                 {"decision": "REFUSED", "reason": ""})[0] == 400)
code, dec = call("POST", CREDIT + "/credits/%s/decision" % telegram_ref, advisor,
                 {"decision": "ACCEPTED", "reason": "Test de bout en bout"})
check("decision avec motif: ACCEPTED", code == 200 and dec.get("status") == "ACCEPTED", (code, dec))
check("decision definitive (409 au second essai)", call("POST", CREDIT + "/credits/%s/decision" % telegram_ref, advisor,
                                                         {"decision": "REFUSED", "reason": "autre"})[0] == 409)

# 7. Evenement Kafka -> notification, une seule
def notification():
    _, notes = call("GET", NOTIF + "/notifications/mine", client)
    found = [n for n in notes if n.get("reference") == telegram_ref]
    return found or None

found = wait_for(notification)
check("notification recue apres la decision", found is not None)
time.sleep(3)
_, notes = call("GET", NOTIF + "/notifications/mine", client)
check("une seule notification pour cette demande", sum(1 for n in notes if n.get("reference") == telegram_ref) == 1)

# 8. Droits et isolation
check("sans jeton: 401", call("GET", CREDIT + "/credits/mine")[0] == 401)
check("un autre client ne lit pas la demande (403/404)", call("GET", CREDIT + "/credits/" + telegram_ref, other)[0] in (403, 404))
check("client: tableau de bord interdit (403)", call("GET", CREDIT + "/credits/dashboard", client)[0] == 403)
check("conseiller: depot interdit (403)", call("POST", CREDIT + "/credits", advisor, {"amount": 5000, "durationMonths": 12})[0] == 403)
check("MCP sans cle refuse", Mcp(key="").open() in (401, 403))
code, dash = call("GET", CREDIT + "/credits/dashboard", advisor)
check("tableau de bord conseiller accessible", code == 200 and isinstance(dash, dict))

print("\n%s: %d echec(s)" % ("SUCCES" if not failures else "ECHEC", len(failures)))
sys.exit(1 if failures else 0)
