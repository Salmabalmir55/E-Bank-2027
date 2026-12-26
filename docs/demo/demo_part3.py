"""Partie 3: services de base (clients, comptes), passerelle, outils MCP vus par le chatbot."""
from demo_lib import *

ADV = token("conseiller1")
print("=== G1. Routes dynamiques de la passerelle (Eureka) ===")
code, customers = call("GET", GW + "/CUSTOMER-SERVICE/customers", ADV)
show("GET /CUSTOMER-SERVICE/customers", code, customers)
code, accounts = call("GET", GW + "/EBANK-SERVICE/accounts", ADV)
show("GET /EBANK-SERVICE/accounts (%d comptes, 3 premiers affiches)" % len(accounts), code, [{k: a[k] for k in ("id", "type", "balance", "customerId")} for a in accounts[:3]])
acc = accounts[0]
code, one = call("GET", GW + "/EBANK-SERVICE/accounts/" + acc["id"], ADV)
show("GET /EBANK-SERVICE/accounts/{id} : le compte est enrichi avec le client (appel Feign)", code,
     {"id": one["id"], "balance": one["balance"], "customer": one.get("customer")})

print("\n=== M1. Outils MCP exposes aux modeles (appeles par ebank-bot) ===")
for name, url, key in (("customer-service", "http://localhost:8066/mcp", SERVICE_KEY),
                       ("ebank-service", "http://localhost:8067/mcp", SERVICE_KEY),
                       ("credit-service", MCP, SERVICE_KEY)):
    m = Mcp(key=key, url=url); st = m.open()
    show("%s (%s)  session MCP: HTTP %s" % (name, url, st), None, m.tools())
m = Mcp(key=SERVICE_KEY, url="http://localhost:8066/mcp"); m.open()
code, res = m.tool("getAllCustomers")
show("Appel d'outil comme le ferait le chatbot : customer-service / getAllCustomers", code, res)
m = Mcp(key=SERVICE_KEY, url="http://localhost:8067/mcp"); m.open()
code, res = m.tool("getBankAccountById", id=acc["id"])
show("ebank-service / getBankAccountById(%s)" % acc["id"][:8] + "...", code, res)
open("acc_id.txt", "w").write(acc["id"])
