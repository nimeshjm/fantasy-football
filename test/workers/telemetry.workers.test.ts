import { env } from 'cloudflare:test';
import { describe, expect, it, vi } from 'vitest';
import { tracing } from 'cloudflare:workers';

vi.mock('cloudflare:workers', () => ({
  WorkflowEntrypoint: class {},
  tracing: {
    getActiveSpan: vi.fn(),
  },
}));

const getActiveSpan = vi.mocked(tracing.getActiveSpan);

describe('worker telemetry (workers pool)', () => {
  it('populates faas.trigger http on fetch', async () => {
    const setAttributes = vi.fn();
    getActiveSpan.mockReturnValue({ setAttributes } as never);

    const res = await env.WORKER_UNDER_TEST.fetch('http://worker-under-test/');
    expect(res.status).toBe(404);

    expect(setAttributes).toHaveBeenCalledWith({ 'faas.trigger': 'http' });
  });

  it('populates faas.trigger timer on scheduled', async () => {
    const setAttributes = vi.fn();
    getActiveSpan.mockReturnValue({ setAttributes } as never);

    const worker = env.WORKER_UNDER_TEST as unknown as {
      scheduled?: (controller: unknown, env: unknown) => Promise<void>;
    };
    if (worker.scheduled) {
      await worker.scheduled({}, env);
    }

    expect(setAttributes).toHaveBeenCalledWith({ 'faas.trigger': 'timer' });
  });
});
