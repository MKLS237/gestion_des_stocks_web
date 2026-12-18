import { Component, Input } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Row } from './catalog';
import { Icon } from './icon';
@Component({
  selector: 'stock-report',
  imports: [FormsModule, Icon],
  template: ` <article class="report">
    <div class="row">
      <h3><ico name="chart-column" /> {{ title }}</h3>
      @if (page === 'Performances') {
        <select [(ngModel)]="axis" aria-label="Axe d’analyse">
          <option value="depot">Par dépôt</option>
          <option value="caissier">Par caissier</option>
          <option value="heure">Par heure</option>
          <option value="mode">Par paiement</option>
        </select>
      }
    </div>
    @if (page === 'Objectifs') {
      <p>Chiffre d’affaires réalisé en bleu et objectif en gris, en FCFA</p>
    } @else {
      <p>{{ subtitle }}</p>
    }
    @for (bar of bars; track $index) {
      <div class="series">
        <span>{{ bar.name }}</span>
        <div class="track">
          @if (bar.goal) {
            <i class="goal" [style.width.%]="bar.target"></i>
          }
          <i [style.width.%]="bar.width"></i>
        </div>
        <strong>{{ fmt(bar.value) }}{{ bar.goal ? ' / ' + fmt(bar.goal) : '' }}</strong>
      </div>
    } @empty {
      <p>Aucune donnée à représenter pour cette sélection.</p>
    }
  </article>`,
  styles: [
    `
      .report {
        margin-bottom: 18px;
      }
      h3,
      .series {
        display: flex;
        align-items: center;
        gap: 10px;
      }
      ico {
        color: var(--blue);
      }
      .series {
        display: grid;
        grid-template-columns: minmax(100px, 23%) 1fr auto;
        margin: 10px 0;
        font-size: 13px;
      }
      .track {
        position: relative;
        height: 14px;
        background: #f5f6fc;
        border-radius: 8px;
      }
      i {
        position: absolute;
        left: 0;
        top: 3px;
        height: 8px;
        border-radius: 6px;
        background: linear-gradient(90deg, #647cff, #384cdf);
      }
      i.goal {
        height: 14px;
        top: 0;
        background: #d7deee;
      }
      .series:nth-child(even) i:not(.goal) {
        background: #218c91;
      }
      @media (max-width: 600px) {
        .series {
          grid-template-columns: 1fr auto;
        }
        .track {
          grid-area: 2/1/3/3;
        }
        .row {
          flex-wrap: wrap;
        }
      }
    `,
  ],
})
export class Report {
  @Input() rows: Row[] = [];
  @Input() page = '';
  @Input() data: Record<string, Row[]> = {};
  axis = 'depot';
  fmt(n: number) {
    return n.toLocaleString('fr-FR');
  }
  get title() {
    return (
      {
        Performances: 'Chiffre d’affaires',
        Objectifs: 'Suivi des objectifs',
        'Analyse ABC': 'Répartition des articles',
        Réapprovisionnement: 'Besoins par article',
      } as Record<string, string>
    )[this.page];
  }
  get subtitle() {
    return this.page === 'Analyse ABC'
      ? 'Nombre d’articles par classe'
      : this.page === 'Performances'
        ? 'Les 8 premiers résultats · FCFA'
        : 'Les 8 quantités suggérées les plus élevées · unités';
  }
  get bars() {
    const values: { name: string; value: number; goal: number }[] = [];
    for (const r of this.rows) {
      if (this.page === 'Performances' && r.axe === this.axis) {
        const name =
          this.axis === 'depot'
            ? this.data['Dépôts']?.find((x) => x.id === +r.groupe)?.nom || 'Dépôt ' + r.groupe
            : this.axis === 'heure'
              ? r.groupe + ' h'
              : this.axis === 'caissier'
                ? 'Caissier ' + r.groupe
                : r.groupe;
        values.push({ name, value: +r.montant, goal: 0 });
      }
      if (this.page === 'Objectifs')
        values.push({ name: 'Agent ' + r.agent, value: +r.ca, goal: +r.objectif });
      if (this.page === 'Réapprovisionnement')
        values.push({
          name:
            (this.data['Articles']?.find((x) => x.id === r.idArticle)?.designation ||
              'Article ' + r.idArticle) +
            ' · dépôt ' +
            r.idDepot,
          value: +r.suggestion,
          goal: 0,
        });
    }
    if (this.page === 'Analyse ABC' && this.rows.length)
      for (const c of ['A', 'B', 'C'])
        values.push({
          name: 'Classe ' + c,
          value: this.rows.filter((r) => r.classe === c).length,
          goal: 0,
        });
    else values.sort((a, b) => b.value - a.value || b.goal - a.goal);
    const top = values.slice(0, 8),
      max = Math.max(1, ...top.map((b) => Math.max(b.value, b.goal)));
    return top.map((b) => ({ ...b, width: (100 * b.value) / max, target: (100 * b.goal) / max }));
  }
}
