"""Monte la video de demonstration E-Bank a partir des captures reelles (frames/), des sorties de
commandes reelles (logs/) et des captures de conversation Telegram du rapport.
Usage : python build_video.py   (necessite : pip install imageio imageio-ffmpeg pillow)
Sortie : E-Bank-demo.mp4 (1280x720, 15 images/s, sans sous-titres ni voix)."""
import os, textwrap
import imageio
import numpy as np
from PIL import Image, ImageDraw, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
FR, LG = os.path.join(HERE, "frames"), os.path.join(HERE, "logs")
RAP = os.path.join(HERE, "..", "..", "rapport")
W, H, FPS = 1280, 720, 15
BG = (18, 22, 28)
F_SUB = ImageFont.truetype("C:/Windows/Fonts/segoeui.ttf", 27)
F_TAG = ImageFont.truetype("C:/Windows/Fonts/segoeuib.ttf", 22)
F_TIT = ImageFont.truetype("C:/Windows/Fonts/segoeuib.ttf", 58)
F_MID = ImageFont.truetype("C:/Windows/Fonts/segoeui.ttf", 30)
F_TERM = ImageFont.truetype("C:/Windows/Fonts/consola.ttf", 20)
CAP_H = 0          # pas de sous-titres
TAGS = True        # petite etiquette de scene en haut a gauche (mettre False pour la retirer)


def read_txt(name):
    raw = open(os.path.join(LG, name), "rb").read()
    try:
        return raw.decode("utf-8")
    except UnicodeDecodeError:
        return raw.decode("cp1252")


