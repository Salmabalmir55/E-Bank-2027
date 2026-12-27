# Guide de la vidéo de démonstration E-Bank

Durée visée : environ 14 minutes. Public : le Pr. Youssfi et le groupe.
Extension présentée : **Suivi des demandes via Telegram** (`/mes_demandes`, `/suivi CR-…`, outil MCP `myCreditRequests`). C'est celle qui est implémentée dans le dépôt (README, section « Extension »). Le tableau de bord du conseiller fait partie du socle demandé, pas de l'extension.

Fichiers associés dans ce dossier :
- `demo_commands.ps1` (PowerShell) et `demo_commands.sh` (Git Bash) : commandes à copier pendant l'enregistrement ;
- `demo_angular.spec.ts` : parcours Angular rejoué lentement avec Playwright (non exécuté, voir la fin).

## 1. Adresses, ports et comptes

| Élément | Adresse | Remarque |
|---|---|---|
| Angular | http://localhost:4200 | `npm start` dans `angular-front` |
| Passerelle | http://localhost:9999 | routes `/CREDIT-SERVICE/**`, `/NOTIFICATION-SERVICE/**`, etc. |
| Keycloak | http://localhost:8180 | realm `ebank`, console `admin` / `admin` |
| Eureka | http://localhost:8761 | tous les services doivent être UP |
| credit-service / notification-service | 8068 / 8069 | MCP du crédit sur `:8068/mcp` |
| customer-service / ebank-service | 8066 / 8067 | socle |
| ebank-bot | 8058 | Telegram, Discord, chat web (conseiller) |
| Kafka | `localhost:9092`, conteneur `ebdemo-kafka` | topics `credit.request.created` et `credit.request.decided` |
| PostgreSQL | conteneur `ebdemo-postgres`, utilisateur `ebank` | bases `credit_db`, `notification_db` |

| Compte | Mot de passe | Rôle |
|---|---|---|
| `client1` | `client123` | CLIENT (client du socle n° 1, Acil) |
| `client2` | `client123` | CLIENT (n° 2, Celia) |
| `conseiller1` | `conseiller123` | ADVISOR |

Ces comptes sont des comptes de démonstration locaux. Ne les montrez pas comme des identifiants réels.

## 2. Checklist avant d'enregistrer

