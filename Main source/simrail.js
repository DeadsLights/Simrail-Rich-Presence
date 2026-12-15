const { execFileSync } = require('node:child_process');
const { setTimeout: attendre } = require('node:timers/promises');
const { Client } = require('@xhayper/discord-rpc');
const { CLIENT_ID } = require('./config');

const IMAGE_GRANDE = 'simrail_large';
const IMAGE_PETITE = 'simrail_small';
const URL_BOUTON = 'https://github.com/DeadsLights';
const GARES_TEST = [
  'Warszawa Wschodnia',
  'Kraków Główny',
  'Katowice',
  'Gdynia Główna',
  'Łódź Fabryczna',
  'Siedlce',
];

const API = 'https://panel.simrail.eu:8084/';
const DELAI = 20_000;

async function telecharger(url) {
  const r = await fetch(url, { signal: AbortSignal.timeout(10_000) });
  if (!r.ok) throw new Error(`HTTP ${r.status} sur ${url}`);
  return r;
}
const api = async (chemin) => (await (await telecharger(API + chemin)).json()).data;

function estModeTest(testFlag = process.env.SIMRAIL_TEST_MODE) {
  return testFlag === '1';
}

function creerPosteTest(aleatoire = Math.random) {
  const gare = GARES_TEST[Math.floor(aleatoire() * GARES_TEST.length)];
  return {
    serveur: 'test',
    station: gare,
    details: `Aiguilleur à ${gare}`,
    state: 'Position fictive — mode test',
  };
}

function creerActivite(poste, debut) {
  return {
    details: poste.details.slice(0, 128),
    state: poste.state.slice(0, 128),
    startTimestamp: debut,
    largeImageKey: IMAGE_GRANDE,
    largeImageText: poste.station || poste.details,
    smallImageKey: IMAGE_PETITE,
    smallImageText: 'simrail',
    buttons: [{ label: 'GitHub', url: URL_BOUTON }],
  };
}

async function trouverSteamId(saisie = '') {
  saisie = saisie.trim().replace(/\/+$/, '');
  if (!saisie) {
    const sortie = execFileSync('reg', ['query',
      'HKCU\\Software\\Valve\\Steam\\ActiveProcess', '/v', 'ActiveUser'], { encoding: 'utf8' });
    const compte = BigInt(sortie.match(/0x[0-9a-f]+/i)?.[0] ?? 0);
    if (!compte) throw new Error("Steam n'est pas connecté");
    return String(76561197960265728n + compte);
  }
  const direct = saisie.match(/7656119\d{10}/);
  if (direct) return direct[0];
  const nom = encodeURIComponent(saisie.split('/').pop());
  const xml = await (await telecharger(`https://steamcommunity.com/id/${nom}/?xml=1`)).text();
  const trouve = xml.match(/<steamID64>(\d+)<\/steamID64>/);
  if (!trouve) throw new Error('profil Steam introuvable');
  return trouve[1];
}

async function chercherSur(serveur, steamId) {
  const gare = (await api(`stations-open?serverCode=${serveur}`))
    .find((g) => g.DispatchedBy?.some((d) => String(d.SteamId) === steamId));
  if (gare) {
    return { serveur, station: gare.Name, details: `Aiguilleur à ${gare.Name}`,
      state: `Serveur ${serveur.toUpperCase()}` };
  }
  const train = (await api(`trains-open?serverCode=${serveur}`))
    .find((t) => String(t.TrainData?.ControlledBySteamID) === steamId);
  if (!train) return null;
  return { serveur, details: `Conducteur du ${train.TrainName} ${train.TrainNoLocal}`,
    state: `${train.StartStation} → ${train.EndStation} (${serveur.toUpperCase()})` };
}

async function chercher(steamId, dernierServeur) {
  if (dernierServeur) {
    const poste = await chercherSur(dernierServeur, steamId);
    if (poste) return poste;
  }
  const serveurs = (await api('servers-open')).filter((s) => s.IsActive).map((s) => s.ServerCode);
  let erreur;
  for (let i = 0; i < serveurs.length; i += 8) {
    const resultats = await Promise.allSettled(
      serveurs.slice(i, i + 8).map((s) => chercherSur(s, steamId)));
    const poste = resultats.find((r) => r.value)?.value;
    if (poste) return poste;
    erreur ??= resultats.find((r) => r.status === 'rejected')?.reason;
  }
  if (erreur) throw erreur;
  return null;
}

async function principal() {
  const modeTest = estModeTest();
  const posteTest = modeTest ? creerPosteTest() : null;
  const debut = Date.now();
  let rpc, serveur, dernierMessage;
  const afficher = (m) => { if (m !== dernierMessage) console.log((dernierMessage = m)); };
  afficher(modeTest
    ? 'Mode test démarré : gare fictive aléatoire (Ctrl+C pour quitter).'
    : 'SimRail → Discord démarré (Ctrl+C pour quitter).');
  for (;;) {
    try {
      if (!rpc?.isConnected) {
        rpc = new Client({ clientId: CLIENT_ID });
        await rpc.login();
      }
      const poste = posteTest || await chercher(await trouverSteamId(process.argv[2]), serveur);
      if (poste) {
        serveur = poste.serveur;
        await rpc.user.setActivity(creerActivite(poste, debut));
        afficher(`✅ ${poste.details} — ${poste.state}`);
      } else {
        await rpc.user.clearActivity();
        serveur = undefined;
        afficher('Aucun poste trouvé pour le moment…');
      }
    } catch (e) {
      afficher(`⚠️ ${e.message} — nouvel essai…`);
    }
    await attendre(DELAI);
  }
}

module.exports = { chercher, creerActivite, creerPosteTest, estModeTest, trouverSteamId };
if (require.main === module) principal();
