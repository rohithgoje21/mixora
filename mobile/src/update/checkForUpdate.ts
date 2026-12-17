import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';

import { RELEASES_API_URL, RELEASES_PAGE_URL } from '@/src/constants/links';

// Mixora is installed from GitHub Releases, not a store, so nothing tells
// people a new version exists. This asks GitHub's public API (no account,
// no user data sent) at most once a day.

const KEY = 'mixora:update-check';
const CHECK_EVERY_MS = 24 * 60 * 60 * 1000;
const TIMEOUT_MS = 10_000;

export type AvailableUpdate = {
  version: string; // e.g. "2.0.1"
  pageUrl: string; // the release page, which lists both APKs
};

type Stored = {
  checkedAt: number;
  latest: AvailableUpdate | null;
  dismissedVersion: string | null;
};

export function currentVersion(): string {
  return Constants.expoConfig?.version ?? '0.0.0';
}

/** -1, 0 or 1. "v2.0.10" > "2.0.9"; missing parts count as 0. */
export function compareVersions(a: string, b: string): number {
  const parse = (v: string) =>
    v.replace(/^v/i, '').split(/[.-]/).slice(0, 3).map((part) => parseInt(part, 10) || 0);
  const [pa, pb] = [parse(a), parse(b)];
  for (let i = 0; i < 3; i++) {
    const diff = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (diff !== 0) return diff > 0 ? 1 : -1;
  }
  return 0;
}

async function readStored(): Promise<Stored> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    if (raw) return JSON.parse(raw) as Stored;
  } catch {
    // corrupt value: start over
  }
  return { checkedAt: 0, latest: null, dismissedVersion: null };
}

async function writeStored(stored: Stored): Promise<void> {
  await AsyncStorage.setItem(KEY, JSON.stringify(stored));
}

/** The newest published release, or null. Throws when GitHub can't be reached. */
async function fetchLatestRelease(): Promise<AvailableUpdate | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const response = await fetch(RELEASES_API_URL, {
      headers: { Accept: 'application/vnd.github+json' },
      signal: controller.signal,
    });
    if (response.status === 404) return null; // no release published yet
    if (!response.ok) throw new Error(`GitHub answered ${response.status}`);
    const body = (await response.json()) as { tag_name?: string; html_url?: string };
    if (!body.tag_name) return null;
    return {
      version: body.tag_name.replace(/^v/i, ''),
      pageUrl: body.html_url || RELEASES_PAGE_URL,
    };
  } finally {
    clearTimeout(timer);
  }
}

function newerThanInstalled(latest: AvailableUpdate | null): AvailableUpdate | null {
  return latest && compareVersions(latest.version, currentVersion()) > 0 ? latest : null;
}

/**
 * For the banner: a newer version the user hasn't dismissed, or null.
 * Asks GitHub at most once a day and never throws.
 */
export async function getUpdateForBanner(): Promise<AvailableUpdate | null> {
  const stored = await readStored();
  let latest = stored.latest;
  if (Date.now() - stored.checkedAt > CHECK_EVERY_MS) {
    try {
      latest = await fetchLatestRelease();
      await writeStored({ ...stored, checkedAt: Date.now(), latest });
    } catch {
      // offline or GitHub unreachable: try again next time the app opens
    }
  }
  const update = newerThanInstalled(latest);
  return update && update.version !== stored.dismissedVersion ? update : null;
}

/** For the Settings button: always asks GitHub. Throws when it can't be reached. */
export async function checkForUpdateNow(): Promise<AvailableUpdate | null> {
  const latest = await fetchLatestRelease();
  const stored = await readStored();
  await writeStored({ ...stored, checkedAt: Date.now(), latest });
  return newerThanInstalled(latest);
}

/** "Not now" on the banner: don't show this version again. */
export async function dismissUpdate(version: string): Promise<void> {
  const stored = await readStored();
  await writeStored({ ...stored, dismissedVersion: version });
}
