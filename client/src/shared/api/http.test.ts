import { HttpResponse, http } from 'msw';
import { describe, expect, it } from 'vitest';
import { server } from '@/test/server';
import { ApiError, request } from './http';

describe('request', () => {
  it('parses a successful JSON response', async () => {
    server.use(http.get('*/api/ping', () => HttpResponse.json({ ok: true })));
    await expect(request('/ping')).resolves.toEqual({ ok: true });
  });

  it('turns an error envelope into an ApiError with status, code and message', async () => {
    server.use(
      http.get('*/api/ping', () =>
        HttpResponse.json({ error: { code: 'NOT_FOUND', message: 'No such thing' } }, { status: 404 }),
      ),
    );

    const error = await request('/ping').catch((e: unknown) => e);

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ status: 404, code: 'NOT_FOUND', message: 'No such thing' });
  });

  it('falls back to REQUEST_FAILED when the error body has no error field', async () => {
    server.use(http.get('*/api/ping', () => HttpResponse.json({ nope: 1 }, { status: 500 })));

    await expect(request('/ping')).rejects.toMatchObject({
      status: 500,
      code: 'REQUEST_FAILED',
      message: 'Request failed with status 500',
    });
  });

  it('returns null for an empty body', async () => {
    server.use(http.get('*/api/ping', () => new HttpResponse(null, { status: 204 })));
    await expect(request('/ping')).resolves.toBeNull();
  });
});
