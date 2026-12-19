const assert = require('node:assert/strict');
if (process.env.STOCK_TEST_H2 !== '1')
  throw Error('Démarrez Spring sur une base H2 isolée au port 18083 et définissez STOCK_TEST_H2=1');
const password = crypto.randomUUID();
const { chromium } = require('playwright-core');
(async () => {
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  const p = await browser.newPage();
  p.setDefaultTimeout(12000);
  p.on('pageerror', (e) => console.log(e.message));
  p.on('dialog', (d) => d.accept());
  let disconnected = false;
  let synced = 0;
  await p.route('**/gestiondestock/**', async (route) => {
    if (disconnected) return route.abort('internetdisconnected');
    const url = route.request().url().replace('localhost:4200', '127.0.0.1:18083');
    const response = await route.fetch({ url });
    if (!response.ok()) console.error(response.status(), new URL(url).pathname);
    if (url.endsWith('/vente/synchroniser')) {
      assert.equal(response.status(), 200);
      const duplicate = await route.fetch({ url });
      assert.equal((await response.json()).id, (await duplicate.json()).id);
      synced++;
    }
    await route.fulfill({ response });
  });
  const click = (t) => p.getByRole('button', { name: t, exact: true }).first().click();
  const fill = (n, v) => p.locator('[name="' + n + '"]').fill(String(v));
  try {
    await p.goto('http://localhost:4200');
    await click('Explorer la démo');
    await p.waitForSelector('.graph');
    assert.equal(await p.locator('.metrics article').count(), 4);
    await p.setViewportSize({ width: 390, height: 844 });
    assert.equal(await p.evaluate(() => document.documentElement.scrollWidth), 390);
    await p.reload();
    await p.setViewportSize({ width: 1366, height: 800 });
    await click('Inscrire une entreprise');
    await fill('company', 'Magasin ' + Date.now());
    const email = crypto.randomUUID() + '@example.invalid';
    await fill('login', email);
    await fill('password', password);
    await click('Créer mon espace');
    await p.getByText(/Votre ID utilisateur/).waitFor();
    assert.match(await p.locator('[name=login]').inputValue(), /^\d+$/);

    await fill('password', password);
    await click('Se connecter');
    await click('Administration');
    await click('Dépôts');
    await click('Nouveau dépôt');
    await fill('nom0', 'Centre');
    await click('Confirmer');
    await p.waitForSelector('tbody button');
    await click('Stocks');
    await click('Catégories');
    await click('Nouvelle catégorie');
    await fill('code0', 'BOI');
    await fill('designation0', 'Boissons');
    await click('Confirmer');
    await p.waitForSelector('tbody button');
    await click('Articles');
    await click('Nouvel article');
    await fill('codeArticle0', 'EAU');
    await fill('designation0', 'Eau');
    await p.locator('[name=categorie0]').selectOption({ label: 'Boissons' });
    for (const n of ['prixAchat', 'prixUnitaireHt', 'tauxTva', 'prixUnitaireTtc'])
      await fill(n + '0', n === 'tauxTva' ? 0 : 100);
    await click('Confirmer');
    await p.waitForSelector('tbody button');
    await click('Mouvements');
    await click('Entrée');
    await p.locator('[name=idArticle0]').selectOption({ label: 'Eau' });
    await fill('quantite0', 24);
    await fill('motif0', 'Initial');
    await click('Confirmer');
    await p.waitForSelector('tbody button');
    await click('Ventes');
    await click('Caisse');
    await click('Ouverture');
    await fill('montant0', 10000);
    await click('Confirmer');
    await p.waitForSelector('tbody button');
    await click('Nouvelle vente');
    await p.locator('[name=idArticle1]').selectOption({ label: 'Eau' });
    await p.locator('[name=compte0]').selectOption({ label: 'ESPECES' });
    await p.locator('[name=clientMode]').selectOption('new');
    await fill('nom', 'Mba');
    await fill('prenom', 'Rose');
    await fill('numTel', '060121212');
    await p.getByText('Encaisser · 100 FCFA').waitFor();
    await fill('quantite1', 2);
    await p.getByText('Encaisser · 200 FCFA').waitFor();
    await click('Ajouter une ligne');
    await p.locator('[name=idArticle2]').selectOption({ label: 'Eau' });
    await p.getByText('Encaisser · 300 FCFA').waitFor();
    await fill('montant0', 500);
    if (process.env.STOCK_SCREENSHOT) await p.screenshot({ path: process.env.STOCK_SCREENSHOT });
    await click('Encaisser · 300 FCFA');
    await p.waitForSelector('.modal', { state: 'hidden' });
    await p.getByText(/opération réussie.*PAYEE/).waitFor();
    disconnected = true;
    await click('Nouvelle vente');
    await p.locator('[name=idArticle1]').selectOption({ label: 'Eau' });
    await fill('montant0', 100);
    await click('Vente provisoire · 100 FCFA');
    await p.getByText('1 vente(s) en attente').waitFor();
    disconnected = false;
    await p.evaluate(() => window.dispatchEvent(new Event('online')));
    await p.locator('.sync').waitFor({ state: 'hidden' });
    assert.equal(synced, 1);
    await click('Clients');
    await p.getByText('Mba', { exact: true }).first().waitFor();
    await click('Administration');
    await click('Utilisateurs');
    await click('Nouvel utilisateur');
    const cashier = crypto.randomUUID() + '@example.invalid';
    await fill('identifiant0', cashier);
    await fill('motDePasse0', password);
    await p.locator('[name=role0]').selectOption({ label: 'CAISSIER' });
    await click('Confirmer');
    await p.waitForSelector('.modal', { state: 'hidden' });

    await click('Administration');
    for (const group of ['Stocks', 'Ventes', 'Achats', 'Finances', 'Rapports', 'Administration']) {
      await click(group);
      await p.locator('nav button[aria-expanded=true]').filter({ hasText: group }).waitFor();
      for (const item of await p.locator('.sub button').allTextContents()) {
        await p.locator('.sub').getByRole('button', { name: item.trim(), exact: true }).click();
        await p.waitForFunction(() => !document.querySelector('progress'));
        assert.equal(await p.locator('.bad').count(), 0, item);
      }
    }
    await click('Déconnexion');
    await fill('login', cashier);
    await fill('password', password);
    await click('Se connecter');
    await p.waitForSelector('.graph');
    assert.equal(await p.getByRole('button', { name: 'Administration' }).count(), 0);
    await click('Ventes');
    await click('Transactions');
    await p.waitForFunction(() => !document.querySelector('progress'));
    assert.equal(await p.locator('tbody button').count(), 0);
    assert.equal(await p.getByText('Règlement', { exact: true }).count(), 0);
    assert.equal(await p.locator('.bad').count(), 0);
    assert.equal(
      await p.evaluate(() =>
        Object.values(localStorage)
          .concat(Object.values(sessionStorage))
          .some((v) => v.includes('Bearer ')),
      ),
      false,
    );
    console.log('Parcours gérant et caissier validés');
  } finally {
    await p.unrouteAll({ behavior: 'ignoreErrors' });
    await browser.close();
  }
})();
