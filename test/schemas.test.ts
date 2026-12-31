import { describe, expect, it } from 'vitest';
import { Position } from '../src/types';
import {
  SQUAD_SCHEMA,
  TRANSFER_SCHEMA,
  buildLineupSchema,
  toWorkersAiJsonSchema,
  toGeminiResponseSchema,
} from '../src/ai/schemas';

describe('schemas emitters', () => {
  const sampleOwned = [
    { element: 1, position: Position.GK, xpts: 4 },
    { element: 2, position: Position.GK, xpts: 2 },
    { element: 3, position: Position.DEF, xpts: 5 },
    { element: 4, position: Position.DEF, xpts: 4 },
    { element: 5, position: Position.DEF, xpts: 3 },
    { element: 6, position: Position.DEF, xpts: 3 },
    { element: 7, position: Position.DEF, xpts: 2 },
    { element: 8, position: Position.MID, xpts: 6 },
    { element: 9, position: Position.MID, xpts: 5 },
    { element: 10, position: Position.MID, xpts: 4 },
    { element: 11, position: Position.MID, xpts: 3 },
    { element: 12, position: Position.MID, xpts: 2 },
    { element: 13, position: Position.FWD, xpts: 7 },
    { element: 14, position: Position.FWD, xpts: 5 },
    { element: 15, position: Position.FWD, xpts: 4 },
  ];

  it('toWorkersAiJsonSchema produces byte-identical schemas', () => {
    expect(toWorkersAiJsonSchema(SQUAD_SCHEMA)).toEqual(SQUAD_SCHEMA);
    const lineupSchema = buildLineupSchema(sampleOwned);
    expect(toWorkersAiJsonSchema(lineupSchema)).toEqual(lineupSchema);
    expect(toWorkersAiJsonSchema(TRANSFER_SCHEMA)).toEqual(TRANSFER_SCHEMA);
  });

  it('toGeminiResponseSchema strips additionalProperties from squad, lineup, and transfer schemas', () => {
    const squadGemini = toGeminiResponseSchema(SQUAD_SCHEMA);
    expect(squadGemini).not.toHaveProperty('additionalProperties');
    expect(squadGemini.type).toBe('object');

    const lineupSchema = buildLineupSchema(sampleOwned);
    const lineupGemini = toGeminiResponseSchema(lineupSchema);
    expect(lineupGemini).not.toHaveProperty('additionalProperties');
    expect(lineupGemini.type).toBe('object');

    const transferGemini = toGeminiResponseSchema(TRANSFER_SCHEMA);
    expect(transferGemini).not.toHaveProperty('additionalProperties');
    expect(transferGemini.type).toBe('object');
  });
});
