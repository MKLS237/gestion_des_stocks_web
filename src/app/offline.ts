import { Row } from './catalog';

type Sale = { owner: string; created: number; body: Row };
export async function queue(
  owner: string,
  action: 'add' | 'list' | 'remove',
  body?: Row,
): Promise<Sale[]> {
  const db = await new Promise<IDBDatabase>((resolve, reject) => {
    const req = indexedDB.open('stocka-sales', 1);
    req.onupgradeneeded = () =>
      req.result
        .createObjectStore('sales', { keyPath: ['owner', 'body.reference'] })
        .createIndex('owner', 'owner');
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  try {
    return await new Promise<Sale[]>((resolve, reject) => {
      const tx = db.transaction('sales', action === 'list' ? 'readonly' : 'readwrite');
      const store = tx.objectStore('sales');
      if (action === 'add') store.add({ owner, created: Date.now(), body });
      if (action === 'remove') store.delete([owner, body!.reference]);
      const all = store.index('owner').getAll(owner);
      tx.oncomplete = () => resolve(all.result.sort((a, b) => a.created - b.created));
      tx.onabort = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}

export function unavailable(e: unknown) {
  return (
    e instanceof TypeError ||
    (e instanceof DOMException && e.name === 'TimeoutError') ||
    (e instanceof Error && e.name === 'Gateway')
  );
}

export function estimate(body: Row, articles: Row[]) {
  if (body.idClient) throw Error('Hors ligne, utilisez le client de passage.');
  const lignes = body.lignes.map((l: Row) => {
    const a = articles.find((x) => x.id === l.idArticle);
    if (!a || l.format !== 'UNITE' || !Number.isSafeInteger(l.quantite) || !(a.prixUnitaireHt > 0))
      throw Error('Hors ligne, choisissez des quantités entières à l’unité.');
    const prix = Number(a.prixUnitaireHt);
    const ht = Math.round(prix * l.quantite);
    const total = ht + Math.round((ht * Number(a.tauxTva || 0)) / 100);
    return { prix, ht, total, quantite: l.quantite };
  });
  const sum = (k: string) => lignes.reduce((n: number, l: Row) => n + l[k], 0);
  const ht = sum('ht'),
    total = sum('total');
  return { lignes, ht, total, taxes: total - ht, provisoire: true };
}
