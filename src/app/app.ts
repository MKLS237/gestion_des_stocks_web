import { queue, estimate, unavailable } from './offline';
import { Invoice } from './invoice';
import { Report } from './report';
import { Component, ChangeDetectorRef, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Action, bills, actions, groups, labels, numeric, payload, Row, routes } from './catalog';
import { preview } from './demo';
import { Icon } from './icon';
@Component({
  selector: 'app-root',
  imports: [FormsModule, Icon, Invoice, Report],
  templateUrl: './app.html',
})
export class App {
  cd = inject(ChangeDetectorRef);
  get groups() {
    const roles: Record<string, string[]> = {
      CAISSIER: [
        'Articles',
        'Catégories',
        'Disponibilités',
        'Alertes',
        'Transactions',
        'Clients',
        'Caisse',
        'Paiements mobiles',
      ],
      STOCK: [
        'Articles',
        'Catégories',
        'Disponibilités',
        'Alertes',
        'Mouvements',
        'Lots',
        'Inventaires',
        'Fournisseurs',
        'Commandes fournisseurs',
        'Réapprovisionnement',
        'Analyse ABC',
        'Abonnement',
      ],
      COMPTABLE: [
        'Articles',
        'Catégories',
        'Disponibilités',
        'Alertes',
        'Transactions',
        'Clients',
        'Comptes',
        'Journal financier',
        'Échéances',
        'Performances',
        'Objectifs',
        'Abonnement',
      ],
    };
    const allowed =
      roles[this.role] ||
      (!['SUPER_ADMIN', 'GERANT', 'Démonstration'].includes(this.role)
        ? groups.filter((g) => g[0] !== 'Administration').flatMap((g) => g.slice(2))
        : undefined);
    if (this.role !== 'SUPER_ADMIN' && !allowed)
      return groups.map((g) => g.filter((v) => !['Packs', 'Entreprises'].includes(v)));
    return allowed
      ? groups
          .map((g) => g.filter((v, i) => i < 2 || allowed.includes(v)))
          .filter((g) => g.length > 2)
      : groups;
  }
  get finance() {
    return !['CAISSIER', 'STOCK'].includes(this.role);
  }
  get maintenance() {
    return (
      ['GERANT', 'SUPER_ADMIN'].includes(this.role) &&
      ['Articles', 'Catégories', 'Clients', 'Fournisseurs'].includes(this.page)
    );
  }
  get counted() {
    return this.lines.reduce((s, l) => s + l.coupure * l.nombre, 0);
  }
  home = 'Tableau de bord';
  page = this.home;
  expanded = '';
  mobile = false;
  search = '';
  offset = 0;
  size = 10;
  get pages() {
    return Math.max(1, Math.ceil(this.filtered.length / this.size));
  }
  get current() {
    return Math.floor(this.offset / this.size) + 1;
  }
  get reports() {
    return ['Performances', 'Analyse ABC', 'Objectifs', 'Réapprovisionnement'].includes(this.page);
  }
  owner = '';
  offline = false;
  pendingSales = 0;
  syncing = false;
  syncError = '';
  async synchronize(manual = false) {
    const owner = this.owner,
      token = this.token;
    if (!owner || !token || this.syncing || (!manual && this.syncError)) return;
    this.syncing = true;
    let ref = '';
    try {
      const sales = await queue(owner, 'list');
      if (token !== this.token) return;
      this.pendingSales = sales.length;
      this.syncError = '';
      for (const { body } of sales) {
        if (token !== this.token) return;
        ref = body.reference;
        const doc = await this.request('vente/synchroniser', body);
        if (!doc.id || doc.reference !== ref) throw Error('Reçu à vérifier');
        const left = await queue(owner, 'remove', body);
        if (token !== this.token) return;
        this.pendingSales = left.length;
        this.offline = false;
        this.notice = 'Vente synchronisée · ' + doc.numero;
      }
      if (sales.length && !this.edit && !this.detail && !this.busy) await this.navigate(this.page);
    } catch (e) {
      if (token !== this.token) return;
      if (unavailable(e)) this.offline = true;
      else
        this.syncError = ref
          ? 'Vente ' + ref + ' à vérifier · ' + (e as Error).message
          : 'Stockage hors ligne indisponible';
    } finally {
      this.syncing = false;
      this.cd.markForCheck();
    }
  }
  saleRequest = async (path: string, body: Row): Promise<Row> => {
    const token = this.token,
      owner = this.owner;
    try {
      const result = await this.request(path, body);
      this.offline = false;
      return result;
    } catch (e) {
      if (!unavailable(e) || !owner || token !== this.token) throw e;
      this.offline = true;
      this.cd.markForCheck();
      if (path === 'vente/estimation') return estimate(body, this.data['Articles'] || []);
      if (
        path !== 'vente/encaisser' ||
        body.nouveauClient ||
        body.idClient ||
        !body.paiements.ESPECES
      )
        throw Error('Connexion requise. Vérifiez l’historique avant de réessayer.');
      const left = await queue(owner, 'add', body);
      if (token !== this.token) throw Error('Session terminée');
      this.pendingSales = left.length;
      return { queued: true, reference: body.reference };
    }
  };
  paid(r: Row) {
    if (r.queued) {
      this.notice = 'Vente provisoire · ' + r.reference + ' · en attente de validation';
      this.close();
      this.cd.markForCheck();
      return;
    }
    this.notice =
      'Vente · opération réussie · ' +
      r.numero +
      ' · ' +
      r.statut +
      ' · ' +
      this.money(r.total) +
      ' FCFA · Monnaie ' +
      this.money(r.monnaie || 0) +
      ' FCFA';
    this.close();
    void this.navigate(this.page);
  }
  sections: { icon: string; title: string; fields: string[] }[] = [];
  get sheetIcon() {
    return groups.find((g) => g.includes(this.page))?.[1] || 'receipt';
  }
  get sheetDescription() {
    if (!this.edit) return 'Détails de la fiche';
    if (this.form.id && this.maintenance) return 'Mettre à jour les informations enregistrées';
    if (this.edit[1] === 'article/create') return 'Ajouter un nouvel article à votre catalogue';
    if (this.page === 'Fournisseurs') return 'Référencement et coordonnées du fournisseur';
    return this.page + ' · Les champs marqués d’un astérisque sont obligatoires';
  }
  hints: Record<string, string> = {
    codeArticle: 'Ex. ART-2026-004',
    designation: 'Ex. Raccord hydraulique acier',
    unite: 'Ex. Pièce, litre, kg',
    pack: 'Ex. 6',
    carton: 'Ex. 24',
    numTel: 'Ex. +241 …',
    email: 'nom@entreprise.com',
    nif: 'Numéro fiscal',
  };
  fieldLabel(k: string) {
    if (this.page === 'Fournisseurs' && k === 'nom') return 'Nom ou raison sociale';
    if (this.page === 'Fournisseurs' && k === 'prenom') return 'Interlocuteur commercial';
    return this.label(k);
  }
  groupFields(fields: string) {
    const remaining = new Set(fields.split(' ').filter(Boolean));
    const output: { icon: string; title: string; fields: string[] }[] = [];
    const add = (icon: string, title: string, names: string) => {
      const part = [...remaining].filter((k) => names.split(' ').includes(k.replace('?', '')));
      if (part.length) output.push({ icon, title, fields: part });
      part.forEach((k) => remaining.delete(k));
    };
    if (this.page === 'Fournisseurs') {
      add('settings', 'Identification de l’entreprise', 'nom nif');
      add('place', 'Coordonnées et localisation', 'adresse1 adresse2 ville pays');
      add('user', 'Contact principal', 'prenom numTel email');
      add('truck', 'Informations logistiques', 'delaiJours');
    }
    if (['Clients', 'Utilisateurs'].includes(this.page))
      add('user', 'Informations personnelles', 'nom prenom numTel email');
    if (this.page === 'Packs') {
      add(
        'wallet',
        'Tarification · même nom pour mettre à jour un pack',
        'nom prixMensuel prixAnnuel',
      );
      add('settings', 'Limites incluses', 'maxArticles maxUtilisateurs maxDepots');
    }
    if (this.page === 'Abonnement')
      add('wallet', 'Activation ou renouvellement', 'idEntreprise plan periodicite');
    add('user', 'Profil et modèle', 'nomProfil modele');
    add('lock', 'Accès et permissions', 'identifiant motDePasse role permissions remise');
    add('chart-column', 'Conditions commerciales', 'objectif commission plafondCredit');
    add(
      'place',
      'Entreprise et localisation',
      'nom codeFiscal email numTel adresse adresse1 adresse2 ville pays idEntreprise',
    );
    if (this.page === 'Articles')
      add('package', 'Fiche article', 'codeArticle designation categorie');
    add('wallet', 'Tarifs et taxes', 'prixAchat prixUnitaireHt tauxTva prixUnitaireTtc');
    add('package', 'Conditionnement et logistique', 'unite pack carton idFournisseur');
    add(
      'receipt',
      'Références',
      'id code idClient idFournisseur idDepot idDestination idArticle idLot',
    );
    add('wallet', 'Règlement', 'compte montant destination reference');
    if (remaining.size)
      output.push({ icon: 'settings', title: 'Paramètres de l’opération', fields: [...remaining] });
    return output;
  }
  demo = false;
  token = '';
  role = '';
  user = '';
  visible = false;
  register = false;
  packs: Row[] = [];
  toggleRegister() {
    this.register = !this.register;
    this.packs = [];
    if (this.register)
      void this.run(async () => {
        this.packs = await this.request('packs');
        this.auth.periodicite = 'MENSUEL';
        this.auth.plan = this.packs[0]?.nom;
      });
  }
  rights: Record<string, string> = {
    LECTURE: 'Consultation',
    POS: 'Ventes et caisse',
    STOCK: 'Gestion du stock',
    FINANCE: 'Finances',
  };
  rightKeys = Object.keys(this.rights);
  templates: Record<string, string> = {
    CAISSIER: 'POS,LECTURE',
    STOCK: 'STOCK,LECTURE',
    COMPTABLE: 'FINANCE,LECTURE',
    GERANT: 'POS,LECTURE,STOCK,FINANCE',
  };
  permitted(role: string): string[] {
    const value =
      this.data['Profils']?.find((p) => p.nom === role)?.permissions ??
      (Object.hasOwn(this.templates, role) ? this.templates[role] : '');
    return value ? value.split(',') : [];
  }
  selectRole(k: string, value: string) {
    if (!['modele', 'role'].includes(k)) return;
    this.form.permissions = this.permitted(value).join(',');
  }
  toggleRight(key: string) {
    const selected = new Set<string>((this.form.permissions || '').split(',').filter(Boolean));
    if (selected.has(key)) selected.delete(key);
    else selected.add(key);
    this.form.permissions = [...selected].join(',');
  }
  auth: Row = {};
  error = '';
  notice = '';
  busy = false;
  loading = false;
  data: Record<string, Row[]> = {};
  depot = 0;
  period = 7;
  edit?: Action;
  form: Row = {};
  lines: Row[] = [];
  detail?: Row;
  lineKeys: string[] = [];
  private epoch = 0;
  private lastAction = 0;
  constructor() {
    window.addEventListener('offline', () => {
      this.offline = true;
      this.cd.markForCheck();
    });
    window.addEventListener('online', () => {
      this.offline = false;
      void this.synchronize();
      this.cd.markForCheck();
    });
    setInterval(() => {
      if (this.pendingSales && navigator.onLine) void this.synchronize();
    }, 30000);
    const mark = () => {
      this.lastAction = Date.now();
    };
    document.addEventListener('pointerdown', mark);
    document.addEventListener('keydown', mark);
    setInterval(() => {
      if (
        this.token &&
        !document.hidden &&
        Date.now() - this.lastAction < 60000 &&
        !this.busy &&
        !this.loading &&
        !this.edit &&
        !this.detail &&
        this.page === this.home
      ) {
        void this.navigate(this.home);
      }
    }, 60000);
  }
  private timeout?: ReturnType<typeof setTimeout>;
  get logged() {
    return this.demo || !!this.token;
  }
  get operations() {
    const actionsForPage =
      this.page === 'Caisse'
        ? [actions.Transactions[0], ...actions.Caisse]
        : actions[this.page] || [];
    return actionsForPage.filter((a) => {
      if (['packs', 'abonnements'].includes(a[1])) return this.role === 'SUPER_ADMIN';
      if (this.role === 'CAISSIER')
        return (
          ['vente/encaisser', 'paiements/mobile', 'paiements/mobile/:id'].includes(a[1]) ||
          a[1].startsWith('caisse/')
        );
      if (this.role === 'COMPTABLE') return a[1] === 'documents/:id/paiements';
      if (this.role === 'STOCK') return !['Valider', 'Tarif', 'Préférences'].includes(a[0]);
      return a[1] !== 'abonnements' || this.role === 'SUPER_ADMIN';
    });
  }
  get rows() {
    return this.data[this.page] || [];
  }
  get filtered() {
    const q = this.search.toLowerCase().trim();
    return this.rows.filter(
      (r) => !q || Object.entries(r).some(([k, v]) => this.show(k, v).toLowerCase().includes(q)),
    );
  }
  get summary() {
    return this.data['Synthèse']?.[0] || {};
  }
  get low() {
    return (
      this.data['Disponibilités']?.filter((r) =>
        ['RUPTURE', 'CRITIQUE', 'ATTENTION'].includes(r.niveau),
      ) || []
    );
  }
  get chart() {
    const docs = this.data['Transactions'] || [];
    const days = Array.from({ length: this.period }, (_, i) => {
      const date = new Date();
      date.setDate(date.getDate() - this.period + 1 + i);
      const amount = docs
        .filter(
          (r) =>
            r.statut !== 'ANNULEE' &&
            ['VENTE', 'FACTURE'].includes(r.nature) &&
            new Date(r.creationDate).toDateString() === date.toDateString(),
        )
        .reduce((s, r) => s + Number(r.total || 0), 0);
      return {
        label: date.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' }),
        amount,
      };
    });
    const max = Math.max(1, ...days.map((d) => d.amount));
    return days.map((d) => ({ ...d, height: (d.amount / max) * 100 }));
  }
  get metrics() {
    const s = this.summary;
    return [
      ['Ventes du jour', s.caJour, 'cart'],
      ['Chiffre d’affaires · mois', s.caMois, 'wallet'],
      ['Marge brute · mois', s.margeBrute, 'chart-column'],
      ['Alertes ouvertes', s.alertes, 'bell'],
    ];
  }
  money(n: any) {
    return n == null ? '—' : Number(n).toLocaleString('fr-FR');
  }
  keys(r: Row) {
    return Object.keys(r).filter(
      (k) =>
        !/password|pin$|motdepasse|token|empreinte|secret|^cle$|salt|hash/i.test(k) && r[k] != null,
    );
  }
  columns() {
    const order: Record<string, string> = {
      Abonnement:
        'idEntreprise plan forfait periodicite expiration maxArticles maxUtilisateurs maxDepots',
      Entreprises: 'idEntreprise nom statut plan expiration utilisateurs articles depots ventes',
      Transactions: 'numero nature statut idDepot total paye creationDate',
      Articles: 'codeArticle designation unite prixAchat prixUnitaireHt prixUnitaireTtc',
      Clients: 'id nom prenom numTel email',
      Fournisseurs: 'id nom prenom numTel email',
      Disponibilités: 'idArticle physique disponible reserve transit niveau suggestion',
      Mouvements: 'dateMvt idDepot article quantite motif',
      Inventaires: 'id numero statut idDepot creationDate',
    };
    const keys = new Set(this.rows.flatMap((r) => this.keys(r)));
    return order[this.page]
      ? order[this.page].split(' ').filter((k) => keys.has(k))
      : [...keys].slice(0, 8);
  }
  label(k: string) {
    const t = labels[k] || k.replace(/[A-Z]/g, (x) => ' ' + x.toLowerCase());
    return t.charAt(0).toUpperCase() + t.slice(1);
  }
  show(k: string, v: any): string {
    if (v == null) return '—';
    if (k === 'idArticle' || k === 'idDepot') {
      const r = this.data[k === 'idArticle' ? 'Articles' : 'Dépôts']?.find((x) => x.id === v);
      return r?.designation || r?.nom || '#' + v;
    }
    if (k === 'article' && v.designation) return v.designation;
    if (Array.isArray(v)) return v.map((x) => this.show('', x)).join(' • ');
    if (typeof v === 'object')
      return this.keys(v)
        .map((p) => this.label(p) + ' · ' + this.show(p, v[p]))
        .join(' / ');
    if (typeof v === 'string' && /^\d{4}-\d\d-\d\dT/.test(v))
      return new Date(v).toLocaleString('fr-FR');
    return String(v);
  }
  clear() {
    this.owner = this.syncError = '';
    this.pendingSales = 0;
    this.offline = false;
    clearTimeout(this.timeout);
    this.epoch++;
    this.token =
      this.user =
      this.role =
      this.error =
      this.notice =
      this.search =
      this.expanded =
        '';
    this.data = {};
    this.depot = 0;
    this.demo = this.mobile = this.loading = this.register = false;
    this.visible = false;
    this.auth = {};
    this.page = this.home;
    this.close();
  }
  logout() {
    if (this.token) void this.request('auth/deconnexion', {}).catch(() => {});
    this.clear();
  }
  renew() {
    clearTimeout(this.timeout);
    this.timeout = setTimeout(() => {
      this.clear();
      this.error = 'Session expirée. Reconnectez-vous.';
      this.cd.markForCheck();
    }, 1195000);
  }
  async request(path: string, body?: Row, method?: string) {
    const token = this.token;
    const res = await fetch('/gestiondestock/v1/' + path, {
      method: method || (body ? 'POST' : 'GET'),
      credentials: 'omit',
      redirect: 'error',
      cache: 'no-store',
      signal: AbortSignal.timeout(30000),
      headers: {
        ...(token ? { Authorization: 'Bearer ' + token } : {}),
        ...(body ? { 'Content-Type': 'application/json' } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    if (res.ok && /^documents\/\d+\/pdf[?]format=A4$/.test(path)) {
      const blob = await res.blob();
      if (token !== this.token || !blob.type.includes('pdf')) throw Error('Document indisponible');
      this.renew();
      return blob;
    }
    const raw = await res.text();
    if (token !== this.token) throw Error('Session terminée');
    if (res.status === 401 && token) {
      this.clear();
      throw Error('Session expirée. Reconnectez-vous.');
    }
    if (
      [502, 503, 504].includes(res.status) ||
      (res.status === 500 && !raw.trim() && !res.headers.has('x-content-type-options'))
    )
      throw Object.assign(Error('Serveur indisponible'), { name: 'Gateway' });
    if (!res.ok) {
      let message = '';
      try {
        message = JSON.parse(raw).message;
      } catch {}
      throw Error(
        res.status === 403
          ? 'Accès refusé pour ce profil.'
          : res.status === 401
            ? 'Connexion refusée. Vérifiez le mot de passe ou utilisez votre ID utilisateur.'
            : res.status >= 500
              ? 'Service indisponible. Vérifiez le serveur Spring.'
              : String(message || 'Requête refusée (' + res.status + ')').slice(0, 200),
      );
    }
    if (token) this.renew();
    if (!raw) return {};
    try {
      return JSON.parse(raw);
    } catch {
      throw Error('Réponse inattendue. Vérifiez le proxy API.');
    }
  }
  async run(task: () => Promise<void>) {
    if (this.busy) return;
    this.busy = true;
    this.error = this.notice = '';
    try {
      await task();
    } catch (e) {
      this.error =
        e instanceof TypeError || e instanceof DOMException
          ? 'Serveur inaccessible. Vérifiez l’historique avant de réessayer.'
          : (e as Error).message;
    } finally {
      this.busy = false;
      this.cd.markForCheck();
    }
  }
  login() {
    this.visible = false;
    void this.run(async () => {
      const r = await this.request(this.register ? 'auth/inscription' : 'auth/connexion', {
        ...this.auth,
        identifiant: this.auth.identifiant.trim(),
      });
      if (this.register) {
        this.register = false;
        this.notice = 'Compte créé · Votre ID utilisateur est ' + r.idUtilisateur;
        this.auth = { identifiant: String(r.idUtilisateur) };
        return;
      }
      if (!r.token) throw Error('Session invalide');
      this.token = r.token;
      this.user = this.auth.identifiant;
      this.role = r.role;
      if (r.idEntreprise && r.idUtilisateur) {
        this.owner = r.idEntreprise + '/' + r.idUtilisateur;
        void this.synchronize();
      }
      this.auth = {};
      this.renew();
      await this.navigate(this.home);
    });
  }
  explore() {
    this.clear();
    this.demo = true;
    this.user = 'Camille';
    this.role = 'Démonstration';
    this.data = preview();
    this.depot = 1;
  }
  async load(name: string, version: number) {
    let path = name === 'Synthèse' ? 'rapports/synthese' : routes[name];
    if (name === 'Abonnement' && this.role === 'SUPER_ADMIN') path = 'abonnements';
    if (!path) return;
    if (name === 'Disponibilités') {
      if (!this.depot) return;
      path += this.depot;
    }
    let result;
    try {
      result = await this.request(path);
      this.offline = false;
    } catch (e) {
      if (!unavailable(e) || version !== this.epoch) throw e;
      this.offline = true;
      if (this.data[name] || name === 'Clients') return;
      throw Error('Ces données ne sont pas disponibles hors ligne.');
    }
    if (version !== this.epoch) return;
    let list: Row[] = Array.isArray(result) ? result : [result];
    if (name === 'Inventaires') list = list.filter((x) => x.nature === 'INVENTAIRE');
    if (name === 'Réapprovisionnement')
      list = list.map((x) => ({ idDepot: x.idDepot, ...x.stock }));
    if (name === 'Analyse ABC')
      list = Object.entries(result).map(([id, classe]) => ({ idArticle: +id, classe }));
    if (name === 'Performances')
      list = Object.entries(result).flatMap(([axe, values]) =>
        Object.entries(values as Row).map(([groupe, montant]) => ({ axe, groupe, montant })),
      );
    if (['Transactions', 'Inventaires'].includes(name)) list.sort((a, b) => b.id - a.id);
    if (['Articles', 'Clients', 'Fournisseurs'].includes(name))
      list.sort((a, b) =>
        String(a.designation || a.nom || '').localeCompare(b.designation || b.nom || '', 'fr', {
          sensitivity: 'base',
          numeric: true,
        }),
      );
    this.data[name] = list;
  }
  async navigate(name: string) {
    if (this.role === 'CAISSIER' && groups.find((g) => g[0] === 'Administration')?.includes(name))
      return;
    if (name !== this.page) this.notice = '';
    this.page = name;
    this.search = this.error = '';
    this.mobile = false;
    this.offset = 0;
    this.close();
    if (this.demo) return;
    const version = ++this.epoch;
    this.loading = true;
    if (name === 'Disponibilités') delete this.data['Disponibilités'];
    try {
      if (!this.data['Dépôts'] || name === 'Dépôts' || name === this.home) {
        await this.load('Dépôts', version);
        if (version !== this.epoch) return;
        this.depot = this.depot || this.data['Dépôts'][0]?.id || 0;
      }
      const names =
        name === this.home
          ? [...(this.finance ? ['Synthèse'] : []), 'Transactions', 'Articles', 'Disponibilités']
          : [name];
      const results = await Promise.allSettled(names.map((n) => this.load(n, version)));
      const failed = results.find((r) => r.status === 'rejected');
      if (failed) throw failed.reason;
    } catch (e) {
      if (version === this.epoch || !this.logged) this.error = (e as Error).message;
    } finally {
      if (version === this.epoch) {
        this.loading = false;
        this.cd.markForCheck();
      }
    }
  }
  close() {
    this.edit = this.detail = undefined;
    this.form = {};
    this.lines = [];
  }
  async open(a: Action, row?: Row) {
    this.error = this.notice = '';
    this.edit = a;
    this.sections = this.groupFields(a[2]);
    this.form = {};
    this.lines = [];
    if (a[2].includes('idDepot')) this.form.idDepot = this.depot || undefined;
    if (a[2].includes('reference')) this.form.reference = crypto.randomUUID();
    if (a[3] === 'sale') {
      await this.run(async () => {
        await Promise.all(['Dépôts', 'Clients', 'Articles'].map((n) => this.load(n, this.epoch)));
      });
      return;
    }
    this.lineKeys =
      a[3] === 'reception'
        ? ['idLigneCommande', 'quantite', 'numero?']
        : ['idArticle', 'quantite', 'prixUnitaire'];
    if (a[3] === 'cash') {
      this.lines = bills.map((coupure) => ({ coupure, nombre: 0 }));
      this.lineKeys = ['nombre'];
    } else if (a[3]) this.add();
    if (this.page === 'Entreprise') row = this.rows[0];
    if (row) {
      this.form = { ...row, ...row.adresse, categorie: row.categorie?.id };
      delete this.form.adresse;
      this.detail = undefined;
    }
    if (a[1] === 'roles') this.form.remise = 0;
    if (a[1] === 'utilisateurs') await this.run(() => this.load('Profils', this.epoch));
    if (a[1] === 'abonnements') {
      this.form.periodicite = 'MENSUEL';
      await this.run(() => this.load('Entreprises', this.epoch));
      await this.run(() => this.load('Packs', this.epoch));
    }
    const fields = a[2] + ' ' + (a[3] ? this.lineKeys.join(' ') : '');
    await this.run(async () => {
      await Promise.all(
        Object.entries(this.links)
          .filter(([k]) => fields.includes(k))
          .map(([, name]) => this.load(name, this.epoch)),
      );
    });
  }
  links: Record<string, string> = {
    idDepot: 'Dépôts',
    idDestination: 'Dépôts',
    idArticle: 'Articles',
    categorie: 'Catégories',
    idClient: 'Clients',
    idFournisseur: 'Fournisseurs',
  };
  add() {
    this.lines.push({ quantite: 1 });
  }
  options(k: string) {
    if (k === 'idEntreprise' && this.page === 'Abonnement')
      return (this.data['Entreprises'] || []).map((e) => ({
        value: e.idEntreprise,
        text: e.nom + ' · N° ' + e.idEntreprise,
      }));
    if (k === 'role' || k === 'modele')
      return [
        ...Object.keys(this.templates),
        ...(this.data['Profils'] || []).map((p) => p.nom),
      ].map((value) => ({ value, text: value }));
    if (k === 'periodicite')
      return [
        { value: 'MENSUEL', text: 'Mensuel' },
        { value: 'ANNUEL', text: 'Annuel' },
      ];
    if (k === 'plan') return (this.data['Packs'] || []).map((p) => ({ value: p.nom, text: p.nom }));
    if (this.links[k])
      return (this.data[this.links[k]] || []).map((r) => ({
        value: r.id,
        text: r.designation || [r.nom, r.prenom].join(' '),
      }));
    const values =
      k === 'format'
        ? ['UNITE', 'PACK', 'CARTON']
        : k === 'compte'
          ? this.page === 'Paiements mobiles'
            ? ['AIRTEL', 'MOOV']
            : ['ESPECES', 'CARTE', 'AIRTEL', 'MOOV', 'CHEQUE', 'VIREMENT', 'BANQUE', 'CREDIT']
          : null;
    return values?.map((value) => ({ value, text: value }));
  }
  type(k: string) {
    return numeric.test(k)
      ? 'number'
      : k === 'motDePasse'
        ? 'password'
        : k === 'email'
          ? 'email'
          : ['expiration', 'peremption'].includes(k)
            ? 'date'
            : 'text';
  }
  submit() {
    void this.run(async () => {
      const [title, path, , kind] = this.edit!;
      const fields = Object.fromEntries(
        Object.entries(this.form).filter(([, v]) => v != null && v !== ''),
      );
      if (path === 'roles') {
        fields.role = fields.nomProfil.trim();
        delete fields.nomProfil;
        delete fields.modele;
      }
      if (path === 'utilisateurs' && fields.role === 'GERANT') delete fields.permissions;
      else if (['roles', 'utilisateurs'].includes(path) && !fields.permissions)
        throw Error('Choisissez au moins une autorisation.');
      if (path === 'entreprise/create' && !fields.id) throw Error('Fiche entreprise indisponible.');
      if (!confirm('Confirmer « ' + title + ' » ?')) return;
      const endpoint = path
        .replace(':id', String(Number(fields.id)))
        .replace(':destination', String(Number(fields.idDestination)));
      const r = await this.request(
        endpoint,
        title === 'Vérifier' ? undefined : payload(path, fields, this.lines, kind),
      );
      this.notice =
        title +
        ' · opération réussie' +
        (r?.id ? ' · N° ' + r.id : '') +
        (r?.statut ? ' · ' + r.statut : '') +
        (r?.monnaie != null ? ' · Monnaie ' + this.money(r.monnaie) + ' FCFA' : '');
      this.close();
      await this.navigate(this.page);
    });
  }
  modify() {
    void this.open(actions[this.page][0], this.detail);
  }
  remove() {
    const id = Number(this.detail?.id);
    if (!this.maintenance || !id || !confirm('Supprimer définitivement la fiche n° ' + id + ' ?'))
      return;
    void this.run(async () => {
      await this.request(routes[this.page].replace('/liste', '/delete/' + id), undefined, 'DELETE');
      await this.navigate(this.page);
    });
  }
  acknowledge() {
    const id = Number(this.detail?.id);
    void this.run(async () => {
      await this.request('alertes/' + id + '?statut=TRAITEE', undefined, 'PATCH');
      await this.navigate(this.page);
    });
  }
  download(id: number) {
    if (this.demo || !Number.isSafeInteger(id)) return;
    void this.run(async () => {
      const file = await this.request('documents/' + id + '/pdf?format=A4');
      const a = document.createElement('a');
      a.href = URL.createObjectURL(file);
      a.download = 'facture-' + id + '.pdf';
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 30000);
    });
  }
  inspect(row: Row) {
    this.detail = row;
    if (!this.demo && ['Transactions', 'Inventaires', this.home].includes(this.page))
      void this.run(async () => {
        const lignes = await this.request('documents/' + Number(row.id) + '/lignes');
        if (this.detail === row) this.detail = { ...row, lignes };
      });
  }
}
