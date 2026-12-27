// Parcours Angular de la video, joue en mode lent pour l'enregistrement.
// Installation (hors du depot, une fois) :  npm i -D @playwright/test && npx playwright install chromium
// Lancement : npx playwright test docs/demo/video/demo_angular.spec.ts --headed
// ATTENTION : ce script n'a pas ete execute ; les selecteurs viennent des gabarits Angular du depot.
import { test, expect, Page } from '@playwright/test';

const FRONT = 'http://localhost:4200';
test.use({ headless: false, viewport: { width: 1280, height: 720 }, launchOptions: { slowMo: 700 } });
test.setTimeout(300_000);

async function login(page: Page, user: string, pass: string, path = '/') {
  await page.goto(FRONT + path);
  await page.locator('#username').fill(user);
  await page.locator('#password').fill(pass);
  await page.locator('#kc-login').click();
  await page.waitForURL(FRONT + '/**');
}
async function pause(page: Page, s: number) { await page.waitForTimeout(s * 1000); }

test('Scene 1 : client1 depose une demande par Angular', async ({ page }) => {
  await login(page, 'client1', 'client123', '/credits/new');
  await page.locator('#amount').pressSequentially('25000', { delay: 120 });
  await page.locator('#duration').pressSequentially('60', { delay: 120 });
  await page.getByRole('button', { name: 'Continuer' }).click();
  await pause(page, 3);                                   // laisser lire le recapitulatif
  await page.getByRole('button', { name: 'Confirmer la demande' }).click();
  await expect(page.getByText(/CR-\d{8}-/).first()).toBeVisible();
  await pause(page, 4);                                   // la reference reste a l'ecran
  await page.goto(FRONT + '/credits/mine');
  await expect(page.getByText(/En attente|PENDING/i).first()).toBeVisible();
  await pause(page, 3);
  await page.goto(FRONT + '/telegram');                   // liaison : generer le code a taper dans Telegram
  await page.getByRole('button', { name: 'Générer un code' }).click();
  await pause(page, 8);                                   // temps de taper /lier CODE sur le telephone
});

test('Scene 3 : conseiller1 traite la demande et regarde le tableau de bord', async ({ page }) => {
  await login(page, 'conseiller1', 'conseiller123', '/advisor/dashboard');
  await pause(page, 4);                                   // chiffres avant decision
  await page.goto(FRONT + '/advisor/requests');
  await page.getByRole('button', { name: 'Traiter' }).first().click();
  await page.getByRole('button', { name: 'Refuser' }).click();        // sans motif : bloque
  await pause(page, 3);
  await page.locator('#reason').pressSequentially('Taux d\'endettement trop eleve', { delay: 80 });
  await page.getByRole('button', { name: 'Refuser' }).click();
  await pause(page, 3);
  await page.goto(FRONT + '/advisor/dashboard');           // compteurs et delai moyen mis a jour
  await page.locator('#from').fill(new Date().toISOString().slice(0, 10));
  await page.getByRole('button', { name: 'Filtrer' }).click();
  await pause(page, 4);
});

test('Scene 3 bis / 5 : client1 voit le nouveau statut et la notification', async ({ page }) => {
  await login(page, 'client1', 'client123', '/credits/mine');
  await pause(page, 4);
  await page.goto(FRONT + '/notifications');
  await pause(page, 5);
});
