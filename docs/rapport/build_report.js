// Genere docs/rapport/Rapport-E-Bank.docx (rapport de projet avec captures et demonstrations).
const fs = require("fs");
const path = require("path");
const {
  Document, Packer, Paragraph, TextRun, ImageRun, Table, TableRow, TableCell, WidthType, ShadingType,
  BorderStyle, AlignmentType, HeadingLevel, LevelFormat, TableOfContents, Footer, PageNumber, PageBreak,
  VerticalAlign,
} = require("docx");

const ROOT = path.resolve(__dirname, "..");
const SHOTS = path.join(__dirname, "shots-cropped");
const DIAG = path.join(__dirname, "diagrams");
const NAVY = "1F3A5F", BLUE = "2E75B6", GREYBG = "F3F4F6", HEAD = "DCE6F2";
const W = 9412; // largeur utile A4 (DXA) avec marges de 2,2 cm
let figN = 0, tabN = 0;

// ------------------------------------------------------------------ helpers
const run = (text, o = {}) => new TextRun({ text, font: "Calibri", size: 22, ...o });
const para = (text, o = {}) => new Paragraph({
  spacing: { after: 120, line: 276 }, alignment: AlignmentType.JUSTIFIED,
  ...o, children: Array.isArray(text) ? text : [run(text)],
});
const rich = (parts) => para(parts.map(p => typeof p === "string" ? run(p) : run(p.t, p)));
const h1 = (t) => new Paragraph({ heading: HeadingLevel.HEADING_1, children: [new TextRun({ text: t })] });
const h2 = (t) => new Paragraph({ heading: HeadingLevel.HEADING_2, children: [new TextRun({ text: t })] });
const bullet = (parts) => new Paragraph({
  numbering: { reference: "bullets", level: 0 }, spacing: { after: 60, line: 264 },
  children: (Array.isArray(parts) ? parts : [parts]).map(p => typeof p === "string" ? run(p) : run(p.t, p)),
});

function pngSize(file) {
  const b = fs.readFileSync(file);
  return { w: b.readUInt32BE(16), h: b.readUInt32BE(20) };
}
function figure(file, caption, widthPx = 560) {
  const { w, h } = pngSize(file);
  figN += 1;
  return [
    new Paragraph({
      alignment: AlignmentType.CENTER, keepNext: true, spacing: { before: 120, after: 60 },
      children: [new ImageRun({ type: "png", data: fs.readFileSync(file), transformation: { width: widthPx, height: Math.round(widthPx * h / w) },
        altText: { title: caption, description: caption, name: path.basename(file) } })],
    }),
    new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 200 },
      children: [run(`Figure ${figN} : ${caption}`, { italics: true, size: 19, color: "444444" })] }),
  ];
}
const shot = (name, caption, widthPx = 520) => figure(path.join(SHOTS, name), caption, widthPx);

