const test = require('node:test');
const assert = require('node:assert/strict');
const {
  parseVersion,
  compareVersions,
  isOutdated,
  fetchLatestVersion,
  checkVersion,
} = require('./version');

const jsonResponse = (body, ok = true) => ({
  ok,
  json: async () => body,
});

test('parseVersion accepts plain and v-prefixed numeric versions', () => {
  assert.deepEqual(parseVersion('0.0.1'), [0, 0, 1]);
  assert.deepEqual(parseVersion('v1.2.3'), [1, 2, 3]);
  assert.deepEqual(parseVersion('2'), [2]);
  assert.equal(parseVersion('1.0.0-beta'), null);
  assert.equal(parseVersion('latest'), null);
  assert.equal(parseVersion(undefined), null);
});

test('compareVersions handles different segment counts', () => {
  assert.equal(compareVersions('0.0.1', '0.0.2'), -1);
  assert.equal(compareVersions('0.0.1', '0.0.1'), 0);
  assert.equal(compareVersions('1.0', '0.9.9'), 1);
  assert.equal(compareVersions('0.0.1', 'invalid'), null);
});

test('isOutdated flags older or invalid local versions', () => {
  assert.equal(isOutdated('0.0.1', '0.0.1'), false);
  assert.equal(isOutdated('0.0.1', '0.0.2'), true);
  assert.equal(isOutdated('0.1.0', '0.0.9'), false);
  assert.equal(isOutdated('invalid', '0.0.1'), true);
  assert.equal(isOutdated('0.0.1', 'invalid'), false);
});

test('fetchLatestVersion reads { version } payloads safely', async () => {
  const fetchImpl = async () => jsonResponse({ version: 'v0.0.2' });
  assert.equal(await fetchLatestVersion('https://example.test/version.json', { fetchImpl }), '0.0.2');
  assert.equal(await fetchLatestVersion('https://example.test/version.json', {
    fetchImpl: async () => jsonResponse({ version: 'bad' }),
  }), null);
  assert.equal(await fetchLatestVersion('https://example.test/version.json', {
    fetchImpl: async () => jsonResponse({}, false),
  }), null);
  assert.equal(await fetchLatestVersion('https://example.test/version.json', {
    fetchImpl: async () => { throw new Error('offline'); },
  }), null);
});

test('checkVersion only reports outdated when remote version is valid and newer', async () => {
  const url = 'https://example.test/version.json';
  assert.deepEqual(await checkVersion({
    localVersion: '0.0.1',
    url,
    fetchImpl: async () => jsonResponse({ version: '0.0.3' }),
  }), { outdated: true, localVersion: '0.0.1', latestVersion: '0.0.3' });

  assert.deepEqual(await checkVersion({
    localVersion: '0.0.1',
    url,
    fetchImpl: async () => jsonResponse({ version: '0.0.1' }),
  }), { outdated: false, localVersion: '0.0.1', latestVersion: '0.0.1' });

  assert.deepEqual(await checkVersion({
    localVersion: '0.0.1',
    url,
    fetchImpl: async () => jsonResponse({}, false),
  }), { outdated: false, localVersion: '0.0.1', latestVersion: null });
});
