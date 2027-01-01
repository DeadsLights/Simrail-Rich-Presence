const test = require('node:test');
const assert = require('node:assert/strict');
const { translations, t, normalizeLocale } = require('./i18n');
const { createActivity, createTestPost, findOnServer, findSteamId, isTestMode } = require('./simrail');

test('test mode requires an explicit flag', () => {
  assert.equal(isTestMode('1'), true);
  assert.equal(isTestMode('0'), false);
});

test('test post picks a station and states that the position is fictional', () => {
  const post = createTestPost(() => 0);

  assert.equal(post.station, 'Warszawa Wschodnia');
  assert.equal(post.details, 'Dispatcher at Warszawa Wschodnia');
  assert.equal(post.server, 'test');
  assert.match(post.state, /Fictional position/);
});

test('test post can pick another station randomly', () => {
  const post = createTestPost(() => 0.99);

  assert.equal(post.details, 'Dispatcher at Warszawa Zachodnia');
});

test('activity defines images, hover texts, button and start timestamp', () => {
  const startedAt = 1_800_000_000_000;
  const activity = createActivity({
    details: 'Dispatcher at Test Station',
    station: 'Test Station',
    state: 'Server test',
  }, startedAt);

  assert.equal(activity.largeImageKey, 'simrail_large');
  assert.equal(activity.largeImageText, 'Test Station');
  assert.equal(activity.smallImageKey, 'simrail_small');
  assert.equal(activity.smallImageText, 'Simrail FR/CH/BE');
  assert.equal(activity.smallImageUrl, 'https://discord.gg/simrailfr');
  assert.equal('largeImageUrl' in activity, false);
  assert.deepEqual(activity.buttons, [
    { label: 'I want this!', url: 'https://simrail-rp.wispbyte.org/' },
  ]);
  assert.equal(activity.startTimestamp, startedAt);
});

test('small image hover text and Discord link stay fixed across locales and input lengths', () => {
  const longText = 'x'.repeat(500);
  const activity = createActivity({ details: longText, state: longText }, 1234, 'fr');
  assert.equal(activity.details.length, 128);
  assert.equal(activity.state.length, 128);
  assert.equal(activity.largeImageText.length, 128);
  assert.equal(activity.smallImageText, 'Simrail FR/CH/BE');
  assert.equal(activity.smallImageUrl, 'https://discord.gg/simrailfr');
  assert.doesNotThrow(() => createActivity({}, 0));
});

test('English is the default language and French is available for UI and Rich Presence', () => {
  assert.equal(normalizeLocale(undefined), 'en');
  assert.equal(normalizeLocale('fr-FR'), 'fr');
  assert.equal(t('en', 'rp.dispatcherAt', { station: 'Katowice' }), 'Dispatcher at Katowice');
  assert.equal(t('fr', 'rp.dispatcherAt', { station: 'Katowice' }), 'Aiguilleur à Katowice');
  assert.equal(t('fr', 'ui.start'), '🎮 Lancer la rich presence');
  assert.equal(t('fr', 'rp.smallImageText'), 'Simrail FR/CH/BE');
  assert.equal(createTestPost(() => 0, 'fr').details, 'Aiguilleur à Warszawa Wschodnia');
  assert.equal(t('fr', 'missing.key'), 'missing.key');
});

test('translation dictionaries are immutable to prevent DOM content tampering', () => {
  assert.equal(Object.isFrozen(translations), true);
  assert.equal(Object.isFrozen(translations.en), true);
  assert.equal(Object.isFrozen(translations.fr), true);
});

test('English and French dictionaries expose the same keys', () => {
  assert.deepEqual(Object.keys(translations.fr).sort(), Object.keys(translations.en).sort());
});

test('GUI status messages describe rich presence, not a background process or terminal shortcuts', () => {
  for (const lang of ['en', 'fr']) {
    assert.doesNotMatch(t(lang, 'status.starting'), /SimRail/i);
    assert.doesNotMatch(t(lang, 'status.stopping'), /SimRail/i);
    assert.doesNotMatch(t(lang, 'status.stopped'), /code/i);
    assert.doesNotMatch(t(lang, 'status.fatalError'), /process/i);
    assert.doesNotMatch(t(lang, 'status.alreadyRunning'), /SimRail/i);
    assert.doesNotMatch(t(lang, 'ui.statusInitial'), /closed|fermée/i);
    assert.match(t(lang, 'status.cliStarted'), /Ctrl\+C/);
    assert.match(t(lang, 'ui.footnote'), /tray|barre des tâches/i);
  }
});

test('findOnServer rejects server codes with query injection characters before fetching', async (ctx) => {
  let calls = 0;
  ctx.mock.method(globalThis, 'fetch', async () => {
    calls += 1;
    throw new Error('unexpected network call');
  });
  assert.equal(await findOnServer('FR1&serverCode=evil', '76561198000000000'), null);
  assert.equal(await findOnServer('https://evil.example/', '76561198000000000'), null);
  assert.equal(await findOnServer('', '76561198000000000'), null);
  assert.equal(calls, 0);
});

test('findOnServer encodes server codes in query strings', async (ctx) => {
  const urls = [];
  ctx.mock.method(globalThis, 'fetch', async (url) => {
    urls.push(String(url));
    return new Response(JSON.stringify({ data: [] }), {
      status: 200,
      headers: { 'content-type': 'application/json' },
    });
  });
  assert.equal(await findOnServer('test-1', '76561198000000000'), null);
  assert.deepEqual(urls, [
    'https://panel.simrail.eu:8084/stations-open?serverCode=test-1',
    'https://panel.simrail.eu:8084/trains-open?serverCode=test-1',
  ]);
});

test('fetching rejects oversized bodies and non-SteamID64 XML values', async (ctx) => {
  let calls = 0;
  ctx.mock.method(globalThis, 'fetch', async (url) => {
    calls += 1;
    assert.ok(String(url).startsWith('https://'));
    if (String(url).includes('steamcommunity.com')) {
      return new Response('<response><steamID64>123</steamID64></response>', {
        status: 200,
        headers: { 'content-type': 'text/xml' },
      });
    }
    return new Response('{}', {
      status: 200,
      headers: { 'content-length': String(50 * 1024 * 1024) },
    });
  });
  await assert.rejects(() => findSteamId('bad vanity!!'), /Steam profile not found/);
  assert.equal(calls, 0);
  await assert.rejects(() => findSteamId('validvanity'), /Steam profile not found/);
  assert.equal(calls, 1);
  await assert.rejects(() => findOnServer('FR1', '76561198000000000'), /HTTP 413/);
});