const border = { style: BorderStyle.SINGLE, size: 4, color: "B8C4D6" };
const borders = { top: border, bottom: border, left: border, right: border };
function table(cols, header, rows, caption) {
  const total = cols.reduce((a, b) => a + b, 0);
  const cell = (txt, i, isHead, keep = true) => new TableCell({
    width: { size: cols[i], type: WidthType.DXA }, borders, verticalAlign: VerticalAlign.CENTER,
    shading: isHead ? { fill: NAVY, type: ShadingType.CLEAR, color: "auto" } : undefined,
    margins: { top: 60, bottom: 60, left: 100, right: 100 },
    children: String(txt).split("\n").map(line => new Paragraph({ spacing: { after: 0 }, keepNext: keep,
      children: [run(line, { size: 19, bold: isHead, color: isHead ? "FFFFFF" : "000000" })] })),
  });
  const out = [];
  if (caption) { tabN += 1; out.push(new Paragraph({ keepNext: true, spacing: { before: 120, after: 80 },
    children: [run(`Tableau ${tabN} : ${caption}`, { italics: true, size: 19, color: "444444" })] })); }
  out.push(new Table({
    width: { size: total, type: WidthType.DXA }, columnWidths: cols,
    rows: [new TableRow({ tableHeader: true, children: header.map((t, i) => cell(t, i, true)) }),
      ...rows.map((r, ri) => new TableRow({ cantSplit: true, children: r.map((t, i) => cell(t, i, false, ri < rows.length - 1)) }))],
  }));
  out.push(new Paragraph({ spacing: { after: 160 }, children: [] }));
  return out;
}
function code(lines) {
  return lines.map((l, i) => new Paragraph({
    spacing: { after: 0, line: 240 }, keepLines: true, keepNext: i < lines.length - 1,
    shading: { type: ShadingType.CLEAR, fill: GREYBG, color: "auto" },
    border: i === 0 ? { top: { style: BorderStyle.SINGLE, size: 4, color: "C9CED6", space: 4 } } :
      i === lines.length - 1 ? { bottom: { style: BorderStyle.SINGLE, size: 4, color: "C9CED6", space: 4 } } : undefined,
    children: [new TextRun({ text: l === "" ? " " : l, font: "Consolas", size: 17 })],
  })).concat([new Paragraph({ spacing: { after: 120 }, children: [] })]);
}
const note = (title, text) => new Table({
  width: { size: W, type: WidthType.DXA }, columnWidths: [W],
  rows: [new TableRow({ cantSplit: true, children: [new TableCell({
    width: { size: W, type: WidthType.DXA },
    borders: { top: border, bottom: border, right: border, left: { style: BorderStyle.SINGLE, size: 24, color: BLUE } },
    shading: { type: ShadingType.CLEAR, fill: "EEF4FB", color: "auto" },
    margins: { top: 100, bottom: 100, left: 160, right: 160 },
    children: [new Paragraph({ spacing: { after: 40 }, keepNext: true, children: [run(title, { bold: true, color: NAVY })] }),
      new Paragraph({ spacing: { after: 0 }, children: [run(text, { size: 20 })] })],
  })] })],
});
const spacer = () => new Paragraph({ spacing: { after: 160 }, children: [] });

// ------------------------------------------------------------------ couverture
const cover = [
  new Paragraph({ spacing: { before: 2400, after: 200 }, children: [run("PROJET E-BANK", { size: 28, bold: true, color: BLUE, characterSpacing: 60 })] }),
  new Paragraph({ spacing: { after: 160 }, children: [run("Demande de crédit sécurisée", { size: 64, bold: true, color: NAVY })] }),
  new Paragraph({ spacing: { after: 600 }, border: { bottom: { style: BorderStyle.SINGLE, size: 12, color: BLUE, space: 8 } },
    children: [run("Angular, Telegram via MCP, Spring Cloud, Kafka et Keycloak", { size: 28, color: "444444" })] }),
  new Paragraph({ spacing: { after: 80 }, children: [run("Rapport de projet", { size: 28, bold: true })] }),
  new Paragraph({ spacing: { after: 80 }, children: [run("Architectures micro-services : Spring Cloud, Spring AI, MCP, Angular", { size: 24 })] }),
  new Paragraph({ spacing: { after: 1800 }, children: [run("Travail complémentaire encadré par Pr. Mohamed YOUSSFI", { size: 24 })] }),
  new Paragraph({ spacing: { after: 60 }, children: [run("Réalisé par : ", { size: 24, bold: true }), run("Salma BALMIR", { size: 24 })] }),
  new Paragraph({ spacing: { after: 60 }, children: [run("Dépôt du projet : ", { size: 24, bold: true }), run("github.com/Salmabalmir55/E-Bank-2027", { size: 24 })] }),
  new Paragraph({ spacing: { after: 60 }, children: [run("Date : ", { size: 24, bold: true }), run("25 décembre 2026", { size: 24 })] }),
];

// ------------------------------------------------------------------ corps
const body = [];
const add = (...x) => x.flat().forEach(e => body.push(e));

add(new Paragraph({ children: [run("Table des matières", { size: 36, bold: true, color: NAVY })], spacing: { after: 200 } }),
  new TableOfContents("Table des matières", { hyperlink: true, headingStyleRange: "1-2" }),
  new Paragraph({ children: [new PageBreak()] }));

