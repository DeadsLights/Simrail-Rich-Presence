(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.SimRailI18n = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const translations = {
    en: {
      'app.title': 'SimRail → Discord',
      'ui.hintRequirements': 'Keep <strong>Discord</strong> and <strong>Steam</strong> signed in so your SimRail activity can appear on Discord.',
      'ui.hintContact': 'The system is very subject to change, stay tuned for more info! Contact: <strong><a href="https://discord.com/users/843009938661048331">DeadsLights</a></strong>',
      'ui.start': '🎮 Launch rich presence',
      'ui.test': '👾 Test',
      'ui.testTitle': 'Preview a random fictional station',
      'ui.stop': '🛑 Stop',
      'ui.statusInitial': 'Launch rich presence to show your SimRail activity on Discord. This panel stays open; you can close it to the tray at any time.',
      'ui.footnote': 'Use the tray icon to reopen the panel, control rich presence or quit the app. Closing the panel frees memory while rich presence keeps running.',
      'ui.settings': 'Settings',
      'ui.soundEffects': 'Sound effects',
      'ui.switchToFr': 'Switch to French',
      'ui.switchToEn': 'Switch to English',
      'ui.langFr': 'FR',
      'ui.langEn': 'EN',
      'status.starting': 'Connecting to Discord and Steam…',
      'status.testStarting': 'Launching test mode…',
      'status.stopping': 'Stopping rich presence…',
      'status.stopped': 'Rich presence stopped.',
      'status.alreadyRunning': 'Rich presence is already running.',
      'status.invalidMode': 'Invalid launch mode.',
      'status.fatalError': 'Could not start rich presence ({type}: {location}).',
      'status.cliStarted': 'SimRail → Discord started (Ctrl+C to quit).',
      'status.cliTestStarted': 'Test mode started: random fictional station (Ctrl+C to quit).',
      'status.postActive': '✅ {details} — {state}',
      'status.noPost': 'No dispatch station or active train found for your Steam account yet…',
      'status.errorRetry': '{message} — retrying…',
      'error.steamNotConnected': 'Steam is not signed in — open Steam and log in.',
      'error.steamProfileNotFound': 'Steam profile not found — check the profile URL.',
      'error.http': 'HTTP {status} from {url}',
      'rp.dispatcherAt': 'Dispatcher at {station}',
      'rp.fictionalPosition': 'Fictional position — test mode',
      'rp.server': 'Server {server}',
      'rp.driver': 'Driver of {train} {number}',
      'rp.route': '{start} → {end} ({server})',
      'rp.smallImageText': 'Simrail FR/CH/BE',
      'rp.buttonLabel': 'I want this!',
      'tray.show': 'Show panel',
      'tray.hide': 'Hide panel',
      'tray.start': 'Start rich presence',
      'tray.test': 'Test mode',
      'tray.stop': 'Stop',
      'tray.quit': 'Quit',
      'tray.tooltip': 'SimRail RP — {status}',
      'tray.idle': 'SimRail RP (stopped)',
      'update.title': 'Update required',
      'update.message': 'Version {local} is outdated. The latest version is {latest}. Download it now to continue.',
      'update.download': 'Download update',
      'update.cancel': 'Quit',
    },
    fr: {
      'app.title': 'SimRail → Discord',
      'ui.hintRequirements': 'Gardez <strong>Discord</strong> et <strong>Steam</strong> connectés pour que votre activité SimRail apparaisse sur Discord.',
      'ui.hintContact': 'Le système est susceptible de beaucoup évoluer, restez à l’écoute pour plus d’infos ! Contact : <strong><a href="https://discord.com/users/843009938661048331">DeadsLights</a></strong>',
      'ui.start': '🎮 Lancer la rich presence',
      'ui.test': '👾 Test',
      'ui.testTitle': 'Aperçu d’une gare fictive aléatoire',
      'ui.stop': '🛑 Arrêter',
      'ui.statusInitial': 'Lancez la rich presence pour afficher votre activité SimRail sur Discord. Ce panneau reste ouvert ; vous pouvez le fermer vers la barre des tâches à tout moment.',
      'ui.footnote': 'L’icône dans la barre des tâches permet de rouvrir le panneau, de contrôler la rich presence ou de quitter l’application. Fermer le panneau libère de la mémoire sans arrêter la rich presence.',
      'ui.settings': 'Paramètres',
      'ui.soundEffects': 'Effets sonores',
      'ui.switchToFr': 'Passer en français',
      'ui.switchToEn': 'Passer en anglais',
      'ui.langFr': 'FR',
      'ui.langEn': 'EN',
      'status.starting': 'Connexion à Discord et Steam…',
      'status.testStarting': 'Lancement du mode test…',
      'status.stopping': 'Arrêt de la rich presence…',
      'status.stopped': 'Rich presence arrêtée.',
      'status.alreadyRunning': 'La rich presence est déjà en cours.',
      'status.invalidMode': 'Mode de lancement invalide.',
      'status.fatalError': 'Impossible de démarrer la rich presence ({type} : {location}).',
      'status.cliStarted': 'SimRail → Discord démarré (Ctrl+C pour quitter).',
      'status.cliTestStarted': 'Mode test démarré : gare fictive aléatoire (Ctrl+C pour quitter).',
      'status.noPost': 'Aucun poste d’aiguillage ni train en cours trouvé pour votre compte Steam…',
      'status.postActive': '✅ {details} — {state}',
      'status.errorRetry': '{message} — nouvel essai…',
      'error.steamNotConnected': 'Steam n’est pas connecté — ouvrez Steam et connectez-vous.',
      'error.steamProfileNotFound': 'Profil Steam introuvable — vérifiez l’adresse du profil.',
      'error.http': 'HTTP {status} sur {url}',
      'rp.dispatcherAt': 'Aiguilleur à {station}',
      'rp.fictionalPosition': 'Position fictive — mode test',
      'rp.server': 'Serveur {server}',
      'rp.driver': 'Conducteur du {train} {number}',
      'rp.route': '{start} → {end} ({server})',
      'rp.smallImageText': 'Simrail FR/CH/BE',
      'rp.buttonLabel': 'Je le veux !',
      'tray.show': 'Afficher le panneau',
      'tray.hide': 'Masquer le panneau',
      'tray.start': 'Lancer la rich presence',
      'tray.test': 'Mode test',
      'tray.stop': 'Arrêter',
      'tray.quit': 'Quitter',
      'tray.tooltip': 'SimRail RP — {status}',
      'tray.idle': 'SimRail RP (arrêté)',
      'update.title': 'Mise à jour requise',
      'update.message': 'La version {local} n’est plus à jour. La dernière version est la {latest}. Téléchargez-la pour continuer.',
      'update.download': 'Télécharger la mise à jour',
      'update.cancel': 'Quitter',
    },
  };

  Object.freeze(translations.en);
  Object.freeze(translations.fr);
  Object.freeze(translations);

  function normalizeLocale(locale) {
    return typeof locale === 'string' && locale.toLowerCase().startsWith('fr') ? 'fr' : 'en';
  }

  function t(locale, key, vars) {
    const lang = normalizeLocale(locale);
    const keyText = typeof key === 'string' ? key : String(key);
    let text = translations[lang][keyText] ?? translations.en[keyText] ?? keyText;
    if (vars) {
      for (const [name, value] of Object.entries(vars)) {
        text = text.replaceAll(`{${name}}`, String(value));
      }
    }
    return text;
  }

  return { translations, normalizeLocale, t };
});
