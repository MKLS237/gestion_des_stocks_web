export type Row = Record<string, any>;
export const groups = [
  [
    'Stocks',
    'package',
    'Articles',
    'Catégories',
    'Disponibilités',
    'Mouvements',
    'Lots',
    'Inventaires',
    'Alertes',
  ],
  ['Ventes', 'shopping-cart', 'Transactions', 'Clients', 'Commandes clients', 'Caisse'],
  ['Achats', 'truck', 'Fournisseurs', 'Commandes fournisseurs', 'Réapprovisionnement'],
  ['Finances', 'wallet', 'Comptes', 'Journal financier', 'Échéances', 'Paiements mobiles'],
  ['Rapports', 'chart-column', 'Performances', 'Objectifs', 'Analyse ABC'],
  [
    'Administration',
    'settings',
    'Entreprise',
    'Dépôts',
    'Utilisateurs',
    'Profils',
    'Abonnement',
    'Packs',
    'Entreprises',
    'Journal d’audit',
  ],
];
export const routes: Record<string, string> = {
  Articles: 'article/liste',
  Catégories: 'categorie/liste',
  Disponibilités: 'stocks/',
  Mouvements: 'stocks/mouvements',
  Lots: 'stocks/lots',
  Inventaires: 'documents',
  Alertes: 'alertes',
  Transactions: 'documents',
  Clients: 'client/liste',
  'Commandes clients': 'commande/client/liste',
  Caisse: 'caisse/sessions',
  Fournisseurs: 'fournisseur/liste',
  'Commandes fournisseurs': 'commande/fournisseur/liste',
  Réapprovisionnement: 'rapports/reapprovisionnement',
  Comptes: 'tresorerie/comptes',
  'Journal financier': 'tresorerie/journal',
  Échéances: 'tresorerie/echeances',
  Performances: 'rapports/performances',
  Objectifs: 'rapports/objectifs',
  'Analyse ABC': 'rapports/abc',
  Entreprise: 'entreprise/liste',
  Dépôts: 'depots',
  Utilisateurs: 'utilisateurs',
  Profils: 'roles',
  Abonnement: 'abonnement',
  Packs: 'packs',
  Entreprises: 'supervision/entreprises',
  'Journal d’audit': 'audit',
};
export type Action = [string, string, string, string?];
export const bills = [10000, 5000, 2000, 1000, 500, 100, 50, 25, 10, 5, 2, 1];
const party = 'nom prenom numTel email?';
const move = 'idDepot idArticle quantite motif';
export const actions: Record<string, Action[]> = {
  Articles: [
    [
      'Nouvel article',
      'article/create',
      'codeArticle designation categorie prixAchat prixUnitaireHt tauxTva prixUnitaireTtc unite? pack? carton? idFournisseur?',
    ],
    ['Tarif', 'article/tarifs', 'idArticle minimum prix profil?'],
  ],
  Catégories: [['Nouvelle catégorie', 'categorie/create', 'code designation']],
  Disponibilités: [['Seuils', 'stocks/seuils', 'idDepot idArticle minimum maximum']],
  Mouvements: [
    ['Entrée', 'stocks/entrees', move + ' numero? peremption?'],
    ['Sortie', 'stocks/sorties', move + ' idLot?'],
    ['Transfert', 'stocks/transferts', move + ' idDestination'],
    [
      'Réception transfert',
      'stocks/transferts/:id/recevoir?destination=:destination',
      'id idDestination',
    ],
  ],
  Inventaires: [
    ['Inventaire', 'stocks/inventaires', 'idDepot'],
    ['Compter', 'stocks/inventaires/:id/compter', 'id idArticle quantite'],
    ['Valider', 'stocks/inventaires/:id/valider', 'id'],
  ],
  Alertes: [
    ['Analyser', 'alertes/analyser', ''],
    ['Préférences', 'alertes/preferences', 'motif role frequence canal destinataire'],
  ],
  Transactions: [
    [
      'Nouvelle vente',
      'vente/encaisser',
      'idDepot idClient? reference compte montant idAirtel? idMoov?',
      'sale',
    ],
    ['Règlement', 'documents/:id/paiements', 'id compte montant'],
  ],
  Clients: [['Nouveau client', 'client/create', party + ' plafondCredit?']],
  'Commandes clients': [['Commande client', 'commande/client/create', 'idClient code', 'client']],
  Caisse: [
    ['Ouverture', 'caisse/ouverture', 'idDepot montant'],
    ['Sortie de caisse', 'caisse/sortie', 'idDepot montant motif'],
    ['Clôture', 'caisse/cloture', 'idDepot', 'cash'],
  ],
  Fournisseurs: [
    [
      'Nouveau fournisseur',
      'fournisseur/create',
      'nom nif? adresse1 adresse2 ville pays prenom numTel email? delaiJours?',
    ],
  ],
  'Commandes fournisseurs': [
    ['Commande fournisseur', 'commande/fournisseur/create', 'idFournisseur code', 'fournisseur'],
    ['Réception', 'commande/fournisseur/:id/receptions', 'id idDepot', 'reception'],
  ],
  'Paiements mobiles': [
    ['Paiement mobile', 'paiements/mobile', 'compte destination montant reference'],
    ['Vérifier', 'paiements/mobile/:id', 'id'],
  ],
  Entreprise: [
    [
      'Modifier la fiche',
      'entreprise/create',
      'nom codeFiscal numTel email? adresse1 adresse2 ville pays',
    ],
  ],
  Dépôts: [['Nouveau dépôt', 'depots', 'nom adresse?']],
  Utilisateurs: [
    [
      'Nouvel utilisateur',
      'utilisateurs',
      'nom? prenom? numTel? identifiant motDePasse role permissions? objectif? commission?',
    ],
    ['Suspendre', 'utilisateurs/:id/suspendre', 'id'],
  ],
  Profils: [['Nouveau profil', 'roles', 'nomProfil modele permissions remise']],
  Packs: [
    [
      'Définir un pack',
      'packs',
      'nom prixMensuel prixAnnuel maxArticles maxUtilisateurs maxDepots',
    ],
  ],
  Abonnement: [['Nouvel abonnement', 'abonnements', 'idEntreprise plan periodicite reference']],
};
export const labels: Record<string, string> = {
  id: 'N°',
  idEntreprise: 'N° entreprise',
  idDepot: 'Dépôt',
  idArticle: 'Article',
  idDestination: 'Dépôt destinataire',
  idClient: 'Client',
  idFournisseur: 'Fournisseur',
  categorie: 'Catégorie',
  motDePasse: 'Mot de passe',
  montant: 'Montant (FCFA)',
  compte: 'Moyen de paiement',
  numTel: 'Téléphone',
  quantite: 'Quantité',
  idLigneCommande: 'N° ligne de commande',
  prixUnitaire: 'Prix unitaire',
  designation: 'Désignation',
  tauxTva: 'TVA (%)',
  reference: 'Référence',
  peremption: 'Péremption',
  numero: 'Numéro',
  prenom: 'Prénom',
  role: 'Rôle',
  modele: 'Rôle de départ',
  nomProfil: 'Nom du profil',
  permissions: 'Autorisations',
  periodicite: 'Périodicité',
  forfait: 'Pack choisi',
  plan: 'Formule',
  prixMensuel: 'Prix mensuel (FCFA)',
  prixAnnuel: 'Prix annuel (FCFA)',
  idLot: 'N° lot',
  prixUnitaireTtc: 'Prix TTC',
  nif: 'NIF',
  delaiJours: 'Délai de livraison (jours)',
  adresse1: 'Adresse physique',
  adresse2: 'Complément d’adresse',
  unite: 'Unité',
  pack: 'Pack',
  carton: 'Carton',
  prixUnitaireHt: 'Prix HT',
  creationDate: 'Création',
  idUtilisateur: 'N° utilisateur',
  remise: 'Remise maximale (%)',
  idAirtel: 'N° paiement Airtel',
  idMoov: 'N° paiement Moov',
  reserve: 'Réservé',
  paye: 'Payé',
};
export const numeric =
  /^id($|[A-Z])|^(categorie|delaiJours|commission|remise|nombre|prix.*|tauxTva|montant|quantite|minimum|maximum|objectif|pack|carton|max[A-Z].*|plafondCredit)$/;
export function payload(path: string, fields: Row, lines: Row[], kind?: string) {
  const p = { ...fields };
  if (path !== 'entreprise/create' && !path.endsWith('/create')) delete p.id;
  if (p.categorie) p.categorie = { id: p.categorie };
  if (p.adresse1) {
    p.adresse = {};
    for (const k of ['adresse1', 'adresse2', 'ville', 'pays']) {
      p.adresse[k] = p[k];
      delete p[k];
    }
  }
  if (kind === 'sale' || path.startsWith('documents/')) {
    p.paiements = { [p.compte]: p.montant };
    delete p.compte;
    delete p.montant;
  }
  if (kind === 'sale' || kind === 'reception') p.lignes = lines;
  if (kind === 'client' || kind === 'fournisseur') {
    const name = kind === 'client' ? 'Client' : 'Fournisseur';
    p[kind] = { id: p['id' + name] };
    delete p['id' + name];
    p['ligneCommande' + name] = lines.map((l) => ({
      article: { id: l.idArticle },
      quantite: l.quantite,
      prixUnitaire: l.prixUnitaire,
    }));
  }
  if (kind === 'cash') p.comptage = Object.fromEntries(lines.map((l) => [l.coupure, l.nombre]));
  return p;
}
