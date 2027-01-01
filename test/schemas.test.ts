import { describe, expect, it } from 'vitest';
import { Position } from '../src/types';
import {
  SQUAD_SCHEMA,
  TRANSFER_SCHEMA,
  buildLineupSchema,
  toWorkersAiJsonSchema,
  toGeminiResponseSchema,
  LlmSchemaNode,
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

  it('toWorkersAiJsonSchema produces byte-identical clones without returning reference', () => {
    const squadWorkers = toWorkersAiJsonSchema(SQUAD_SCHEMA);
    expect(squadWorkers).not.toBe(SQUAD_SCHEMA);
    expect(squadWorkers).toEqual(SQUAD_SCHEMA);

    const lineupSchema = buildLineupSchema(sampleOwned);
    const lineupWorkers = toWorkersAiJsonSchema(lineupSchema);
    expect(lineupWorkers).not.toBe(lineupSchema);
    expect(lineupWorkers).toEqual(lineupSchema);

    const transferWorkers = toWorkersAiJsonSchema(TRANSFER_SCHEMA);
    expect(transferWorkers).not.toBe(TRANSFER_SCHEMA);
    expect(transferWorkers).toEqual(TRANSFER_SCHEMA);
  });

  function assertGeminiSchemaRecursive(node: unknown) {
    expect(node).toBeTypeOf('object');
    expect(node).not.toBeNull();
    const obj = node as Record<string, unknown>;
    expect(obj).not.toHaveProperty('additionalProperties');
    expect(obj).not.toHaveProperty('maxLength');
    expect(obj).not.toHaveProperty('enum');

    if (typeof obj.type === 'string') {
      expect(obj.type).toBe(obj.type.toUpperCase());
    }

    if (obj.properties && typeof obj.properties === 'object') {
      for (const child of Object.values(obj.properties as Record<string, unknown>)) {
        assertGeminiSchemaRecursive(child);
      }
    }
    if (obj.items && typeof obj.items === 'object') {
      assertGeminiSchemaRecursive(obj.items);
    }
  }

  it('toGeminiResponseSchema strips additionalProperties, maxLength, and enums recursively with uppercase types', () => {
    const schemas = [SQUAD_SCHEMA, buildLineupSchema(sampleOwned), TRANSFER_SCHEMA];

    for (const schema of schemas) {
      const gemini = toGeminiResponseSchema(schema);
      assertGeminiSchemaRecursive(gemini);
      expect(gemini.type).toBe('OBJECT');
    }
  });

  it('toGeminiResponseSchema preserves structural constraints (minItems, maxItems, minimum, maximum)', () => {
    const lineupSchema = buildLineupSchema(sampleOwned);
    const lineupGemini = toGeminiResponseSchema(lineupSchema) as any;

    expect(lineupGemini.properties.gk.minItems).toBe(1);
    expect(lineupGemini.properties.gk.maxItems).toBe(1);
    expect(lineupGemini.properties.gk.type).toBe('ARRAY');
    expect(lineupGemini.properties.gk.items.type).toBe('INTEGER');

    expect(lineupGemini.properties.captain.minimum).toBe(0);
    expect(lineupGemini.properties.captain.maximum).toBe(10);
    expect(lineupGemini.properties.captain.type).toBe('INTEGER');
  });

  it('handles synthetic nested schema correctly in toGeminiResponseSchema', () => {
    const nested: LlmSchemaNode = {
      type: 'object',
      properties: {
        nestedObj: {
          type: 'object',
          properties: {
            innerStr: { type: 'string', maxLength: 100 },
          },
          required: ['innerStr'],
          additionalProperties: false,
        },
      },
      required: ['nestedObj'],
      additionalProperties: false,
    };

    const res = toGeminiResponseSchema(nested) as any;
    assertGeminiSchemaRecursive(res);
    expect(res.type).toBe('OBJECT');
    expect(res.properties.nestedObj.type).toBe('OBJECT');
    expect(res.properties.nestedObj.properties.innerStr.type).toBe('STRING');
    expect(res.properties.nestedObj.properties.innerStr).not.toHaveProperty('maxLength');
  });
});
