import request from 'supertest';
import { createApp } from '../src/app';

describe('RBAC and tenant isolation', () => {
  const app = createApp();
  const tenantA = '550e8400-e29b-41d4-a716-446655440000';
  const tenantB = '550e8400-e29b-41d4-a716-446655440002';
  const hospital = '550e8400-e29b-41d4-a716-446655440001';

  it('blocks queue create without permission', async () => {
    const loginResponse = await request(app).post('/api/v1/auth/login').send({
      username: 'doc',
      password: 'password123',
      role: 'DOCTOR',
      tenantId: tenantA,
      hospitalId: hospital,
    });

    const token = loginResponse.body.accessToken;

    const response = await request(app)
      .post('/api/v1/queue/tokens')
      .set('authorization', `Bearer ${token}`)
      .set('x-tenant-id', tenantA)
      .set('x-hospital-id', hospital)
      .send({ tokenId: 'A-100' });

    expect(response.status).toBe(403);
  });

  it('blocks cross-tenant access even with valid token', async () => {
    const loginResponse = await request(app).post('/api/v1/auth/login').send({
      username: 'reception',
      password: 'password123',
      role: 'RECEPTIONIST',
      tenantId: tenantA,
      hospitalId: hospital,
    });

    const token = loginResponse.body.accessToken;

    const response = await request(app)
      .post('/api/v1/queue/tokens')
      .set('authorization', `Bearer ${token}`)
      .set('x-tenant-id', tenantB)
      .set('x-hospital-id', hospital)
      .send({ tokenId: 'A-101' });

    expect(response.status).toBe(403);
  });
});
