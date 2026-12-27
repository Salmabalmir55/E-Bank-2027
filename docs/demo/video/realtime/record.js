// Enregistrement de la demonstration en temps reel : un vrai navigateur, un curseur visible,
// de la saisie touche par touche, un terminal web qui execute les operations reelles (ops.py).
// Usage : node record.js   (pile demarree : Docker, services, Angular sur 4200 ; BOT_SERVICE_KEY defini)
const { chromium } = require('playwright');
const { execFileSync } = require('child_process');
const fs = require('fs'), path = require('path');
require('./server.js');

const FRONT = 'http://localhost:4200', TERM = 'http://localhost:8099/';
const OUT = path.join(__dirname, 'rec');
const wait = ms => new Promise(r => setTimeout(r, ms));
let last = { x: 640, y: 360 };

const CURSOR = `(() => {
  const mk = () => {
    if (document.getElementById('__cur')) return;
    const c = document.createElement('div'); c.id = '__cur';
    c.style.cssText = 'position:fixed;z-index:2147483647;pointer-events:none;width:26px;height:26px;left:0;top:0;transition:transform .02s';
    c.innerHTML = '<svg width="26" height="26" viewBox="0 0 24 24"><path d="M3 2l7 19 2.6-7.4L20 11z" fill="#fff" stroke="#000" stroke-width="1.6" stroke-linejoin="round"/></svg>';
    document.documentElement.appendChild(c);
    addEventListener('mousemove', e => { c.style.transform = 'translate(' + e.clientX + 'px,' + e.clientY + 'px)'; }, true);
    addEventListener('mousedown', e => {
      const r = document.createElement('div');
      r.style.cssText = 'position:fixed;z-index:2147483646;pointer-events:none;border:3px solid #ff3b30;border-radius:50%;width:10px;height:10px;left:' + (e.clientX - 5) + 'px;top:' + (e.clientY - 5) + 'px;transition:all .45s ease-out;opacity:1';
      document.documentElement.appendChild(r);
      requestAnimationFrame(() => { r.style.width = '46px'; r.style.height = '46px'; r.style.left = (e.clientX - 23) + 'px'; r.style.top = (e.clientY - 23) + 'px'; r.style.opacity = '0'; });
      setTimeout(() => r.remove(), 600);
    }, true);
  };
  if (document.documentElement) mk(); else addEventListener('DOMContentLoaded', mk);
})();`;

