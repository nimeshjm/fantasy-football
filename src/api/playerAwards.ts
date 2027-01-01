/**
 * API client for fetching player awards (POTM, POTW, etc.) from confirmed sources,
 * and player matching helpers using normalized name plus club short_name.
 *
 * All network fetching methods must be strictly non-throwing, returning empty
 * arrays or null on failure.
 */

import { ESPN_USER_AGENT } from './espn';
import { reportError } from '../telemetry';

export interface PlayerAwardRecord {
  elementId?: number;
  awardType: string;
  periodKey: string;
  fixtureId: number | null;
  sourcePlayerName: string;
  clubShortName?: string;
}

/**
 * Normalizes a player name for matching: lowercases, strips diacritics and punctuation,
 * and collapses whitespace.
 */
export function normalizeName(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Matches an external player award winner (name + club short_name) against a list
 * of candidate elements. Logs unmatched players and returns element.id or null.
 */
export function matchPlayerAwardWinner(
  candidates: readonly {
    id: number;
    web_name: string;
    first_name?: string;
    second_name?: string;
    team: number;
  }[],
  teams: readonly {
    id: number;
    short_name: string;
  }[],
  playerName: string,
  clubShortName?: string,
): number | null {
  const targetName = normalizeName(playerName);
  if (!targetName) return null;

  let filtered = candidates;
  if (clubShortName) {
    const targetTeam = teams.find(
      (t) => normalizeName(t.short_name) === normalizeName(clubShortName),
    );
    if (targetTeam) {
      filtered = candidates.filter((c) => c.team === targetTeam.id);
    }
  }

  const fullNameMatches = filtered.filter(
    (c) =>
      c.first_name &&
      c.second_name &&
      normalizeName(`${c.first_name} ${c.second_name}`) === targetName,
  );
  if (fullNameMatches.length === 1) return fullNameMatches[0]!.id;
  if (fullNameMatches.length > 1) {
    reportError({
      slug: 'player-award-ambiguous-match',
      err: new Error(
        `Ambiguous player award match for "${playerName}" (${clubShortName ?? 'no club'})`,
      ),
      attrs: { playerName, clubShortName: clubShortName ?? '' },
    });
    return null;
  }

  const webNameMatches = filtered.filter((c) => normalizeName(c.web_name) === targetName);
  if (webNameMatches.length === 1) return webNameMatches[0]!.id;
  if (webNameMatches.length > 1) {
    reportError({
      slug: 'player-award-ambiguous-match',
      err: new Error(
        `Ambiguous player award match on web_name for "${playerName}" (${clubShortName ?? 'no club'})`,
      ),
      attrs: { playerName, clubShortName: clubShortName ?? '' },
    });
    return null;
  }

  reportError({
    slug: 'player-award-unmatched',
    err: new Error(`Unmatched player award for "${playerName}" (${clubShortName ?? 'no club'})`),
    attrs: { playerName, clubShortName: clubShortName ?? '' },
  });
  return null;
}

/**
 * Fetches player awards for a given fixture, gameweek, or month.
 * Guaranteed never to throw; returns an empty array on any failure or missing data.
 */
export async function fetchPlayerAwards(endpointUrl: string): Promise<PlayerAwardRecord[]> {
  try {
    const res = await fetch(endpointUrl, {
      headers: {
        'User-Agent': ESPN_USER_AGENT,
        Accept: 'application/json',
      },
      signal: AbortSignal.timeout(20_000),
    });
    if (!res.ok) {
      return [];
    }
    const data = (await res.json()) as Record<string, unknown> | unknown[];

    // Handle standard response wrapper or raw array/object
    let rawItems: unknown[] = [];
    if (Array.isArray(data)) {
      rawItems = data;
    } else if ('results' in data && Array.isArray((data as { results: unknown }).results)) {
      rawItems = (data as { results: unknown[] }).results;
    } else if ('awards' in data && Array.isArray((data as { awards: unknown }).awards)) {
      rawItems = (data as { awards: unknown[] }).awards;
    }

    const records: PlayerAwardRecord[] = [];
    for (const item of rawItems) {
      if (!item || typeof item !== 'object') continue;
      const rec = item as Record<string, unknown>;
      const awardType = String(rec['award_type'] ?? rec['type'] ?? 'POTW');
      const periodKey = String(rec['period_key'] ?? rec['period'] ?? '');
      const fixtureId =
        typeof rec['fixture_id'] === 'number'
          ? rec['fixture_id']
          : typeof rec['fixture'] === 'number'
            ? rec['fixture']
            : null;
      const sourcePlayerName = String(
        rec['player_name'] ?? rec['name'] ?? rec['source_player_name'] ?? '',
      );
      const clubShortName =
        typeof rec['club_short_name'] === 'string'
          ? rec['club_short_name']
          : typeof rec['team'] === 'string'
            ? rec['team']
            : undefined;

      if (!sourcePlayerName) continue;

      records.push({
        awardType,
        periodKey,
        fixtureId,
        sourcePlayerName,
        clubShortName,
      });
    }

    return records;
  } catch (err) {
    reportError({
      slug: 'player-awards-fetch-error',
      err: err instanceof Error ? err : new Error(String(err)),
      attrs: { endpointUrl },
    });
    return [];
  }
}
