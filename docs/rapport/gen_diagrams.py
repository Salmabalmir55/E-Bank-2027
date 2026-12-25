"""Schemas du rapport (architecture et parcours de depot), generes avec matplotlib."""
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib.patches import FancyBboxPatch, FancyArrowPatch

NAVY, BLUE, GREEN, ORANGE, PURPLE, GREY = "#1F3A5F", "#2E75B6", "#2E8B57", "#D98A1F", "#7B4FA3", "#6B7280"
OUT = "diagrams"


def box(ax, x, y, w, h, text, color, sub=None, fs=10):
    ax.add_patch(FancyBboxPatch((x, y), w, h, boxstyle="round,pad=0.02,rounding_size=0.12",
                                fc="white", ec=color, lw=2))
    ax.add_patch(FancyBboxPatch((x, y + h - 0.32), w, 0.32, boxstyle="round,pad=0.02,rounding_size=0.12",
                                fc=color, ec=color, lw=2))
    ax.text(x + w / 2, y + h - 0.16, text, ha="center", va="center", color="white", fontsize=fs, fontweight="bold")
    if sub:
        ax.text(x + w / 2, y + (h - 0.32) / 2, sub, ha="center", va="center", color="#222", fontsize=fs - 2)


def arrow(ax, p1, p2, label=None, color=GREY, style="-|>", rad=0.0, lo=(0, 0.12), fs=8, ls="-"):
    ax.add_patch(FancyArrowPatch(p1, p2, arrowstyle=style, mutation_scale=14, color=color, lw=1.6,
                                 connectionstyle="arc3,rad=%s" % rad, linestyle=ls))
    if label:
        ax.text((p1[0] + p2[0]) / 2 + lo[0], (p1[1] + p2[1]) / 2 + lo[1], label, ha="center", va="bottom",
                fontsize=fs, color=color, bbox=dict(fc="white", ec="none", pad=1))


# ---------------------------------------------------------------- architecture
fig, ax = plt.subplots(figsize=(13, 8.2))
ax.set_xlim(0, 13.2); ax.set_ylim(0, 8.6); ax.axis("off")
ax.text(6.6, 8.35, "Architecture E-Bank : demande de credit securisee", ha="center", fontsize=14, fontweight="bold", color=NAVY)

box(ax, 4.2, 6.4, 2.8, 1.4, "Keycloak (8180)", PURPLE, "Realm ebank\nroles CLIENT / ADVISOR")
box(ax, 0.3, 3.9, 2.5, 1.5, "Angular (4200)", BLUE, "Espace client\nEspace conseiller")
box(ax, 3.9, 3.9, 2.3, 1.5, "API Gateway", NAVY, "9999\nroutes via Eureka")
box(ax, 7.2, 3.9, 2.8, 1.5, "credit-service (8068)", GREEN, "REST + serveur MCP /mcp\nregles metier")
box(ax, 11.0, 3.9, 2.0, 1.5, "PostgreSQL", GREY, "credit_db\nnotification_db\nkeycloak_db", fs=10)
box(ax, 0.3, 1.5, 2.5, 1.5, "Telegram", BLUE, "Client\n(chatbot)")
box(ax, 3.9, 1.5, 2.3, 1.5, "ebank-bot (8058)", GREEN, "Dialogue + client MCP")
box(ax, 7.2, 1.5, 2.8, 1.5, "Apache Kafka (9092)", ORANGE, "credit.request.created\ncredit.request.decided", fs=10)
box(ax, 11.0, 1.5, 2.0, 1.5, "notification-service", GREEN, "8069\nidempotent", fs=9)
ax.add_patch(FancyBboxPatch((0.3, 0.15), 12.7, 0.75, boxstyle="round,pad=0.02,rounding_size=0.12", fc="#F5F8FC", ec=NAVY, lw=1.5))
ax.text(6.65, 0.52, "Eureka (8761) : registre de services     |     customer-service (8066) et ebank-service (8067) : clients et comptes (REST + outils MCP)",
        ha="center", va="center", fontsize=9.5, color="#222")