(async () => {
  const run = (...a) => execFileSync('python', ['-X', 'utf8', path.join(__dirname, 'ops.py'), ...a], { env: { ...process.env, BOT_SERVICE_KEY: 'demo-service-key-local' } }).toString();
  run('reset');
  fs.rmSync(OUT, { recursive: true, force: true });
  const browser = await chromium.launch({ headless: true });
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, recordVideo: { dir: OUT, size: { width: 1280, height: 720 } } });
  global.__ctx = ctx;
  await ctx.addInitScript(CURSOR);
  const page = await ctx.newPage();

  const home = () => page.mouse.move(last.x, last.y);
  const go = async url => { await page.goto(url); await page.waitForLoadState('domcontentloaded'); await wait(900); await home(); };
  async function mouseTo(sel) {
    const el = page.locator(sel).first();
    await el.waitFor({ state: 'visible', timeout: 30000 }); await el.scrollIntoViewIfNeeded();
    const b = await el.boundingBox(); const x = b.x + b.width / 2, y = b.y + b.height / 2;
    await page.mouse.move(x, y, { steps: 28 }); last = { x, y }; await wait(350);
  }
  const click = async sel => { await mouseTo(sel); await page.mouse.down(); await wait(80); await page.mouse.up(); await wait(700); };
  const type = async (sel, text, d = 110) => { await click(sel); await page.keyboard.type(text, { delay: d }); await wait(500); };
  const term = async (shown, ...args) => { await page.evaluate(([s, a]) => window.runCmd(s, a), [shown, args]); await wait(1800); };
  const termText = () => page.evaluate(() => document.getElementById('t').innerText);
  const say = s => page.evaluate(s => window.say(s), s);
  const login = async (u, p) => { await type('#username', u); await type('#password', p, 90); await click('#kc-login'); await page.waitForURL(FRONT + '/**'); await wait(1500); await home(); };
  const logout = async () => { await click('button:has-text("Déconnexion")'); await wait(1500); };

  // 0. Introduction : les services sont enregistres
  await go('http://localhost:8761'); await wait(4000);

  // 1. Client : connexion Keycloak et premiere demande (Angular)
  await go(FRONT + '/credits/new'); await login('client1', 'client123');
  await type('#amount', '25000'); await type('#duration', '60');
  await click('button:has-text("Continuer")'); await wait(3500);
  await click('button:has-text("Confirmer la demande")');
  const refAng = (await page.locator('strong').filter({ hasText: /^CR-/ }).first().innerText()).trim();
  await wait(4500);
  await click('a:has-text("Voir mes demandes")'); await wait(3500);

  // 1b. Liaison Telegram depuis Angular, puis depot via les outils MCP (ce que fait le bot)
  await click('a:has-text("Telegram")'); await click('button:has-text("Générer un code")'); await wait(2500);
  const code = (await page.locator('.font-monospace').first().innerText()).trim();
  await go(TERM);
  await say('Telegram : le bot appelle les outils MCP du service de credit');
  await term('/lier ' + code, 'tg', 'lier', code);
  await term('/credit 15000 36', 'tg', 'credit', '15000', '36');
  await wait(2500);
  await term('oui', 'tg', 'oui');
  const refTg = (await termText()).match(/Reference : (CR-[0-9A-Z-]+)/)[1];
  await wait(2500);
  await page.evaluate(() => window.showImg('F2-telegram-recapitulatif-confirmation.png')); await wait(6000); await page.evaluate(() => window.hideImg());

  await go(FRONT + '/credits/mine'); await wait(5000);

  // 2. Depot Telegram interrompu : rien n'est cree
  await go(TERM);
  await say('Scene 2 : une demande Telegram interrompue avant la confirmation');
  await term('Demo-AucuneDemande', 'aucune');
  await term('/credit 20000 48', 'tg', 'credit', '20000', '48');
  await say('... le client s\'arrete ici, sans repondre "oui"');
  await term('Demo-AucuneDemande', 'aucune');
  await go(FRONT + '/credits/mine'); await wait(5000);
  await logout();

  // 3. Conseiller : tableau de bord et traitement de la demande Telegram
  await go(FRONT + '/advisor/dashboard'); await login('conseiller1', 'conseiller123');
  await wait(4500);
  await type('#from', '2026-12-27', 60); await click('button:has-text("Filtrer")'); await wait(4000);
  await click('a:has-text("Demandes")'); await wait(3000);
  await click(`tr:has-text("${refTg}") button:has-text("Traiter")`); await wait(1500);
  await click('button:has-text("Refuser")'); await wait(3000);
  await type('#reason', 'Taux d\'endettement trop eleve', 80);
  await click('button:has-text("Refuser")'); await wait(3000);
  await click('a:has-text("Tableau de bord")'); await wait(5000);
  await logout();
  await go(FRONT + '/credits/mine'); await login('client1', 'client123'); await wait(5000);
  await click('a:has-text("Notifications")'); await wait(4500);

  // 4. Securite cote serveur
  await go(TERM);
  await say('Scene 4 : droits verifies cote serveur');
  await term('Demo-Securite ' + refAng, 'securite', refAng); await wait(4000);

  // 5. Resilience Kafka et idempotence
  await say('Scene 5 : notifications coupees pendant la decision');
  await term('Stop-Notifications', 'stopnotif');
  await go(FRONT + '/credits/mine'); await logout();
  await go(FRONT + '/advisor/requests'); await login('conseiller1', 'conseiller123');
  await click(`tr:has-text("${refAng}") button:has-text("Traiter")`); await wait(1500);
  await type('#reason', 'Dossier complet, taux acceptable', 80);
  await click('button:has-text("Accepter")'); await wait(3500);
  await logout();
  await go(TERM);
  await term('Compter-Notifications ' + refAng, 'countnotif', refAng);
  await term('Start-Notifications', 'startnotif');
  await term('Compter-Notifications ' + refAng, 'countnotif', refAng);
  await term('Replay-Evenement ' + refAng + ' 2', 'replay', refAng, '2');
  await wait(8000);
  await term('Compter-Notifications ' + refAng, 'countnotif', refAng);
  await term('Logs-Notifications', 'lognotif'); await wait(3000);
  await go(FRONT + '/credits/mine'); await login('client1', 'client123');
  await click('a:has-text("Notifications")'); await wait(5000);

  // 6. Extension : suivi par Telegram
  await go(TERM);
  await say('Scene 6 : extension, suivi des demandes depuis Telegram');
  await term('/mes_demandes', 'tg', 'suivi'); await wait(3500);
  await page.evaluate(() => window.showImg('F3-telegram-mes-demandes.png')); await wait(7000);

  await ctx.close(); await browser.close();
  const f = fs.readdirSync(OUT).find(n => n.endsWith('.webm'));
  fs.copyFileSync(path.join(OUT, f), path.join(__dirname, '..', 'E-Bank-demo-temps-reel.webm'));
  console.log('video enregistree :', f, '| refs', refAng, refTg);
  process.exit(0);
})().catch(async e => { console.error('ECHEC', String(e).slice(0, 400)); try { await global.__ctx.close(); } catch {} process.exit(1); });
