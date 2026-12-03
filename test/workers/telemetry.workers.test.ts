/** @vitest-environment node */
import { describe, expect, it, vi } from 'vitest';
import { tracing } from 'cloudflare:workers';
import worker from '../../src/index';

vi.mock('cloudflare:workers', () => ({
  WorkflowEntrypoint: class {},
  tracing: {
    getActiveSpan: vi.fn(),
  },
}));

const getActiveSpan = vi.mocked(tracing.getActiveSpan);

describe('worker telemetry', () => {
  it('populates faas.trigger http on fetch', async () => {
    const setAttributes = vi.fn();
    getActiveSpan.mockReturnValue({ setAttributes } as never);

    const req = new Request('http://localhost/');
    const res = await worker.fetch(req, { FANTASY_BASE_URL: 'https://example.com' } as never);
    expect(res.status).toBe(404);

    expect(setAttributes).toHaveBeenCalledWith({ 'faas.trigger': 'http' });
  });

  it('populates faas.trigger timer on scheduled', async () => {
    const setAttributes = vi.fn();
    getActiveSpan.mockReturnValue({ setAttributes } as never);

    if (worker.scheduled) {
      await worker.scheduled({} as never, { FANTASY_BASE_URL: 'https://example.com' } as never);
    }

    expect(setAttributes).toHaveBeenCalledWith({ 'faas.trigger': 'timer' });
  });
});
