import { Row } from './catalog';
export function preview(): Record<string, Row[]> {
  const articles = [
    'Riz parfumé 5 kg',
    'Huile végétale 1 L',
    'Sucre blanc 1 kg',
    'Lait entier 1 L',
    'Café moulu 250 g',
    'Eau minérale 1,5 L',
  ].map((designation, i) => ({
    id: i + 1,
    designation,
    codeArticle: 'ART-00' + (i + 1),
    prixUnitaireTtc: [5500, 1400, 900, 1300, 2400, 500][i],
  }));
  const stocks = [8, 0, 14, 150, 43, 210].map((disponible, i) => ({
    idArticle: i + 1,
    disponible,
    physique: disponible,
    reserve: 0,
    niveau: i === 1 ? 'RUPTURE' : i < 3 ? 'CRITIQUE' : 'NORMAL',
    suggestion: i < 3 ? 50 - disponible : 0,
  }));
  const docs = Array.from({ length: 30 }, (_, i) => ({
    id: 1200 - i,
    numero: 'V-' + (1200 - i),
    nature: 'VENTE',
    statut: 'PAYE',
    creationDate: new Date(Date.now() - 86400000 * i).toISOString(),
    idDepot: 1,
    total: [156500, 209000, 125500, 181000, 97000, 142500, 68000, 101000, 134000, 92000][i % 10],
  }));
  const sum = docs
    .filter((x) => new Date(x.creationDate).getMonth() === new Date().getMonth())
    .reduce((s, x) => s + x.total, 0);
  return {
    Articles: articles,
    Disponibilités: stocks,
    Transactions: docs,
    Dépôts: [{ id: 1, nom: 'Dépôt principal' }],
    Catégories: [
      { code: 'ALI', designation: 'Alimentation' },
      { code: 'BOI', designation: 'Boissons' },
    ],
    Alertes: stocks.slice(0, 3).map((x) => ({ ...x, statut: 'NOUVELLE' })),
    Réapprovisionnement: stocks.slice(0, 3),
    Synthèse: [
      { caJour: docs[0].total, caMois: sum, margeBrute: Math.round(sum * 0.31), alertes: 3 },
    ],
    'Analyse ABC': articles.map((a) => ({
      idArticle: a.id,
      classe: a.id < 3 ? 'A' : a.id < 5 ? 'B' : 'C',
    })),
  };
}
