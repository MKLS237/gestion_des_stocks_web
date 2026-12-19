import { ElementRef, viewChildren } from '@angular/core';
import { Component, Input, Output, EventEmitter, inject, ChangeDetectorRef } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Icon } from './icon';
import { Row } from './catalog';
@Component({
  selector: 'stock-invoice',
  imports: [FormsModule, Icon],
  templateUrl: './invoice.html',
  styleUrl: './invoice.css',
})
export class Invoice {
  @Input({ required: true }) data!: Record<string, Row[]>;
  @Input({ required: true }) request!: (path: string, body: Row) => Promise<Row>;
  @Input() depot = 0;
  @Input() cashier = '';
  @Output() paid = new EventEmitter<Row>();
  @Output() dismiss = new EventEmitter<void>();
  cd = inject(ChangeDetectorRef);
  readonly reference = crypto.randomUUID();
  readonly date = new Date().toLocaleString('fr-FR', { dateStyle: 'medium', timeStyle: 'short' });
  lines: Row[] = [this.empty()];
  mode = 'passage';
  client?: number;
  customer: Row = {};
  payment = 'ESPECES';
  mobile?: number;
  received: number | null = null;
  quote?: Row;
  busy = false;
  pending = false;
  error = '';
  filter = '';
  private version = 0;
  private timer?: ReturnType<typeof setTimeout>;
  empty(): Row {
    return { quantite: 1, format: 'UNITE', idArticle: undefined };
  }
  get clients() {
    return this.data['Clients'] || [];
  }
  get items() {
    return this.data['Articles'] || [];
  }
  get amount() {
    return this.received ?? this.quote?.total ?? 0;
  }
  get balance() {
    return this.amount - (this.quote?.total || 0);
  }
  get existing() {
    const phone = String(this.customer.numTel || '').replace(/[ ().-]/g, '');
    return phone
      ? this.clients.find((c) => String(c.numTel || '').replace(/[ ().-]/g, '') === phone)
      : undefined;
  }
  money(n: number) {
    return n == null ? '—' : Number(n).toLocaleString('fr-FR');
  }
  matches(line: Row) {
    const q = this.filter.trim().toLocaleLowerCase('fr');
    return this.items.filter(
      (a) =>
        a.id === line.idArticle ||
        !q ||
        [a.designation, a.codeArticle, a.codeBarres].join(' ').toLocaleLowerCase('fr').includes(q),
    );
  }
  article(line: Row) {
    return this.items.find((a) => a.id === line.idArticle);
  }
  scan() {
    const query = this.filter.trim().toLocaleLowerCase('fr');
    if (!query) return;
    const match = this.items.find((a) =>
      [a.codeBarres, a.codeArticle, a.designation].some(
        (k) => String(k || '').toLocaleLowerCase('fr') === query,
      ),
    );
    if (!match) {
      this.error = 'Aucune correspondance exacte. Choisissez un article dans la liste filtrée.';
      return;
    }
    const existing = this.lines.find((l) => l.idArticle === match.id && l.format === 'UNITE');
    if (existing) existing.quantite = Number(existing.quantite || 0) + 1;
    else {
      const empty = this.lines.find((l) => !l.idArticle);
      if (empty) empty.idArticle = match.id;
      else this.lines.push({ ...this.empty(), idArticle: match.id });
    }
    this.filter = '';
    this.calculate();
  }
  products = viewChildren<ElementRef<HTMLSelectElement>>('product');
  add() {
    this.filter = '';
    this.lines.push(this.empty());
    this.calculate();
    requestAnimationFrame(() => {
      const last = this.products().at(-1)?.nativeElement;
      last?.closest('.product')?.scrollIntoView({ block: 'nearest' });
      last?.focus({ preventScroll: true });
    });
  }
  remove(i: number) {
    this.lines.splice(i, 1);
    this.calculate();
  }
  get customerId() {
    return this.mode === 'existing' ? this.client : undefined;
  }
  calculate() {
    const version = ++this.version;
    clearTimeout(this.timer);
    this.error = '';
    this.quote = undefined;
    this.pending = false;
    const lignes = this.lines.filter((l) => l.idArticle && l.quantite > 0);
    if (!lignes.length) return;
    this.pending = true;
    this.timer = setTimeout(async () => {
      try {
        const q = await this.request('vente/estimation', { idClient: this.customerId, lignes });
        if (version === this.version) {
          const amounts = new Map(lignes.map((l, i) => [l, q.lignes[i]]));
          this.quote = { ...q, lignes: this.lines.map((l) => amounts.get(l)) };
        }
      } catch (e) {
        if (version === this.version) this.error = (e as Error).message;
      } finally {
        if (version === this.version) {
          this.pending = false;
          this.cd.markForCheck();
        }
      }
    }, 140);
  }
  ngOnDestroy() {
    clearTimeout(this.timer);
    this.version++;
  }
  useExisting() {
    this.client = this.existing?.id;
    this.mode = 'existing';
    this.calculate();
  }
  async submit() {
    if (
      !this.quote ||
      this.pending ||
      this.busy ||
      this.lines.some((l) => !l.idArticle || !l.quantite)
    )
      return;
    if (this.mode === 'new' && this.existing) {
      this.error = 'Ce téléphone existe déjà. Sélectionnez la fiche proposée.';
      return;
    }
    const total = this.quote.total;
    if (this.amount < total || (this.payment !== 'ESPECES' && this.amount !== total)) {
      this.error = 'Vérifiez le montant reçu.';
      return;
    }
    if (this.quote.provisoire && (this.mode !== 'passage' || this.payment !== 'ESPECES')) {
      this.error = 'Hors ligne, choisissez un client de passage et un règlement en espèces.';
      return;
    }
    if (
      !confirm(
        (this.quote.provisoire
          ? 'Enregistrer une vente provisoire au tarif indicatif, sous réserve de validation du stock et du prix · '
          : 'Encaisser ') +
          this.money(total) +
          ' FCFA ?',
      )
    )
      return;
    this.error = '';
    this.busy = true;
    try {
      const receipt = await this.request('vente/encaisser', {
        reference: this.reference,
        idDepot: this.depot,
        idClient: this.customerId,
        nouveauClient: this.mode === 'new' ? this.customer : undefined,
        lignes: this.lines,
        totalAttendu: total,
        paiements: { [this.payment]: this.amount },
        idAirtel: this.payment === 'AIRTEL' ? this.mobile : undefined,
        idMoov: this.payment === 'MOOV' ? this.mobile : undefined,
      });
      this.paid.emit(receipt);
    } catch (e) {
      this.error = (e as Error).message;
    } finally {
      this.busy = false;
      this.cd.markForCheck();
    }
  }
}
