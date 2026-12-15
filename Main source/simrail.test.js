const test = require('node:test');
const assert = require('node:assert/strict');
const { creerActivite, creerPosteTest, estModeTest } = require('./simrail');

test('le mode test nécessite un indicateur explicite', () => {
  assert.equal(estModeTest('1'), true);
  assert.equal(estModeTest('0'), false);
});

test('le poste de test choisit une gare et indique que la position est fictive', () => {
  const poste = creerPosteTest(() => 0);

  assert.equal(poste.station, 'Warszawa Wschodnia');
  assert.equal(poste.details, 'Aiguilleur à Warszawa Wschodnia');
  assert.equal(poste.serveur, 'test');
  assert.match(poste.state, /Position fictive/);
});

test('le poste de test peut choisir une autre gare aléatoirement', () => {
  const poste = creerPosteTest(() => 0.99);

  assert.equal(poste.details, 'Aiguilleur à Siedlce');
});

test('l’activité définit les images, leurs textes au survol, le bouton et l’heure', () => {
  const debut = 1_800_000_000_000;
  const activite = creerActivite({
    details: 'Aiguilleur à Gare de test',
    station: 'Gare de test',
    state: 'Serveur test',
  }, debut);

  assert.equal(activite.largeImageKey, 'simrail_large');
  assert.equal(activite.largeImageText, 'Gare de test');
  assert.equal(activite.smallImageKey, 'simrail_small');
  assert.equal(activite.smallImageText, 'simrail');
  assert.equal('largeImageUrl' in activite, false);
  assert.equal('smallImageUrl' in activite, false);
  assert.deepEqual(activite.buttons, [
    { label: 'GitHub', url: 'https://github.com/DeadsLights' },
  ]);
  assert.equal(activite.startTimestamp, debut);
});
