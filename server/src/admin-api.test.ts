import assert from 'node:assert/strict';
import { createServer, type Server } from 'node:http';
import express from 'express';
import test, { after, before } from 'node:test';
import adminRouter from './routes/admin.js';
import complaintsRouter from './routes/complaints.js';

const app = express();
app.use(express.json());
app.use('/api/admin', adminRouter);
app.use('/api/complaints', complaintsRouter);

let server: Server;
let baseUrl: string;

before(async () => {
  server = createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  assert.ok(address && typeof address !== 'string');
  baseUrl = `http://127.0.0.1:${address.port}`;
});

after(async () => {
  await new Promise<void>((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
});

test('all complaint management endpoints reject requests without an administrator session', async () => {
  const requests: Array<{ path: string; method?: string; body?: unknown }> = [
    { path: '/api/admin/departments' },
    { path: '/api/admin/complaints' },
    { path: '/api/admin/complaints/CF-2026-AB12CD34' },
    { path: '/api/admin/complaints/CF-2026-AB12CD34/image' },
    { path: '/api/admin/complaints/CF-2026-AB12CD34/assignment', method: 'PUT', body: { departmentId: '93b1a534-5a77-4cc7-9245-c63a1e04de99' } },
    { path: '/api/admin/complaints/CF-2026-AB12CD34/status', method: 'PUT', body: { status: 'resolved', note: 'Completed' } },
  ];

  for (const request of requests) {
    const response = await fetch(`${baseUrl}${request.path}`, {
      method: request.method ?? 'GET',
      headers: request.body === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: request.body === undefined ? undefined : JSON.stringify(request.body),
    });
    assert.equal(response.status, 401, `${request.method ?? 'GET'} ${request.path} must require an administrator`);
  }
});

test('public tracking still rejects malformed references without database access', async () => {
  const response = await fetch(`${baseUrl}/api/complaints/not-a-reference`);
  assert.equal(response.status, 404);
});

test('public complaint submission still validates input before database access', async () => {
  const response = await fetch(`${baseUrl}/api/complaints`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ title: '' }),
  });
  assert.equal(response.status, 400);
});