def base_with_image(path, tag, caption, top=44):
    im = Image.open(path).convert("RGB")
    area_h = H - CAP_H - top
    s = min(W / im.width, area_h / im.height)
    im = im.resize((int(im.width * s), int(im.height * s)), Image.LANCZOS)
    canvas = Image.new("RGB", (W, H), BG)
    canvas.paste(im, ((W - im.width) // 2, top + (area_h - im.height) // 2))
    return decorate(canvas, tag, caption)


def decorate(canvas, tag, caption):
    d = ImageDraw.Draw(canvas, "RGBA")
    caption = None
    if tag and TAGS:
        tw = d.textlength(tag, font=F_TAG)
        d.rounded_rectangle((14, 8, 14 + tw + 24, 40), 8, fill=(0, 120, 212, 235))
        d.text((26, 10), tag, font=F_TAG, fill="white")
    if caption:
        d.rectangle((0, H - CAP_H, W, H), fill=(0, 0, 0, 215))
        lines = textwrap.wrap(caption, 78)[:3]
        y = H - CAP_H + (CAP_H - 33 * len(lines)) // 2
        for ln in lines:
            d.text((W // 2 - d.textlength(ln, font=F_SUB) / 2, y), ln, font=F_SUB, fill="white")
            y += 33
    return canvas


def terminal_frames(text, tag, caption, secs_per_line=0.35, hold=3.5):
    """Texte qui apparait ligne par ligne, puis reste affiche."""
    lines = text.replace("\r", "").split("\n")
    out = []
    n = len(lines)
    steps = list(range(1, n + 1))
    for k in steps:
        canvas = Image.new("RGB", (W, H), (12, 12, 12))
        d = ImageDraw.Draw(canvas)
        d.rectangle((0, 44, W, 76), fill=(40, 40, 40))
        d.text((16, 49), "Terminal PowerShell (sortie reelle)", font=F_TERM, fill=(200, 200, 200))
        shown = lines[:k][-22:]
        y = 90
        for ln in shown:
            col = (130, 220, 130) if ln.startswith("PS>") else (240, 120, 120) if "ECART" in ln or "ECHEC" in ln else (110, 190, 255) if ln.startswith("#") else (225, 225, 225)
            d.text((22, y), ln[:112], font=F_TERM, fill=col)
            y += 24
        decorate(canvas, tag, caption)
        out.append((np.array(canvas), max(1, int(secs_per_line * FPS))))
    out[-1] = (out[-1][0], int(hold * FPS))
    return out


def card(title, sub, secs=4):
    canvas = Image.new("RGB", (W, H), (14, 40, 78))
    d = ImageDraw.Draw(canvas)
    d.text((W // 2 - d.textlength(title, font=F_TIT) / 2, 250), title, font=F_TIT, fill="white")
    y = 340
    for ln in textwrap.wrap(sub, 70):
        d.text((W // 2 - d.textlength(ln, font=F_MID) / 2, y), ln, font=F_MID, fill=(190, 215, 245))
        y += 42
    return [(np.array(canvas), int(secs * FPS))]


def still(path, tag, caption, secs):
    return [(np.array(base_with_image(path, tag, caption)), int(secs * FPS))]


shots = lambda n: os.path.join(FR, n)
rap = lambda n: os.path.join(RAP, "shots-cropped", n)
seq = []
seq += card("E-Bank", "Demonstration du travail complementaire : credit securise, Telegram (MCP), Kafka, Keycloak")
seq += still(os.path.join(RAP, "diagrams", "architecture.png"), "Introduction",
             "Angular et Telegram deposent des demandes. La passerelle route, Keycloak authentifie, chaque service verifie le jeton. Le credit publie sur Kafka, les notifications consomment.", 9)
# Scene 1
T = "Scene 1 - Double depot"
seq += still(shots("s1_01_login.png"), T, "Connexion par Keycloak (OIDC) en tant que client1.", 3.5)
seq += still(shots("s1_02_form.png"), T, "Depot d'une premiere demande : 25 000 sur 60 mois.", 3.5)
seq += still(shots("s1_03_recap.png"), T, "Un recapitulatif s'affiche : rien n'est enregistre avant la confirmation.", 4)
seq += still(shots("s1_04_reference.png"), T, "Confirmation : la reference est renvoyee, statut En attente.", 5)
seq += still(shots("s1_05_mes_demandes.png"), T, "La demande apparait dans Mes demandes.", 3.5)
seq += still(rap("F1-telegram-liaison-et-depot.png"), T + " (capture reelle du bot)",
             "Le compte Telegram est lie depuis la session Angular avec un code a usage unique (/lier), puis /credit lance le dialogue guide.", 8)
seq += still(rap("F2-telegram-recapitulatif-confirmation.png"), T + " (capture reelle du bot)",
             "Le bot collecte montant et duree, affiche un recapitulatif et attend un « oui » explicite avant d'appeler l'outil MCP.", 8)
seq += still(shots("s1_06_deux_canaux.png"), T, "Meme client, deux canaux : les demandes ANGULAR et TELEGRAM sont dans Mes demandes.", 6)
# Scene 2
T = "Scene 2 - Depot Telegram interrompu"
seq += terminal_frames(read_txt("s2_before.txt"), T, "Avant : six demandes pour client1.", hold=3)
seq += terminal_frames(read_txt("s2_after.txt"), T, "Le client prepare une demande de 20 000 puis s'arrete sans confirmer : aucune demande n'est creee.", hold=6)
# Scene 3
T = "Scene 3 - Espace conseiller"
seq += still(shots("s3_01_dashboard_avant.png"), T, "Le conseiller se connecte : tableau de bord (en attente, acceptees, refusees, delai moyen).", 6)
seq += still(shots("s3_02_demandes.png"), T, "La liste contient les demandes des deux canaux.", 4)
seq += still(shots("s3_03_sans_motif.png"), T, "Refus sans motif : bloque, le motif est obligatoire.", 5)
seq += still(shots("s3_04_motif.png"), T, "Avec un motif, la decision peut etre enregistree.", 4)
seq += still(shots("s3_05_apres_decision.png"), T, "La demande issue de Telegram est maintenant traitee.", 4)
seq += still(shots("s3_06_dashboard_apres.png"), T, "Le tableau de bord est mis a jour.", 5)
seq += still(shots("s3_07_dashboard_filtre.png"), T, "Filtre par periode : seules les demandes d'aujourd'hui sont comptees.", 5)
seq += still(shots("s3_08_client_refusee.png"), T + " - cote client", "Le client voit le nouveau statut avec le motif de la decision.", 6)
seq += still(shots("s3_09_notifications.png"), T + " - cote client", "Et une notification dans Angular.", 4)
# Scene 4
T = "Scene 4 - Securite Keycloak / OAuth 2.0"
seq += terminal_frames(read_txt("s4_securite.txt"), T, "Controles cote serveur : sans jeton 401 ; un autre client 403 ; un client ne voit pas le tableau de bord et ne decide pas ; le conseiller y accede.", secs_per_line=0.7, hold=6)
# Scene 5
T = "Scene 5 - Resilience Kafka et idempotence"
seq += terminal_frames(read_txt("s5_resilience.txt"), T, "On coupe les notifications, le conseiller decide, on redemarre : la notification est rattrapee. Le meme evenement rejoue deux fois ne cree aucun doublon.", secs_per_line=0.8, hold=8)
seq += still(shots("s5_01_notifications.png"), T, "Les notifications du client dans Angular.", 4)
# Scene 6
T = "Scene 6 - Extension : suivi par Telegram"
seq += still(rap("F3-telegram-mes-demandes.png"), T + " (capture reelle du bot)",
             "/mes_demandes renvoie l'etat des demandes du client lie, avec statuts et motifs. /suivi CR-... donne le detail d'une demande.", 9)
seq += terminal_frames(read_txt("s6_suivi.txt"), T, "Cote serveur, l'outil MCP myCreditRequests ne renvoie que les demandes du client lie.", secs_per_line=0.25, hold=5)
seq += card("Fin", "Deux canaux, traitement par le conseiller, droits verifies cote serveur, notifications fiables apres une panne.", 5)

out = os.path.join(HERE, "E-Bank-demo.mp4")
fade = int(0.4 * FPS)
w = imageio.get_writer(out, fps=FPS, codec="libx264", quality=7, macro_block_size=16, pixelformat="yuv420p")
prev = None
total = 0
for arr, n in seq:
    if prev is not None:
        for i in range(1, fade + 1):
            a = i / fade
            w.append_data((prev * (1 - a) + arr * a).astype(np.uint8))
        total += fade
    for _ in range(n):
        w.append_data(arr)
    total += n
    prev = arr
w.close()
print("video:", out, "duree %.0f s" % (total / FPS))
