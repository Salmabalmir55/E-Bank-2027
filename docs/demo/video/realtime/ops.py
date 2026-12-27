"""Operations REELLES appelees par le terminal de la video (aucune sortie simulee)."""
import sys, os, json, random, subprocess, time
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))
from demo_lib import *
STATE = os.path.join(os.path.dirname(os.path.abspath(__file__)), "tg_state.json")
def load(): return json.load(open(STATE)) if os.path.exists(STATE) else {}
def save(s): json.dump(s, open(STATE, "w"))
def docker(*a): return subprocess.run(["docker", *a], capture_output=True, text=True).stdout.strip()
def count(ref): return docker("exec","ebdemo-postgres","psql","-U","ebank","-d","notification_db","-t","-A","-c","select count(*) from notification where reference='%s'" % ref)
def mine(c1): return call("GET", CREDIT + "/credits/mine", c1)[1]
def table(rows): return "\n".join("%-20s %9s %4s mois  %-9s %-9s" % (r["reference"], r["amount"], r["durationMonths"], r["status"], r["channel"]) for r in rows) + "\n%d demande(s)" % len(rows)
cmd, args = sys.argv[1], sys.argv[2:]
c1 = token("client1")
if cmd == "reset":
    call("DELETE", CREDIT + "/telegram/link", c1); save({}); print("ok")
elif cmd == "aucune":
    print(table(mine(c1)))
elif cmd == "tg":
    sub = args[0]; st = load(); m = Mcp(); m.open()
    if sub == "lier":
        st["chat"] = random.randint(10**9, 2*10**9)
        code, r = m.tool("linkTelegramAccount", code=args[1], telegramChatId=st["chat"]); save(st)
        print("[bot] /lier %s\n[MCP] linkTelegramAccount -> %s" % (args[1], r.get("message")))
    elif sub == "credit":
        code, r = m.tool("prepareCreditRequest", telegramChatId=st["chat"], amount=int(args[1]), durationMonths=int(args[2]))
        st["pending"] = r.get("data"); save(st)
        print("[bot] /credit  montant=%s  duree=%s mois\n[MCP] prepareCreditRequest -> %s\n[bot] Repondez « oui » pour confirmer, ou /annuler." % (args[1], args[2], r.get("message")))
    elif sub == "oui":
        code, r = m.tool("confirmCreditRequest", telegramChatId=st["chat"], confirmationToken=st["pending"])
        print("[bot] oui\n[MCP] confirmCreditRequest -> %s\n[bot] Reference : %s" % (r.get("message"), r.get("data")))
    elif sub == "suivi":
        code, r = m.tool("myCreditRequests", telegramChatId=st["chat"])
        print("[bot] /mes_demandes\n[MCP] myCreditRequests ->\n" + str(r.get("data") if isinstance(r, dict) else r)[:1400])
elif cmd == "securite":
    ref = args[0]; c2, adv = token("client2"), token("conseiller1")
    def s(t, code, exp): print("%s\n   -> HTTP %s  (attendu %s) %s" % (t, code, exp, "OK" if str(code) in exp.replace(" ou ", "/").split("/") else "ECART"))
    s("1) sans jeton", call("GET", CREDIT+"/credits/"+ref)[0], "401")
    s("2) le proprietaire lit sa demande", call("GET", CREDIT+"/credits/"+ref, c1)[0], "200")
    s("3) un AUTRE client (client2)", call("GET", CREDIT+"/credits/"+ref, c2)[0], "403 ou 404")
    s("4) un client -> tableau de bord", call("GET", CREDIT+"/credits/dashboard", c1)[0], "403")
    s("5) un client -> decision", call("POST", CREDIT+"/credits/%s/decision" % ref, c1, {"decision":"ACCEPTED","reason":"tentative client"})[0], "403")
    s("6) le conseiller -> tableau de bord", call("GET", CREDIT+"/credits/dashboard", adv)[0], "200")
elif cmd == "stopnotif":
    pid = subprocess.run(["powershell","-NoProfile","-Command","(Get-NetTCPConnection -State Listen -LocalPort 8069).OwningProcess | Select -Unique"],capture_output=True,text=True).stdout.split()[0]
    subprocess.run(["taskkill","/PID",pid,"/T","/F"],capture_output=True); print("notification-service arrete (PID %s)" % pid)
elif cmd == "startnotif":
    env = dict(os.environ, BOT_SERVICE_KEY="demo-service-key-local")
    repo = "C:/Users/MyPc/eb"
    subprocess.Popen(["cmd", "/c", ".\\mvnw.cmd -q -f notification-service/pom.xml spring-boot:run"], cwd=repo, env=env,
                     stdout=open("C:/Users/MyPc/ebdemo-logs/notification-service.log", "w"), stderr=subprocess.STDOUT)
    print("demarrage ", end="", flush=True)
    for i in range(60):
        time.sleep(3); print(".", end="", flush=True)
        try: urllib.request.urlopen("http://localhost:8069/actuator/health", timeout=2)
        except urllib.error.HTTPError: break
        except Exception: continue
        break
    time.sleep(15); print("\nnotification-service demarre")
elif cmd == "countnotif":
    print("notifications pour %s : %s" % (args[0], count(args[0])))
elif cmd == "replay":
    ref, n = args[0], int(args[1])
    lines = docker("exec","ebdemo-kafka","/opt/kafka/bin/kafka-console-consumer.sh","--bootstrap-server","localhost:9092","--topic","credit.request.decided","--from-beginning","--timeout-ms","8000","--property","print.key=true","--property","key.separator=|")
    ev = [l for l in lines.splitlines() if l.startswith(ref)][-1]
    print("evenement lu : " + ev[:110] + "...")
    for i in range(n):
        subprocess.run(["docker","exec","-i","ebdemo-kafka","/opt/kafka/bin/kafka-console-producer.sh","--bootstrap-server","localhost:9092","--topic","credit.request.decided","--property","parse.key=true","--property","key.separator=|"],input=ev+"\n",text=True,capture_output=True)
    print("%d republication(s) du MEME evenement (meme eventId)" % n)
elif cmd == "lognotif":
    time.sleep(6)
    logs = open("C:/Users/MyPc/ebdemo-logs/notification-service.log", encoding="utf-8", errors="replace").read().splitlines()
    for l in [l for l in logs if "deja traite" in l][-3:]: print("... " + l[l.index("NotificationService"):][:120])