arrow(ax, (2.8, 4.65), (3.9, 4.65), "JWT Bearer", BLUE)
arrow(ax, (6.2, 4.65), (7.2, 4.65), "REST", NAVY)
arrow(ax, (10.0, 4.65), (11.0, 4.65), "JPA", GREY)
arrow(ax, (1.2, 5.4), (4.2, 6.9), "OIDC (code + PKCE)", PURPLE, lo=(-0.6, 0.05))
arrow(ax, (7.0, 6.9), (8.6, 5.4), "valide le JWT", PURPLE, ls="--", lo=(0.9, 0.05))
arrow(ax, (2.8, 2.25), (3.9, 2.25), "messages", BLUE, style="<|-|>")
arrow(ax, (6.2, 2.8), (7.4, 3.9), "", GREEN)
ax.text(5.05, 3.4, "outils MCP + X-Service-Key", ha="center", va="center", fontsize=8, color=GREEN)
arrow(ax, (8.6, 3.9), (8.6, 3.0), "", ORANGE)
ax.text(8.75, 3.45, "publie APRES commit\n(cle = reference)", fontsize=8, color=ORANGE, va="center")
arrow(ax, (10.0, 2.25), (11.0, 2.25), "consomme", ORANGE, lo=(0, -0.4))
arrow(ax, (12.0, 3.0), (12.0, 3.9), "notification_db", GREY, lo=(0.0, -0.45), ls="--")
plt.savefig(OUT + "/architecture.png", dpi=170, bbox_inches="tight", facecolor="white")
plt.close()

# ---------------------------------------------------------------- parcours de depot
fig, axes = plt.subplots(1, 2, figsize=(13, 6.6))
for ax in axes:
    ax.set_xlim(0, 10); ax.set_ylim(0, 10); ax.axis("off")


def steps(ax, title, color, items):
    ax.text(5, 9.6, title, ha="center", fontsize=13, fontweight="bold", color=color)
    y = 8.7
    for i, (head, detail) in enumerate(items, 1):
        h = 1.25
        ax.add_patch(FancyBboxPatch((0.4, y - h), 9.2, h, boxstyle="round,pad=0.02,rounding_size=0.15",
                                    fc="#F5F8FC", ec=color, lw=1.6))
        ax.add_patch(plt.Circle((1.0, y - h / 2), 0.33, color=color))
        ax.text(1.0, y - h / 2, str(i), color="white", ha="center", va="center", fontsize=11, fontweight="bold")
        ax.text(1.6, y - 0.38, head, fontsize=10, fontweight="bold", va="center", color="#111")
        ax.text(1.6, y - 0.85, detail, fontsize=8.6, va="center", color="#333")
        if i < len(items):
            ax.annotate("", xy=(5, y - h - 0.22), xytext=(5, y - h + 0.0),
                        arrowprops=dict(arrowstyle="-|>", color=color, lw=1.6))
        y -= h + 0.25


steps(axes[0], "Parcours 1 : formulaire Angular", BLUE, [
    ("Connexion OIDC (Keycloak)", "Code + PKCE, jeton JWT avec le role CLIENT"),
    ("Saisie montant et duree, recapitulatif", "Le client verifie puis confirme"),
    ("POST /credits via la gateway", "Identite = claim sub du JWT (jamais le corps)"),
    ("Enregistrement \"En attente\" + reference", "CR-aaaammjj-XXXXXX, canal ANGULAR"),
    ("Evenement Kafka apres commit", "credit.request.created, cle = reference"),
])
steps(axes[1], "Parcours 2 : chatbot Telegram via MCP", GREEN, [
    ("Liaison unique depuis Angular", "Code a usage unique (10 min) -> /lier CODE"),
    ("Dialogue : montant puis duree", "prepareCreditRequest : ne cree RIEN"),
    ("Recapitulatif et confirmation explicite", "Seul un \"oui\" appelle confirmCreditRequest"),
    ("Meme microservice, memes validations", "Rattachee au client lie, canal TELEGRAM"),
    ("Reference renvoyee + evenement Kafka", "Abandon, /annuler ou expiration : aucune demande"),
])
plt.tight_layout()
plt.savefig(OUT + "/parcours.png", dpi=170, bbox_inches="tight", facecolor="white")
plt.close()
print("ok")
