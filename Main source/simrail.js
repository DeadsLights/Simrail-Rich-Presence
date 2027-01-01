const { execFile } = require('node:child_process');
const path = require('node:path');
const { promisify } = require('node:util');
const { Client } = require('@xhayper/discord-rpc');
const { CLIENT_ID } = require('./config');
const { t, normalizeLocale } = require('./i18n');

const execFileAsync = promisify(execFile);
const IMAGE_LARGE = 'simrail_large';
const IMAGE_SMALL = 'simrail_small';
const SMALL_IMAGE_URL = 'https://discord.gg/simrailfr';
const BUTTON_URL = 'https://simrail-rp.wispbyte.org/';
const TEST_STATIONS = [
  'Warszawa Wschodnia',
  'Kraków Główny',
  'Katowice',
  'Gdynia Główna',
  'Łódź Fabryczna',
  'Warszawa Zachodnia',
];

const API = 'https://panel.simrail.eu:8084/';
const POLL_INTERVAL = 30_000;
const REQUEST_TIMEOUT = 8_000;
const CACHE_TTL = 5 * 60_000;
const MAX_RESPONSE_BYTES = 2 * 1024 * 1024;
const MAX_SERVERS = 64;
const SERVER_BATCH_SIZE = 4;
const SERVER_CODE_PATTERN = /^[a-z0-9_-]{1,32}$/i;
const STEAM_ID_PATTERN = /^7656119\d{10}$/;

let steamIdCache;
let serversCache;

function isValidServerCode(value) {
  return typeof value === 'string' && SERVER_CODE_PATTERN.test(value);
}

async function fetchUrl(url, locale, signal) {
  if (!String(url).startsWith('https://')) {
    throw new Error(t(locale, 'error.http', { status: 0, url }));
  }
  const abort = signal
    ? AbortSignal.any([AbortSignal.timeout(REQUEST_TIMEOUT), signal])
    : AbortSignal.timeout(REQUEST_TIMEOUT);
  const response = await fetch(url, { signal: abort, redirect: 'follow' });
  if (!response.ok || (response.url && !response.url.startsWith('https://'))) {
    throw new Error(t(locale, 'error.http', { status: response.status, url }));
  }
  return response;
}

async function readBodyText(response, locale) {
  const maxBytes = MAX_RESPONSE_BYTES;
  const declared = Number(response.headers?.get?.('content-length'));
  if (Number.isFinite(declared) && declared > maxBytes) {
    throw new Error(t(locale, 'error.http', { status: 413, url: response.url || API }));
  }
  if (!response.body || typeof response.body.getReader !== 'function') {
    const text = await response.text();
    if (text.length > maxBytes) {
      throw new Error(t(locale, 'error.http', { status: 413, url: response.url || API }));
    }
    return text;
  }
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let text = '';
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel().catch(() => {});
        throw new Error(t(locale, 'error.http', { status: 413, url: response.url || API }));
      }
      // Decode incrementally to avoid keeping both all raw chunks and a full copy in memory.
      text += decoder.decode(value, { stream: true });
    }
  } finally {
    reader.releaseLock();
  }
  return text + decoder.decode();
}

const api = async (apiPath, locale = 'en', signal) => {
  const url = API + apiPath;
  const text = await readBodyText(await fetchUrl(url, locale, signal), locale);
  try {
    return JSON.parse(text)?.data;
  } catch {
    throw new Error(t(locale, 'error.http', { status: 502, url }));
  }
};

function isTestMode(testFlag = process.env.SIMRAIL_TEST_MODE) {
  return testFlag === '1';
}

function createTestPost(random = Math.random, locale = 'en') {
  const index = Math.floor(Number(random()) * TEST_STATIONS.length);
  const station = TEST_STATIONS[Math.min(TEST_STATIONS.length - 1, Math.max(0, index))];
  return {
    server: 'test',
    station,
    details: t(locale, 'rp.dispatcherAt', { station }),
    state: t(locale, 'rp.fictionalPosition'),
  };
}

function createActivity(post, startedAt, locale = 'en') {
  const details = String(post?.details ?? '').slice(0, 128);
  const state = String(post?.state ?? '').slice(0, 128);
  const largeText = String(post?.station || details).slice(0, 128);
  return {
    details,
    state,
    startTimestamp: startedAt,
    largeImageKey: IMAGE_LARGE,
    largeImageText: largeText,
    smallImageKey: IMAGE_SMALL,
    smallImageText: t(locale, 'rp.smallImageText'),
    smallImageUrl: SMALL_IMAGE_URL,
    buttons: [{ label: t(locale, 'rp.buttonLabel'), url: BUTTON_URL }],
  };
}

