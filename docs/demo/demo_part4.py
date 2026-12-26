"""Partie 4: securite du socle (clients, comptes, chat) apres ajout de Keycloak et de la cle de service."""
import urllib.request
from demo_lib import *

ADV, CLI = token("conseiller1"), token("client1")
rows = []

def check(label, code, expected):
    rows.append((label, code, expected, "OK" if code in expected else "ECART"))

def mcp_status(url, key):
    m = Mcp(key=key, url=url)
    return m.open()

print("=== S1. Controles d'acces sur le socle ===")
for name, path in (("clients", "/CUSTOMER-SERVICE/customers"), ("comptes", "/EBANK-SERVICE/accounts"),
                   ("chat", "/EBANK-BOT/chat?query=bonjour")):
    check("GET %s sans jeton" % name, call("GET", GW + path)[0], (401,))
    check("GET %s avec jeton client1" % name, call("GET", GW + path, CLI)[0], (403,))
    check("GET %s avec jeton conseiller1" % name, call("GET", GW + path, ADV)[0], (200,))
check("POST /customers avec jeton client1", call("POST", GW + "/CUSTOMER-SERVICE/customers", CLI, {"name": "X", "email": "x@x"})[0], (403,))
check("MCP customer-service sans cle", mcp_status("http://localhost:8066/mcp", ""), (401, 403))
check("MCP ebank-service sans cle", mcp_status("http://localhost:8067/mcp", ""), (401, 403))
check("MCP customer-service avec cle de service", mcp_status("http://localhost:8066/mcp", SERVICE_KEY), (200,))
check("MCP ebank-service avec cle de service", mcp_status("http://localhost:8067/mcp", SERVICE_KEY), (200,))
check("GET /customers direct (8066) sans jeton", call("GET", "http://localhost:8066/customers")[0], (401,))
for label, code, expected, verdict in rows:
    print("%-48s obtenu %s  attendu %s  %s" % (label, code, "/".join(map(str, expected)), verdict))
print("\nEcarts: %d" % sum(1 for r in rows if r[3] != "OK"))
