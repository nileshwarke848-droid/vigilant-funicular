import test from 'node:test';
import assert from 'node:assert/strict';
import handler from '../api/[...path].js';

function mockResponse() {
  return {
    statusCode: 200,
    body: undefined,
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; },
  };
}

test('catch-all API router returns 404 for an unknown endpoint', async () => {
  const res = mockResponse();
  await handler({ url: '/api/not-a-real-route' }, res);
  assert.equal(res.statusCode, 404);
  assert.deepEqual(res.body, { error: 'API route not found.' });
});