async function findSteamId(input = '', locale = 'en', signal) {
  const raw = String(input || '').trim().replace(/\/+$/, '').slice(0, 256);
  if (raw) {
    const direct = raw.match(/7656119\d{10}/);
    if (direct && STEAM_ID_PATTERN.test(direct[0])) return direct[0];
    const segment = raw.split('/').pop() || '';
    if (!/^[a-z0-9_.-]{1,64}$/i.test(segment)) {
      throw new Error(t(locale, 'error.steamProfileNotFound'));
    }
    const name = encodeURIComponent(segment);
    const xml = await readBodyText(
      await fetchUrl(`https://steamcommunity.com/id/${name}/?xml=1`, locale, signal),
      locale,
    );
    const match = xml.match(/<steamID64>(7656119\d{10})<\/steamID64>/);
    if (!match) throw new Error(t(locale, 'error.steamProfileNotFound'));
    return match[1];
  }
  if (steamIdCache && Date.now() < steamIdCache.expires) return steamIdCache.value;
  const systemRoot = process.env.SystemRoot || 'C:\\Windows';
  const regExe = path.join(systemRoot, 'System32', 'reg.exe');
  const { stdout } = await execFileAsync(regExe, [
    'query', 'HKCU\\Software\\Valve\\Steam\\ActiveProcess', '/v', 'ActiveUser',
  ], { encoding: 'utf8', timeout: REQUEST_TIMEOUT, maxBuffer: 64 * 1024, windowsHide: true });
  const hex = String(stdout).slice(0, 8192).match(/0x[0-9a-f]{1,16}/i)?.[0] ?? '0x0';
  const account = BigInt(hex);
  if (!account) throw new Error(t(locale, 'error.steamNotConnected'));
  steamIdCache = { value: String(76561197960265728n + account), expires: Date.now() + CACHE_TTL };
  return steamIdCache.value;
}

async function findOnServer(server, steamId, locale = 'en', signal) {
  const serverCode = String(server ?? '');
  if (!isValidServerCode(serverCode)) return null;
  const encodedServer = encodeURIComponent(serverCode);
  const [stationsResult, trainsResult] = await Promise.allSettled([
    api(`stations-open?serverCode=${encodedServer}`, locale, signal),
    api(`trains-open?serverCode=${encodedServer}`, locale, signal),
  ]);
  if (stationsResult.status === 'rejected' && trainsResult.status === 'rejected') {
    throw stationsResult.reason;
  }
  const stations = stationsResult.status === 'fulfilled' && Array.isArray(stationsResult.value)
    ? stationsResult.value
    : [];
  const station = stations.find((s) =>
    Array.isArray(s?.DispatchedBy) && s.DispatchedBy.some((d) => String(d?.SteamId) === steamId));
  const serverUpper = serverCode.toUpperCase();
  if (station) {
    const stationName = String(station.Name ?? serverUpper);
    return {
      server: serverCode,
      station: stationName,
      details: t(locale, 'rp.dispatcherAt', { station: stationName }),
      state: t(locale, 'rp.server', { server: serverUpper }),
    };
  }
  const trains = trainsResult.status === 'fulfilled' && Array.isArray(trainsResult.value)
    ? trainsResult.value
    : [];
  const train = trains.find((item) => String(item?.TrainData?.ControlledBySteamID) === steamId);
  if (!train) return null;
  return {
    server: serverCode,
    details: t(locale, 'rp.driver', {
      train: String(train.TrainName ?? ''),
      number: String(train.TrainNoLocal ?? ''),
    }),
    state: t(locale, 'rp.route', {
      start: String(train.StartStation ?? ''),
      end: String(train.EndStation ?? ''),
      server: serverUpper,
    }),
  };
}

async function activeServers(locale = 'en', signal) {
  if (serversCache && Date.now() < serversCache.expires) return serversCache.codes;
  const data = await api('servers-open', locale, signal);
  const list = Array.isArray(data) ? data : [];
  const codes = list
    .filter((s) => s && s.IsActive && isValidServerCode(s.ServerCode))
    .map((s) => s.ServerCode)
    .slice(0, MAX_SERVERS);
  serversCache = { codes, expires: Date.now() + CACHE_TTL };
  return codes;
}