// 1 -----------------------------------------------------------------
add(h1("1. Contexte et objectifs"),
  para("L'application E-Bank est un ensemble de micro-services Spring Cloud (clients, comptes, passerelle, annuaire Eureka) accompagnés d'un chatbot basé sur Spring AI et le protocole MCP, et d'un front Angular. Le travail complémentaire demandé consiste à ajouter un parcours sécurisé de demande de crédit, du dépôt par le client jusqu'à la décision du conseiller."),
  para("Le sujet impose deux modes de dépôt qui aboutissent au même micro-service et aux mêmes règles : un formulaire Angular et un dialogue avec le chatbot Telegram, qui transmet la demande par un outil MCP après une confirmation explicite du client. Il demande en plus un tableau de bord pour le conseiller, des événements Apache Kafka, un service de notifications idempotent, une sécurité fondée sur Keycloak (OpenID Connect, OAuth 2.0) et une extension au choix."),
  ...table([3300, 6112], ["Exigence du sujet", "Réalisation"], [
    ["Micro-service de demandes de crédit", "credit-service (Spring Boot, base PostgreSQL credit_db), accessible via la passerelle. Référence CR-aaaammjj-XXXXXX, statut « En attente »."],
    ["Décision du conseiller avec motif", "Acceptation ou refus, motif obligatoire, décision définitive (réponse 409 si déjà traitée)."],
    ["Dépôt depuis Angular", "Formulaire, récapitulatif, confirmation, affichage de la référence."],
    ["Dépôt depuis Telegram via MCP", "Liaison du compte depuis Angular, dialogue guidé, confirmation explicite, outil MCP confirmCreditRequest."],
    ["Tableau de bord conseiller", "Compteurs en attente / acceptées / refusées, délai moyen de décision, filtre par période."],
    ["Événements Kafka", "credit.request.created et credit.request.decided, publiés après le commit, clé = référence."],
    ["Notifications idempotentes", "notification-service : un identifiant d'événement unique, un seul message même en cas de rejeu."],
    ["Sécurité Keycloak", "OIDC côté Angular, OAuth 2.0 et Spring Security côté API, droits appliqués côté serveur."],
    ["Extension au choix", "Suivi des demandes via Telegram (outil MCP myCreditRequests)."],
  ], "Synthèse des exigences et de leur réalisation"));

// 2 -----------------------------------------------------------------
add(h1("2. Architecture"),
  para("La figure 1 présente l'ensemble des composants. Les appels d'Angular passent par la passerelle, qui résout les routes grâce à Eureka. credit-service valide les jetons émis par Keycloak, enregistre les demandes dans sa propre base et publie les événements sur Kafka. notification-service consomme les décisions et stocke les notifications dans une base distincte. Le chatbot ebank-bot appelle credit-service uniquement par le serveur MCP, avec une clé de service."),
  ...figure(path.join(DIAG, "architecture.png"), "Architecture de la solution", 600),
  ...table([2300, 900, 6212], ["Composant", "Port", "Rôle"], [
    ["discovery-service", "8761", "Registre Eureka"],
    ["gateway-service", "9999", "Passerelle API, routes dynamiques /{ID-SERVICE}/..."],
    ["customer-service", "8066", "Clients (REST et outils MCP)"],
    ["ebank-service", "8067", "Comptes bancaires (REST et outils MCP)"],
    ["credit-service", "8068", "Demandes de crédit : REST, base propre, Kafka, serveur MCP /mcp"],
    ["notification-service", "8069", "Notifications : consommateur Kafka, base propre, idempotence"],
    ["ebank-bot", "8058", "Chatbot (Telegram, Discord, Groq) et client MCP"],
    ["angular-front", "4200", "Interface client et conseiller"],
    ["Keycloak", "8180", "Realm ebank, rôles CLIENT et ADVISOR"],
    ["PostgreSQL / Kafka", "5432 / 9092", "Bases credit_db, notification_db, keycloak_db / topics Kafka (mode KRaft)"],
  ], "Composants et ports"),
  para("Choix techniques principaux : Java 21 et Spring Boot pour tous les services ; une base par service (PostgreSQL) ; Kafka en mode KRaft sans ZooKeeper ; l'infrastructure démarre avec un seul fichier docker-compose.yml ; le realm Keycloak est importé par un script idempotent (infra/keycloak)."));

