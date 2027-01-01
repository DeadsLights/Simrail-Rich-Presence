'use strict';

const VERSION_PATTERN = /^\d+(?:\.\d+){0,3}$/;
const MAX_VERSION_BYTES = 64 * 1024;

function parseVersion(value) {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim().replace(/^v/i, '');
  if (!VERSION_PATTERN.test(trimmed)) return null;
  return trimmed.split('.').map(Number);
}

function normalizeVersion(value) {
  return String(value).trim().replace(/^v/i, '');
}

function compareVersions(a, b) {
  const left = parseVersion(a);
  const right = parseVersion(b);
  if (!left || !right) return null;
  const length = Math.max(left.length, right.length);
  for (let i = 0; i < length; i += 1) {
    const diff = (left[i] ?? 0) - (right[i] ?? 0);
    if (diff !== 0) return diff < 0 ? -1 : 1;
  }
  return 0;
}

function isOutdated(localVersion, latestVersion) {
  if (!parseVersion(localVersion)) return true;
  const comparison = compareVersions(localVersion, latestVersion);
  return comparison === null ? false : comparison < 0;
}

async function fetchLatestVersion(url, { fetchImpl = globalThis.fetch, timeoutMs = 5000 } = {}) {
  if (typeof fetchImpl !== 'function') return null;
  if (typeof url !== 'string' || !url.startsWith('https://')) return null;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetchImpl(url, {
      signal: controller.signal,
      cache: 'no-store',
      redirect: 'follow',
      headers: { Accept: 'application/json' },
    });
    if (!response.ok) return null;
    if (response.url && !String(response.url).startsWith('https://')) return null;
    const contentLength = Number(response.headers?.get?.('content-length'));
    if (Number.isFinite(contentLength) && contentLength > MAX_VERSION_BYTES) return null;
    let payload;
    try {
      if (typeof response.text === 'function') {
        const text = await response.text();
        if (text.length > MAX_VERSION_BYTES) return null;
        payload = JSON.parse(text);
      } else {
        payload = await response.json();
      }
    } catch {
      return null;
    }
    const candidate = typeof payload === 'string' ? payload : payload?.version;
    if (!parseVersion(candidate)) return null;
    return normalizeVersion(candidate);
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function checkVersion({ localVersion, url, fetchImpl, timeoutMs } = {}) {
  const latestVersion = await fetchLatestVersion(url, { fetchImpl, timeoutMs });
  return {
    outdated: latestVersion === null ? false : isOutdated(localVersion, latestVersion),
    localVersion,
    latestVersion,
  };
}

module.exports = {
  parseVersion,
  compareVersions,
  isOutdated,
  fetchLatestVersion,
  checkVersion,
};