**Ordre de démarrage**
1. Docker Desktop, puis `docker start ebdemo-postgres ebdemo-kafka`, attendre 10 s, puis `docker start ebdemo-keycloak`.
2. IntelliJ : `1 - Services (sans le bot)` (discovery d'abord, passerelle en dernier), puis `ebank-bot`. `BOT_SERVICE_KEY` doit être définie avant le lancement d'IntelliJ.
3. `npm start` dans `angular-front`.
4. Vérifier http://localhost:8761 : CUSTOMER, EBANK, CREDIT, NOTIFICATION, GATEWAY et EBANK-BOT en UP. Le bot démarre lentement quand le réseau est mauvais ; s'il n'y a pas de Telegram, il retente toutes les 30 s.

**Répétition**
- Lancez une fois `python docs/demo/e2e_test.py` avec `BOT_SERVICE_KEY` définie. Les 25 contrôles doivent passer (isolation entre clients, 403, notification unique, MCP sans clé refusé). Ce script crée des demandes pour `client2` : pour une vidéo propre, faites-le avant et utilisez `client1` à l'écran.
- Dans un terminal : `. .\docs\demo\video\demo_commands.ps1` (depuis la racine du dépôt).
- Remettez `client1` dans un état connu : pas de compte Telegram lié (page Telegram → « Délier »), et notez le nombre de demandes déjà présentes.

**Fenêtres à ouvrir (disposition écran)**
1. Navigateur A : Angular, session `client1`.
2. Navigateur privé B : Angular, session `conseiller1` (deux sessions Keycloak en parallèle).
3. Téléphone ou Telegram Desktop avec le bot, enregistré à part ou en fenêtre incrustée.
4. Terminal 1 : commandes de démonstration (`demo_commands.ps1`).
5. Terminal 2 : `Logs-Notifications` (journal du consommateur), pour la scène 5.
6. Onglet Eureka et onglet Keycloak (admin) en réserve pour l'introduction.

**Masquer avant de filmer** : le fichier `application-secrets.properties`, les clés de Groq, Telegram et Discord, l'identifiant Telegram dans les captures, et les autres conteneurs Docker de votre machine.

## 3. Storyboard

Les textes de voix-off sont écrits pour être dits, avec des phrases courtes. Adaptez les mots à votre façon de parler.

| # | Durée | À l'écran (action exacte) | Voix-off | Point évalué |
|---|---|---|---|---|
| 0 | 1 min 30 | Schéma d'architecture (`docs/architecture.md` ou figure 1 du rapport), puis Eureka avec les six services UP. Montrer le realm `ebank` dans Keycloak : client `ebank-front`, rôles CLIENT et ADVISOR. | « Voici E-Bank. Les clients passent par Angular ou par Telegram, le conseiller par Angular. Tout passe par la passerelle. Keycloak authentifie, et chaque service vérifie lui-même le jeton : les droits sont appliqués côté serveur, pas seulement dans l'interface. Le bot Telegram parle au crédit par le protocole MCP. Quand le conseiller décide, le crédit publie un événement sur Kafka, et le service de notifications le consomme. » | Architecture, rôle de Keycloak, Gateway, MCP, Kafka |
| 1a | 1 min 30 | Navigateur A : http://localhost:4200, connexion Keycloak en `client1`. Menu « Demander un crédit » : montant 25000, durée 60, « Continuer », lire le récapitulatif, « Confirmer la demande ». La référence `CR-…` s'affiche. Ouvrir « Mes demandes » : statut « En attente ». | « Je me connecte en client1 par Keycloak. Je dépose une demande de 25 000 sur 60 mois. Je vérifie le récapitulatif avant de confirmer. La référence arrive tout de suite, et la demande est en attente. » | OIDC, dépôt Angular, référence, statut en attente |
| 1b | 2 min | Page « Telegram » : « Générer un code ». Dans Telegram : `/lier CODE`. Puis `/credit` : 15000, 36 mois. Le bot affiche un récapitulatif et demande « oui ». Répondre « oui ». Le bot renvoie la référence. Retour dans Angular → « Mes demandes » : deux demandes, canaux ANGULAR et TELEGRAM. | « Pour utiliser Telegram, j'associe mon compte depuis la session Angular avec un code à usage unique. Dans le chat, je lance /credit. Le bot me demande le montant et la durée, me fait un récapitulatif, et il ne crée rien tant que je n'ai pas répondu oui. Là, il appelle l'outil MCP et me donne la référence. Dans Angular, je retrouve mes deux demandes, avec leur canal. » | Liaison compte, dialogue guidé, confirmation explicite, outil MCP, même client sur deux canaux |
| 2 | 1 min 30 | Dans Telegram : `/credit`, répondre 20000, puis **s'arrêter** (ou envoyer `/annuler`) sans confirmer. Terminal : `Demo-AucuneDemande` puis `Demo-CompteDemandesEnBase`. Angular « Mes demandes » : toujours deux demandes. | « Je commence une nouvelle demande, je donne le montant, et je m'arrête avant de confirmer. Je regarde l'API et la base : il n'y a toujours que deux demandes. Rien n'est enregistré tant que le client ne confirme pas. » | Pas de création sans confirmation |
| 3a | 1 min 30 | Navigateur B : connexion `conseiller1`. « Tableau de bord » : en attente, acceptées, refusées, délai moyen. Appliquer le filtre « Du » à aujourd'hui, puis « Toute la période ». Page « Demandes » : les deux demandes, une par canal. | « Le conseiller se connecte avec un autre compte. Son tableau de bord affiche les demandes en attente, acceptées, refusées et le délai moyen entre le dépôt et la décision, avec un filtre par période. Les deux demandes de tout à l'heure y sont, dépôt Angular et dépôt Telegram. » | Tableau de bord, deux canaux, filtre par période |
| 3b | 1 min 30 | Ouvrir la demande Telegram : « Traiter ». Cliquer « Refuser » sans motif : le bouton est bloqué par une erreur. Saisir le motif, « Refuser ». Retour au tableau de bord : compteurs changés. Navigateur A : statut « Refusée » avec le motif. | « Je traite la demande Telegram. Un refus sans motif est bloqué : le motif est obligatoire. Avec un motif, la décision est enregistrée, le tableau de bord change, et le client voit le nouveau statut avec le motif. » | Décision avec motif, mise à jour du tableau de bord et du statut client |
| 4 | 2 min | Terminal 1 : `Demo-Securite CR-…` avec la référence de la demande de `client1`. Montrer les six appels : 401 sans jeton ; 200 pour le propriétaire ; 403 ou 404 pour `client2` ; 403 pour un client sur le tableau de bord ; 403 pour un client qui décide ; 200 pour le conseiller. | « Maintenant les droits côté serveur. Sans jeton : refus. Le propriétaire lit sa demande. Un autre client, client2, ne peut pas la lire. Un client ne peut ni voir le tableau de bord ni prendre de décision : 403. Seul le conseiller y accède. Ces refus viennent de Spring Security, pas de l'interface. » | RBAC, isolation entre clients, 403 |
| 5 | 2 min 30 | Terminal 2 : `Logs-Notifications`. Terminal 1 : `Stop-Notifications`. Navigateur B : décider une autre demande (en créer une rapidement par Angular si besoin). `Show-NotificationsClient` : rien. `Start-Notifications`, attendre ~40 s : `Show-NotificationsClient` : la notification est là. Puis `Replay-Evenement CR-… 2` : le journal affiche « déjà traité : ignoré (rejeu) ». `Show-NotificationsClient` : toujours une seule notification. Badge et page « Notifications » dans Angular. | « Je coupe le service de notifications. Le conseiller décide quand même : la décision est enregistrée, et l'événement attend dans Kafka. Je redémarre le consommateur : il rattrape son retard et la notification arrive. Maintenant je republie le même événement, avec le même identifiant, deux fois. Le journal dit qu'il est déjà traité, et il n'y a toujours qu'une notification. C'est l'idempotence. » | Résilience Kafka, rattrapage, idempotence (contrainte unique sur `eventId`) |
| 6 | 1 min 30 | Telegram : `/mes_demandes` (liste avec statuts et motifs), puis `/suivi CR-…`. Avec un second compte non lié, montrer le refus. Terminal : MCP sans clé refusé (extrait de `e2e_test.py`). | « Mon extension, c'est le suivi dans Telegram. /mes_demandes renvoie l'état de mes demandes, avec le motif des refus. /suivi suivi d'une référence donne le détail d'une demande. Le bot ne renvoie que les demandes du client lié : l'identité vient de la liaison, jamais d'un texte saisi. » | Extension : suivi Telegram, isolation |
| 7 | 0 min 30 | Retour sur le schéma. | « Voilà le parcours complet : deux canaux, un traitement par le conseiller, des droits vérifiés côté serveur, et des notifications fiables même après une panne. » | Conclusion |

## 4. Préparation et pièges

- **Référence à utiliser aux scènes 4 et 5** : copiez-la depuis Angular ou depuis le résultat de `Demo-AucuneDemande`. La scène 4 suppose que la demande appartient à `client1`.
- **Scène 5** : la décision doit être prise pendant que `notification-service` est arrêté. Le topic `credit.request.decided` conserve l'événement ; au redémarrage, le consommateur (groupe `notification-service`, offset `earliest`) le lit. Si le redémarrage manuel prend trop de temps, coupez la vidéo et reprenez-la après le « UP » dans Eureka.
- **Rejeu** : `Replay-Evenement` relit le topic, prend le dernier événement de la référence et le republie avec la même clé et le même `eventId`. Le consommateur répond par un message « déjà traité » dans son journal.
- **Telegram** : le bot ne répond que si le compte est lié (`/lier CODE`). Le chat libre (hors `/credit`, `/mes_demandes`, `/suivi`) exige que l'identifiant soit dans la liste blanche.
- **Réseau** : Telegram et Discord ont été instables pendant les essais. Faites un essai complet la veille.
- **Journal de secours** : si la manipulation échoue en direct, `docs/demo/*.log` contient les sorties réelles déjà enregistrées (dont le rejeu).

## 5. Ce qui a été vérifié, et ce qui ne l'a pas été

| Contrôle | Statut |
|---|---|
| Parcours complet, isolation, 403, notification unique, MCP sans clé refusé | Joué en réel : `docs/demo/e2e_test.py`, 25 contrôles sur 25 |
| Suivi Telegram, dépôts Telegram et Discord | Joués en réel (captures F1 à F5 du rapport) |
| Rejeu d'événement Kafka | Joué en réel auparavant (`docs/demo/part2f.log`) ; la fonction `Replay-Evenement` du `.ps1` reprend la même méthode mais **n'a pas été exécutée telle quelle** |
| `demo_commands.ps1` / `.sh` | Écrits d'après les routes, les colonnes de base et les formats du dépôt ; **non exécutés** (la pile était arrêtée au moment de l'écriture). Essayez-les à blanc |
| `demo_angular.spec.ts` | **Non exécuté.** Il suppose que `@playwright/test` est installé, que les libellés des boutons du front sont ceux des gabarits (`Continuer`, `Confirmer la demande`, `Traiter`, `Refuser`, `Filtrer`) et que la page « Mes demandes » affiche le statut « En attente » |
| Revue de code et revue de sécurité par outil dédié | Non faites ici : la sécurité a été vérifiée par les tests Maven (96) et par le script de bout en bout |
| Commandes Kafka (context7) | Non consulté : les commandes `kafka-console-*` ont été testées sur le conteneur (chemin `/opt/kafka/bin`, liste des topics) |

Faites une répétition complète avec `demo_commands.ps1` avant d'enregistrer : c'est le seul moyen de repérer un nom de colonne, un libellé ou un délai incorrect.