// 3 -----------------------------------------------------------------
add(h1("3. Les deux parcours de dépôt"),
  para("Les deux canaux utilisent les mêmes validations (montant entre 1 000 et 10 000 000, durée entre 6 et 360 mois) et le même statut initial. L'identité du client n'est jamais saisie : elle provient du jeton Keycloak côté Angular, ou de la liaison du compte Telegram côté chatbot."),
  ...figure(path.join(DIAG, "parcours.png"), "Les deux parcours de dépôt", 600),
  h2("3.1 Dépôt depuis Angular"),
  para("Le client connecté saisit le montant et la durée, vérifie un récapitulatif, puis confirme. La passerelle transmet la requête avec le jeton ; credit-service prend l'identité dans la revendication sub du JWT et ignore tout identifiant présent dans le corps de la requête."),
  h2("3.2 Dépôt depuis Telegram via MCP"),
  para("La liaison est faite une seule fois, depuis une session Angular authentifiée : le client génère un code à usage unique valable dix minutes, puis envoie /lier CODE au bot. Pour déposer une demande, le dialogue se déroule en trois temps :"),
  bullet([{ t: "prepareCreditRequest", bold: true }, " valide le montant et la durée et renvoie un jeton de confirmation, sans rien enregistrer ;"]),
  bullet(["le bot présente un récapitulatif et attend la réponse du client ; seule la réponse « oui » est acceptée ;"]),
  bullet([{ t: "confirmCreditRequest", bold: true }, " crée alors la demande, la rattache au client lié, et renvoie la référence."]),
  para("Un échange abandonné, une réponse négative, la commande /annuler, l'inactivité ou un jeton expiré ne créent aucune demande. Le bot n'a pas de jeton utilisateur : il s'authentifie auprès du serveur MCP avec l'en-tête X-Service-Key, et le serveur refuse tout appel si la clé n'est pas configurée."));

// 4 -----------------------------------------------------------------
add(h1("4. Sécurité"),
  para("Keycloak gère l'authentification : le front Angular utilise le flux OpenID Connect avec code d'autorisation et PKCE. Les API sont des serveurs de ressources OAuth 2.0 protégés par Spring Security, qui valident la signature et l'émetteur du jeton. Les droits sont appliqués côté serveur ; le masquage de boutons dans l'interface n'est qu'un confort."),
  ...table([3900, 1500, 1700, 2312], ["Ressource", "CLIENT", "ADVISOR", "Bot (clé de service)"], [
    ["POST /credits, GET /credits/mine", "Oui", "Non", "Non"],
    ["GET /credits, GET /credits/dashboard", "Non", "Oui", "Non"],
    ["POST /credits/{ref}/decision", "Non", "Oui", "Non"],
    ["GET /credits/{ref}", "La sienne seulement", "Non", "Non"],
    ["/telegram/** (code de liaison)", "Oui", "Non", "Non"],
    ["/mcp (outils MCP)", "Non", "Non", "Oui"],
    ["GET /notifications/mine", "Les siennes", "Non", "Non"],
  ], "Droits appliqués côté serveur"));

// 5 -----------------------------------------------------------------
add(h1("5. Événements Kafka et notifications"),
  para("credit-service publie un événement à la création d'une demande, quel que soit le canal, puis un second après la décision. La publication utilise un écouteur transactionnel en phase AFTER_COMMIT : aucun événement n'est émis pour une demande qui n'a pas été enregistrée. La clé du message est la référence de la demande, ce qui conserve l'ordre des événements d'une même demande dans une partition."),
  ...table([2900, 2700, 3812], ["Topic", "Émis quand", "Contenu principal"], [
    ["credit.request.created", "Après l'enregistrement d'une demande", "eventId, type, référence, client, montant, durée"],
    ["credit.request.decided", "Après la décision du conseiller", "Idem, plus la décision et le motif"],
  ], "Topics Kafka"),
  para("notification-service consomme credit.request.decided. Chaque événement porte un eventId unique, protégé par une contrainte d'unicité en base : si le même événement est reçu plusieurs fois, une seule notification est créée et les doublons sont ignorés. Le client lit ses notifications dans Angular, avec un compteur de messages non lus."));

