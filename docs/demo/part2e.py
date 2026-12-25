from demo_lib import *
t1 = token("client1")
code, notes = call("GET", NOTIF + "/notifications/mine", t1)
show("client1 - notifications APRES le rejeu (doit rester 1)", code, "%d notification(s): %s" % (len(notes), [n["reference"] for n in notes]))
print("Resultat: %s" % ("OK - aucun doublon" if len(notes) == 1 else "ECHEC - doublon"))
