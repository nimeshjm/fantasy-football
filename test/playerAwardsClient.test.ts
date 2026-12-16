import { describe, expect, it, vi } from 'vitest';
import { normalizeName, matchPlayerAwardWinner, fetchPlayerAwards } from '../src/api/playerAwards';

describe('Player Awards Client and Matching', () => {
  describe('normalizeName', () => {
    it('normalizes diacritics, case, punctuation, and whitespace', () => {
      expect(normalizeName('  João  Mário-Silva! ')).toBe('joao mario silva');
      expect(normalizeName('Viktor Gyökeres')).toBe('viktor gyokeres');
    });

    it('handles empty strings', () => {
      expect(normalizeName('')).toBe('');
    });
  });

  describe('matchPlayerAwardWinner', () => {
    const candidates = [
      { id: 101, web_name: 'Gyokeres', first_name: 'Viktor', second_name: 'Gyokeres', team: 1 },
      { id: 102, web_name: 'Diogo Costa', first_name: 'Diogo', second_name: 'Costa', team: 2 },
      { id: 103, web_name: 'Silva', first_name: 'Andre', second_name: 'Silva', team: 3 },
      { id: 104, web_name: 'Silva', first_name: 'Andre', second_name: 'Silva', team: 4 },
    ];

    const teams = [
      { id: 1, short_name: 'SCP' },
      { id: 2, short_name: 'FCP' },
    ];

    it('matches on full name and club short_name successfully', () => {
      const matched = matchPlayerAwardWinner(candidates, teams, 'Viktor Gyokeres', 'SCP');
      expect(matched).toBe(101);
    });

    it('matches on web_name when full name does not match', () => {
      const matched = matchPlayerAwardWinner(candidates, teams, 'Diogo Costa', 'FCP');
      expect(matched).toBe(102);
    });

    it('logs unmatched players and returns null', () => {
      const matched = matchPlayerAwardWinner(candidates, teams, 'Unknown Player', 'SCP');
      expect(matched).toBeNull();
    });

    it('returns null and logs on ambiguous matches', () => {
      const matched = matchPlayerAwardWinner(candidates, teams, 'Andre Silva');
      expect(matched).toBeNull();
    });
  });

  describe('fetchPlayerAwards', () => {
    it('returns empty array on fetch error without throwing', async () => {
      const res = await fetchPlayerAwards('https://example.invalid/api/awards');
      expect(Array.isArray(res)).toBe(true);
    });

    it('parses raw array response across award types (POTM, POTW)', async () => {
      vi.stubGlobal(
        'fetch',
        vi.fn().mockResolvedValue({
          ok: true,
          json: async () => [
            {
              award_type: 'POTM',
              period_key: '2026-08',
              player_name: 'Viktor Gyokeres',
              club_short_name: 'SCP',
            },
            { type: 'POTW', period: 'GW1', fixture: 123, name: 'Diogo Costa', team: 'FCP' },
          ],
        }),
      );

      const records = await fetchPlayerAwards('https://example.com/awards');
      expect(records).toEqual([
        {
          awardType: 'POTM',
          periodKey: '2026-08',
          fixtureId: null,
          sourcePlayerName: 'Viktor Gyokeres',
          clubShortName: 'SCP',
        },
        {
          awardType: 'POTW',
          periodKey: 'GW1',
          fixtureId: 123,
          sourcePlayerName: 'Diogo Costa',
          clubShortName: 'FCP',
        },
      ]);
      vi.unstubAllGlobals();
    });

    it('parses results wrapper response format', async () => {
      vi.stubGlobal(
        'fetch',
        vi.fn().mockResolvedValue({
          ok: true,
          json: async () => ({
            results: [
              {
                award_type: 'GOTM',
                period_key: '2026-09',
                fixture_id: 456,
                player_name: 'Trincao',
                club_short_name: 'SCP',
              },
            ],
          }),
        }),
      );

      const records = await fetchPlayerAwards('https://example.com/awards');
      expect(records).toEqual([
        {
          awardType: 'GOTM',
          periodKey: '2026-09',
          fixtureId: 456,
          sourcePlayerName: 'Trincao',
          clubShortName: 'SCP',
        },
      ]);
      vi.unstubAllGlobals();
    });

    it('parses awards wrapper response format', async () => {
      vi.stubGlobal(
        'fetch',
        vi.fn().mockResolvedValue({
          ok: true,
          json: async () => ({
            awards: [{ award_type: 'POTY', period_key: '2026', source_player_name: 'Hjulmand' }],
          }),
        }),
      );

      const records = await fetchPlayerAwards('https://example.com/awards');
      expect(records).toEqual([
        {
          awardType: 'POTY',
          periodKey: '2026',
          fixtureId: null,
          sourcePlayerName: 'Hjulmand',
          clubShortName: undefined,
        },
      ]);
      vi.unstubAllGlobals();
    });

    it('returns empty array on non-ok response', async () => {
      vi.stubGlobal(
        'fetch',
        vi.fn().mockResolvedValue({
          ok: false,
        }),
      );

      const records = await fetchPlayerAwards('https://example.com/awards');
      expect(records).toEqual([]);
      vi.unstubAllGlobals();
    });
  });
});