// 6 -----------------------------------------------------------------
add(h1("6. Extension : suivi des demandes via Telegram"),
  para("L'extension choisie ajoute l'outil MCP myCreditRequests. Depuis le chatbot, le client consulte l'état de ses propres demandes (statut, décision et motif) avec /mes_demandes, ou d'une demande précise avec /suivi CR-…. L'outil ne renvoie que les demandes du client lié au compte Telegram : même si la référence demandée appartient à quelqu'un d'autre, elle est simplement introuvable."));

// 7 -----------------------------------------------------------------
add(h1("7. Démonstration"),
  para("La démonstration a été jouée en local le 25 décembre 2026, avec l'infrastructure Docker (PostgreSQL, Kafka, Keycloak), les six services Java et le front Angular, sur des données fictives. Les comptes utilisés sont ceux du realm de démonstration (annexe B). Les captures d'écran proviennent de l'application réellement lancée ; les extraits de journaux sont la sortie brute des scripts du dossier docs/demo."),
  note("Précision sur Telegram", "Le dialogue Telegram a été simulé : les appels MCP présentés sont exactement ceux que le bot envoie à credit-service (même serveur MCP, même clé de service), mais ils ont été émis par un script et non par l'application Telegram. Aucun compte ni jeton Telegram n'a été utilisé."),
  spacer());

add(h2("7.1 Dépôt d'une demande depuis Angular"),
  para("Le client1 se connecte par Keycloak (figure 3), saisit 25 000 sur 60 mois (figure 4), vérifie le récapitulatif (figure 5) et confirme. L'application affiche la référence CR-20261225-5KQWCY avec le statut « En attente » (figure 6)."),
  ...shot("A0-connexion-keycloak.png", "Connexion Keycloak (OpenID Connect)", 580),
  ...shot("A1-formulaire-angular.png", "Formulaire de demande de crédit", 580),
  ...shot("A2-recapitulatif.png", "Récapitulatif avant confirmation", 580),
  ...shot("A3-reference-recue.png", "Référence reçue après confirmation", 580));

add(h2("7.2 Dépôt depuis Telegram via MCP"),
  para("Avec le même compte client1, le scénario enchaîne la liaison du compte, un échange interrompu, puis un dépôt confirmé. La sortie du script demo_part1.py est reproduite ci-dessous (extraits)."),
  para([run("Liaison du compte et échange interrompu", { bold: true, color: NAVY })], { alignment: AlignmentType.LEFT, keepNext: true }),
  ...code([
    "### client1 genere un code de liaison (session Angular authentifiee)",
    "HTTP 200   {\"code\": \"8ZXP6FMF\", \"expiresAt\": \"2026-12-25T23:33:06Z\"}",
    "",
    "### MCP linkTelegramAccount(code, chatId)",
    "{ \"ok\": true, \"message\": \"Compte Telegram lie a votre identite E-Bank.\" }",
    "",
    "### MCP prepareCreditRequest(15000, 36 mois) - AUCUNE demande creee",
    "{ \"ok\": true, \"message\": \"Demande preparee, en attente de confirmation explicite du client.\" }",
    "### Le client abandonne: MCP cancelCreditRequest",
    "{ \"ok\": true, \"message\": \"Demande annulee.\" }",
    "",
    "### Nombre de demandes de client1 avant / apres l'echange interrompu",
    "avant = 1, apres = 1  ->  OK, rien n'a ete cree",
  ]),
  para([run("Dépôt confirmé", { bold: true, color: NAVY })], { alignment: AlignmentType.LEFT, keepNext: true }),
  ...code([
    "### 1) prepareCreditRequest(8000, 24 mois): recapitulatif, attente du 'oui'",
    "{ \"ok\": true, \"message\": \"Demande preparee, en attente de confirmation explicite du client.\" }",
    "### 2) Le client repond 'oui' -> MCP confirmCreditRequest",
    "{ \"ok\": true, \"message\": \"Demande enregistree.\", \"data\": \"CR-20261225-S33RL2\" }",
  ]),
  para("Le même compte possède alors deux demandes, l'une issue d'Angular et l'autre de Telegram. Elles apparaissent ensemble dans la réponse de GET /credits/mine, et myCreditRequests (l'extension) renvoie les mêmes références."),
  ...code([
    "### client1 - GET /credits/mine (via la gateway)",
    "CR-20261225-S33RL2   8000.0   24 mois   PENDING   TELEGRAM",
    "CR-20261225-5KQWCY  25000.0   60 mois   PENDING   ANGULAR",
  ]));