async function findPost(steamId, lastServer, locale = 'en', signal) {
  if (lastServer) {
    const post = await findOnServer(lastServer, steamId, locale, signal);
    if (post) return post;
  }
  const servers = await activeServers(locale, signal);
  let firstError;
  for (let i = 0; i < servers.length; i += SERVER_BATCH_SIZE) {
    const results = await Promise.allSettled(
      servers.slice(i, i + SERVER_BATCH_SIZE).map((s) => findOnServer(s, steamId, locale, signal)),
    );
    const post = results.find((r) => r.value)?.value;
    if (post) return post;
    firstError ??= results.find((r) => r.status === 'rejected')?.reason;
  }
  if (firstError) throw firstError;
  return null;
}

function startSession({
  getLocale = () => 'en',
  onStatus = () => {},
  testMode = false,
  steamIdInput = '',
  pollInterval = POLL_INTERVAL,
  cli = false,
} = {}) {
  const localeOf = () => normalizeLocale(getLocale());
  const controller = new AbortController();
  const startedAt = Date.now();
  let rpc;
  let lastServer;
  let lastMessage;
  let wake;
  let stopped = false;

  function emit(status, key, vars) {
    const message = t(localeOf(), key, vars);
    if (status === 'running' && message === lastMessage) return;
    lastMessage = status === 'running' ? message : undefined;
    onStatus(status, key, vars, message);
  }

  function wait() {
    return new Promise((resolve) => {
      const timer = setTimeout(() => { wake = undefined; resolve(); }, pollInterval);
      wake = () => { clearTimeout(timer); wake = undefined; resolve(); };
    });
  }

  const loop = (async () => {
    const testPost = testMode ? createTestPost(Math.random, localeOf()) : null;
    // Terminal-only hints (Ctrl+C) must never appear in the desktop GUI.
    if (cli) emit('running', testMode ? 'status.cliTestStarted' : 'status.cliStarted');
    while (!stopped) {
      const currentLocale = localeOf();
      try {
        if (!rpc?.isConnected) {
          rpc?.destroy().catch(() => {});
          rpc = new Client({ clientId: CLIENT_ID });
          await rpc.login();
        }
        if (stopped) break;
        const post = testPost
          ? {
              ...testPost,
              details: t(currentLocale, 'rp.dispatcherAt', { station: testPost.station }),
              state: t(currentLocale, 'rp.fictionalPosition'),
            }
          : await findPost(
              await findSteamId(steamIdInput, currentLocale, controller.signal),
              lastServer,
              currentLocale,
              controller.signal,
            );
        if (stopped) break;
        if (post) {
          lastServer = post.server;
          await rpc.user.setActivity(createActivity(post, startedAt, currentLocale));
          emit('running', 'status.postActive', { details: post.details, state: post.state });
        } else {
          await rpc.user.clearActivity();
          lastServer = undefined;
          emit('running', 'status.noPost');
        }
      } catch (error) {
        if (stopped) break;
        emit('error', 'status.errorRetry', { message: error.message || String(error) });
      }
      if (stopped) break;
      await wait();
    }
  })();

  return {
    done: loop,
    setLocale() {
      lastMessage = undefined;
      wake?.();
    },
    async stop() {
      stopped = true;
      controller.abort();
      wake?.();
      await loop;
      try { await rpc?.user?.clearActivity(); } catch { /* ignore */ }
      try {
        await Promise.race([
          rpc?.destroy(),
          new Promise((resolve) => setTimeout(resolve, 1000)),
        ]);
      } catch { /* ignore */ }
    },
  };
}

async function run() {
  const session = startSession({
    testMode: isTestMode(),
    steamIdInput: process.argv[2] || '',
    getLocale: () => process.env.SIMRAIL_LANG,
    cli: true,
    onStatus: (_status, _key, _vars, message) => console.log(message),
  });
  const shutdown = () => session.stop().finally(() => process.exit(0));
  process.once('SIGINT', shutdown);
  process.once('SIGTERM', shutdown);
  await session.done;
}

module.exports = {
  createActivity,
  createTestPost,
  findOnServer,
  findPost,
  findSteamId,
  isTestMode,
  startSession,
};

if (require.main === module) run();
