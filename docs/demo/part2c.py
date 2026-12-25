from demo_lib import *
import time
t1 = token("client1")
print("=== N3. Redemarrage du consommateur: la notification manquee est livree ===")
for _ in range(10):
    code, notes = call("GET", NOTIF + "/notifications/mine", t1)
    if code == 200 and notes: break
    time.sleep(3)
show("client1 - GET /notifications/mine", code, notes)