add(h2("7.3 Traitement par le conseiller et tableau de bord"),
  para("Le conseiller1 retrouve les deux demandes, avec leur canal d'origine (figure 7). En traitant une demande, il doit saisir un motif : sans motif, la décision est bloquée (figure 8). Avec un motif (figure 9), la décision est enregistrée. Le tableau de bord se met à jour (figure 10) et agrège les deux canaux."),
  ...shot("C1-conseiller-demandes.png", "Liste des demandes côté conseiller (canaux ANGULAR et TELEGRAM)", 580),
  ...shot("C2-decision-sans-motif-bloquee.png", "Décision sans motif : refusée par l'application", 580),
  ...shot("C3-decision-avec-motif.png", "Décision avec un motif saisi (le message d'erreur précédent est encore affiché)", 580),
  ...shot("C4-tableau-de-bord.png", "Tableau de bord : compteurs et délai moyen", 580),
  para("La demande Telegram avait été refusée avant cette acceptation (section 7.5). Le tableau de bord de la figure 10 affiche donc 2 demandes, 0 en attente, 1 acceptée et 1 refusée, avec un délai moyen de 2 minutes entre le dépôt et la décision."));

add(h2("7.4 Espace client : statut et notifications"),
  para("Dans son espace, le client voit le statut de chaque demande, la décision et le motif (figure 11), puis la notification correspondante avec un compteur de messages non lus (figure 12). La page Telegram permet de générer le code de liaison (figure 13)."),
  ...shot("B1-client-mes-demandes.png", "Espace client : mes demandes", 580),
  ...shot("B2-client-notification.png", "Notification de décision avec compteur de non lues", 580),
  ...shot("B3-client-liaison-telegram.png", "Page de liaison du compte Telegram", 580));

add(h2("7.5 Notifications : arrêt, redémarrage et rejeu"),
  para("Pour vérifier la robustesse du consommateur, notification-service a été arrêté avant le traitement d'une demande. Le conseiller a refusé la demande Telegram avec le motif « Capacité de remboursement insuffisante » ; la décision a été conservée, et une seconde tentative de la modifier a été rejetée (HTTP 409). Le service a ensuite été redémarré : il a rattrapé l'événement manqué et la notification est apparue chez le client."),
  ...code([
    "### conseiller1 - POST /credits/CR-20261225-S33RL2/decision",
    "HTTP 200   status: REFUSED   decisionReason: Capacite de remboursement insuffisante",
    "",
    "### Tentative de modifier la decision deja prise",
    "HTTP 409   \"La demande CR-20261225-S33RL2 a deja ete traitee\"",
    "",
    "### client1 - GET /notifications/mine apres redemarrage du consommateur",
    "HTTP 200   [ { \"reference\": \"CR-20261225-S33RL2\", \"decision\": \"REFUSED\",",
    "              \"message\": \"Votre demande de credit CR-20261225-S33RL2 a ete refusee. ...\" } ]",
  ]),
  para("L'événement credit.request.decided a ensuite été relu sur le topic et republié deux fois avec le même eventId. Le client n'a toujours qu'une seule notification, et le journal du service indique que les doublons ont été ignorés."),
  ...code([
    "Evenement lu sur le topic (cle|valeur):",
    "CR-20261225-S33RL2|{\"eventId\":\"ab4974b4-743f-424d-a136-3919ff367914\",",
    "  \"type\":\"CREDIT_REQUEST_DECIDED\",\"reference\":\"CR-20261225-S33RL2\",\"status\":\"REFUSED\", ...}",
    "Republication du MEME evenement (meme eventId), 2 fois...",
    "",
    "client1 - notifications APRES le rejeu: 1 notification(s): ['CR-20261225-S33RL2']",
    "Resultat: OK - aucun doublon",
    "",
    "[notification-service] Evenement ab4974b4-... deja traite: ignore (rejeu)",
    "[notification-service] Evenement ab4974b4-... deja traite: ignore (rejeu)",
  ]));

