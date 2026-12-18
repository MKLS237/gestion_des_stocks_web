import { Component, ChangeDetectorRef, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Action, bills, actions, groups, labels, numeric, payload, Row, routes } from './catalog';
import { preview } from './demo';
import { Icon } from './icon';
@Component({ selector: 'app-root', imports: [FormsModule, Icon], templateUrl: './app.html' })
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
        'Abonnement',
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
    const allowed = roles[this.role];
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
  get estimate() {
    return this.lines.reduce((sum, l) => {
      const item = this.data['Articles']?.find((r) => r.id === l.idArticle);
      const factor = l.format === 'PACK' ? item?.pack : l.format === 'CARTON' ? item?.carton : 1;
      return (
        sum + Number(item?.prixUnitaireTtc || 0) * Number(factor || 1) * Number(l.quantite || 0)
      );
    }, 0);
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
  demo = false;
  token = '';
  role = '';
  user = '';
  register = false;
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
    return (actions[this.page] || []).filter((a) => {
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
    const raw = await res.text();
    if (token !== this.token) throw Error('Session terminée');
    if (res.status === 401 && token) {
      this.clear();
      throw Error('Session expirée. Reconnectez-vous.');
    }
    if (!res.ok) {
      let message = '';
      try {
        message = JSON.parse(raw).message;
      } catch {}
      throw Error(
        res.status === 403
          ? 'Accès refusé pour ce profil.'
          : res.status === 401
            ? 'Connexion refusée.'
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
    void this.run(async () => {
      const r = await this.request(
        this.register ? 'auth/inscription' : 'auth/connexion',
        this.auth,
      );
      if (this.register) {
        this.register = false;
        this.notice = 'Entreprise créée · N° ' + r.idEntreprise;
        this.auth = { idEntreprise: r.idEntreprise, identifiant: this.auth.identifiant };
        return;
      }
      if (!r.token) throw Error('Session invalide');
      this.token = r.token;
      this.user = this.auth.identifiant;
      this.role = r.role;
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
    if (!path) return;
    if (name === 'Disponibilités') {
      if (!this.depot) return;
      path += this.depot;
    }
    const result = await this.request(path);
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
    this.data[name] = list;
  }
  async navigate(name: string) {
    if (name !== this.page) this.notice = '';
    this.page = name;
    this.search = this.error = '';
    this.mobile = false;
    this.offset = 0;
    this.close();
    if (this.demo) return;
    const version = ++this.epoch;
    this.loading = true;
    if (name === this.home || name === 'Disponibilités') delete this.data['Disponibilités'];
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
    this.form = {};
    this.lines = [];
    if (a[2].includes('idDepot')) this.form.idDepot = this.depot || undefined;
    if (a[2].includes('reference')) this.form.reference = crypto.randomUUID();
    this.lineKeys =
      a[3] === 'sale'
        ? ['idArticle', 'quantite', 'format']
        : a[3] === 'reception'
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
    this.lines.push(this.edit?.[3] === 'sale' ? { format: 'UNITE', quantite: 1 } : { quantite: 1 });
  }
  options(k: string) {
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
  inspect(row: Row) {
    this.detail = row;
    if (!this.demo && ['Transactions', 'Inventaires', this.home].includes(this.page))
      void this.run(async () => {
        const lignes = await this.request('documents/' + Number(row.id) + '/lignes');
        if (this.detail === row) this.detail = { ...row, lignes };
      });
  }
}
