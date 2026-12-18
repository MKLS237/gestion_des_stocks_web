# Stocka • Gestion des stocks et des ventes

Application Angular 22 en français pour une API Spring Boot sous /gestiondestock/v1. Les montants sont affichés en FCFA.

## Démarrage

Utiliser Node.js 22.22.3 avec npm 10 ou une version compatible Angular 22. Lancer le serveur Spring sur 127.0.0.1:8082 puis exécuter dans ce dépôt

```sh
npm ci
npm start
```

Ouvrir http://localhost:4200. Le proxy de développement est défini dans proxy.json. Le mode « Explorer la démo » affiche des exemples en mémoire en lecture seule et fonctionne sans serveur Spring. Certaines listes de démonstration sont vides.

Pour un premier essai connecté, sélectionner « Inscrire une entreprise », retenir l’ID utilisateur affiché et se connecter avec cet ID ou une adresse e-mail unique et le mot de passe. Prévoir un mot de passe de 10 caractères minimum. Créer un dépôt dans Administration, puis une catégorie et un article dans Stocks. Enregistrer une entrée de marchandises. Ouvrir une caisse avant de créer une vente dans Transactions.

## Utilisation

- Le tableau de bord utilise les rapports de l'entreprise et les documents visibles par le compte. Le dépôt sélectionné filtre le stock à surveiller. Les ventes du graphique regroupent les ventes et factures hors annulations, par date locale. Actualisation manuelle ou toutes les minutes sur le tableau de bord actif après une interaction.
- Stocks regroupe le catalogue, les tarifs, la disponibilité, les mouvements, les lots, les seuils, les alertes et les étapes d'inventaire.
- Ventes permet de gérer les clients, les commandes, les sessions de caisse, les encaissements et les règlements. Le panier affiche une estimation TTC. Spring calcule le montant final. Un seul moyen de paiement par formulaire.
- Achats regroupe les fournisseurs, les commandes, les réceptions et les suggestions de réapprovisionnement. Utiliser le numéro de ligne visible dans les détails de la commande pour une réception.
- Finances affiche les comptes, le journal et les échéances. Le fonctionnement des paiements mobiles dépend de la passerelle configurée côté serveur.
- Rapports affiche les performances, les objectifs et les classes ABC. Administration regroupe entreprise, dépôts, utilisateurs, profils, abonnement et audit. Le renouvellement est réservé au super-administrateur.
- La recherche et la pagination se font dans le navigateur. Prévoir une pagination serveur pour les grandes bases. Les opérations nécessitent une connexion. La gestion hors ligne et les périphériques de caisse ne sont pas inclus.

## Tests

Lancer npm start et une instance Spring de test sur 127.0.0.1:18083 avec une base H2 jetable et les intégrations externes désactivées. Le test utilise Chrome installé localement. Il redirige les requêtes API vers cette instance et crée une entreprise, un gérant, un caissier, des données de stock et une vente. Ne jamais utiliser une base réelle sur ce port.

```powershell
$env:STOCK_TEST_H2 = '1'
npm test
npm audit
npm run build
```

## Déploiement

Servir le contenu de dist/stock/browser sur une origine HTTPS dédiée. Le fichier stocka.nginx.conf est un exemple à inclure dans un serveur Nginx configuré avec vos certificats. Adapter le chemin et le proxy, valider avec nginx -t et tester sur une plateforme de préproduction. Garder Spring derrière le proxy. Éviter toute journalisation des en-têtes Authorization et des corps sensibles.

Le jeton Bearer reste en mémoire et disparaît au rechargement. Les requêtes utilisent la même origine et refusent les redirections. Aucune clé de déploiement ne doit être fournie au navigateur. La navigation est ajustée aux profils standards. Pour les profils personnalisés, l'API renvoie le nom de rôle sans les permissions détaillées. Des actions visibles peuvent être refusées. Spring doit toujours vérifier la session, les droits, les montants et l'appartenance des données à l'entreprise.

Avant exploitation, tester les profils personnalisés, le cloisonnement interentreprises, les paiements réels et les procédures de reprise. Vérifier aussi le filtrage des données retournées par chaque endpoint. Les tests fonctionnels et l'audit des dépendances ne constituent pas un audit de sécurité complet.