add(h2("7.6 Droits et isolation"),
  para("Les contrôles ci-dessous ont été joués contre la passerelle, avec les jetons réels de client1, client2 et conseiller1. Tous les résultats correspondent à l'attendu."),
  ...table([5100, 1200, 1500, 1612], ["Contrôle", "Obtenu", "Attendu", "Verdict"], [
    ["GET /credits/mine sans jeton", "401", "401", "OK"],
    ["client2 lit la demande de client1", "403", "403 ou 404", "OK"],
    ["client1 consulte le tableau de bord", "403", "403", "OK"],
    ["client1 liste toutes les demandes", "403", "403", "OK"],
    ["client1 tente une décision", "403", "403", "OK"],
    ["conseiller1 tente de déposer une demande", "403", "403", "OK"],
    ["conseiller1 décide sans motif", "400", "400", "OK"],
    ["Serveur MCP avec une mauvaise clé de service", "401", "401 ou 403", "OK"],
    ["Serveur MCP sans en-tête X-Service-Key", "401", "401 ou 403", "OK"],
  ], "Résultats des contrôles de sécurité"));

// 8 -----------------------------------------------------------------
add(h1("8. Tests automatisés"),
  para("Les tests unitaires et d'intégration des trois modules développés pour ce travail ont été exécutés avec Maven : 70 tests, aucun échec ni erreur."),
  ...table([3000, 4712, 1700], ["Module", "Classes de test", "Tests"], [
    ["credit-service", "CreditDecisionTest, CreditEventsTest, CreditRequestServiceTest, CreditSecurityTest, DashboardTest, CreditMcpToolsTest, TelegramServiceTest", "43 réussis"],
    ["notification-service", "NotificationSecurityTest, NotificationServiceTest (dont rejeu et traitement parallèle)", "9 réussis"],
    ["ebank-bot", "CreditDialogTest (machine à états du dialogue), EbankAIAgentPromptTest", "18 réussis"],
  ], "Résultats des tests Maven"),
  para("Le test de contexte EbankBotApplicationTests.contextLoads n'est pas compté : il échoue lorsque les autres services ne sont pas démarrés (le client MCP se connecte au lancement), et il échouait déjà avant ces développements."));

// 9 -----------------------------------------------------------------
add(h1("9. Limites et perspectives"),
  bullet([{ t: "Pas d'outbox transactionnelle. ", bold: true }, "L'événement Kafka est publié après le commit ; si Kafka est indisponible à cet instant précis, la demande existe mais l'événement n'est pas réémis automatiquement. Un patron outbox corrigerait ce point."]),
  bullet([{ t: "Telegram non testé en réel. ", bold: true }, "Le dialogue est une machine à états déterministe, couverte par 16 tests unitaires, et le serveur MCP a été exercé directement. L'échange avec l'API Telegram nécessite un compte et un jeton personnels."]),
  bullet([{ t: "Configuration de démonstration. ", bold: true }, "Keycloak tourne en mode développement avec des comptes fictifs, et la clé de service du bot est une valeur locale. Ces valeurs ne doivent jamais être réutilisées en production."]),
  bullet([{ t: "Pistes. ", bold: true }, "Journal d'audit alimenté par un second consommateur Kafka, tableau de bord reconstruit à partir des événements, traçage distribué du dépôt Telegram jusqu'au service de crédit."]));

// 10 ----------------------------------------------------------------
add(h1("10. Conclusion"),
  para("Le projet couvre le socle commun du sujet : un micro-service de crédit unique pour les deux canaux de dépôt, la confirmation explicite côté Telegram, un tableau de bord pour le conseiller, des événements Kafka publiés après commit, des notifications idempotentes, et une sécurité appliquée côté serveur avec Keycloak. La démonstration montre que les deux demandes d'un même client apparaissent chez le conseiller, que la décision met à jour le tableau de bord et l'espace client, qu'un client ne peut ni lire la demande d'un autre ni accéder aux fonctions du conseiller, et qu'un rejeu d'événement ne crée pas de doublon. L'extension de suivi par Telegram complète le parcours."));

// Annexes ----------------------------------------------------------
add(new Paragraph({ children: [new PageBreak()] }),
  h1("Annexe A. Lancement du projet"),
  para("Les commandes se lancent depuis la racine du dépôt (Java 21, Node.js et Docker Desktop requis). Le README du dépôt détaille toutes les variables de configuration."),
  ...code([
    "docker compose up -d",
    "./infra/keycloak/import-realm.ps1          # une seule fois",
    "$env:BOT_SERVICE_KEY = \"une-valeur-secrete\"  # identique pour credit-service et ebank-bot",
    "",
    "./mvnw -f discovery-service/pom.xml spring-boot:run",
    "./mvnw -f customer-service/pom.xml spring-boot:run",
    "./mvnw -f ebank-service/pom.xml spring-boot:run",
    "./mvnw -f credit-service/pom.xml spring-boot:run",
    "./mvnw -f notification-service/pom.xml spring-boot:run",
    "./mvnw -f gateway-service/pom.xml spring-boot:run",
    "",
    "cd angular-front; npm install; npm start   # http://localhost:4200",
  ]),
  h1("Annexe B. Comptes de démonstration"),
  ...table([2800, 3000, 3612], ["Utilisateur", "Mot de passe", "Rôle"], [
    ["client1", "client123", "CLIENT"],
    ["client2", "client123", "CLIENT"],
    ["conseiller1", "conseiller123", "ADVISOR"],
    ["admin (console Keycloak)", "admin", "Administration"],
  ], "Comptes du realm de démonstration (usage local uniquement)"),
  h1("Annexe C. Fichiers de démonstration"),
  para("Les scripts et journaux de la démonstration sont dans le dossier docs/demo du dépôt : demo_lib.py (utilitaires REST et client MCP), demo_part1.py (Telegram, droits et isolation), part2b.py à part2e.py (décision, redémarrage et rejeu) et les journaux part1.log à part2f.log. Les captures d'écran sont dans docs/screenshots/demo."));

// ------------------------------------------------------------------ document
const doc = new Document({
  creator: "Salma BALMIR",
  title: "Rapport de projet E-Bank : demande de crédit sécurisée",
  description: "Rapport avec captures d'écran et démonstrations",
  features: { updateFields: true },
  styles: {
    default: { document: { run: { font: "Calibri", size: 22 } } },
    paragraphStyles: [
      { id: "Heading1", name: "Heading 1", basedOn: "Normal", next: "Normal", quickFormat: true,
        run: { font: "Calibri", size: 34, bold: true, color: NAVY },
        paragraph: { spacing: { before: 360, after: 160 }, keepNext: true, outlineLevel: 0,
          border: { bottom: { style: BorderStyle.SINGLE, size: 8, color: BLUE, space: 4 } } } },
      { id: "Heading2", name: "Heading 2", basedOn: "Normal", next: "Normal", quickFormat: true,
        run: { font: "Calibri", size: 27, bold: true, color: BLUE },
        paragraph: { spacing: { before: 280, after: 120 }, keepNext: true, outlineLevel: 1 } },
    ],
  },
  numbering: { config: [{ reference: "bullets", levels: [{ level: 0, format: LevelFormat.BULLET, text: "•",
    alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 540, hanging: 270 } } } }] }] },
  sections: [
    { properties: { page: { size: { width: 11906, height: 16838 }, margin: { top: 1247, bottom: 1247, left: 1247, right: 1247 } } },
      children: cover },
    { properties: { page: { size: { width: 11906, height: 16838 }, margin: { top: 1247, bottom: 1247, left: 1247, right: 1247 },
        pageNumbers: { start: 1 } } },
      footers: { default: new Footer({ children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [
        run("Projet E-Bank – Demande de crédit sécurisée   |   Page ", { size: 18, color: "666666" }),
        new TextRun({ children: [PageNumber.CURRENT], font: "Calibri", size: 18, color: "666666" })] })] }) },
      children: body },
  ],
});

Packer.toBuffer(doc).then(buf => {
  fs.writeFileSync(path.join(__dirname, "Rapport-E-Bank.docx"), buf);
  console.log("docx ecrit:", buf.length, "octets");
});
