import {
  createTenant,
  listTenants,
  getTenant,
  updateTenant,
  deleteTenant,
  createHospital,
  listHospitals,
  createBranch,
  listBranches,
  createUser,
  listUsers,
  clearTenantStore,
} from '../src/modules/tenant/tenant.service';

describe('tenant management', () => {
  beforeEach(() => clearTenantStore());

  // ── Tenants ────────────────────────────────────────────────────────────────

  it('creates a tenant and returns it', () => {
    const t = createTenant({ name: 'City Hospital', slug: 'city-hospital' });
    expect(t.id).toBeDefined();
    expect(t.name).toBe('City Hospital');
    expect(t.slug).toBe('city-hospital');
  });

  it('prevents duplicate tenant slugs', () => {
    createTenant({ name: 'A', slug: 'dupe' });
    expect(() => createTenant({ name: 'B', slug: 'dupe' })).toThrow('already exists');
  });

  it('lists only non-deleted tenants', () => {
    const t1 = createTenant({ name: 'A', slug: 'a' });
    createTenant({ name: 'B', slug: 'b' });
    deleteTenant(t1.id);
    expect(listTenants()).toHaveLength(1);
  });

  it('updates tenant name', () => {
    const t = createTenant({ name: 'Old', slug: 'old' });
    const updated = updateTenant(t.id, { name: 'New' });
    expect(updated.name).toBe('New');
  });

  it('throws NotFoundError on unknown tenant', () => {
    expect(() => getTenant('nonexistent')).toThrow('Tenant not found');
  });

  // ── Hospitals ──────────────────────────────────────────────────────────────

  it('creates a hospital within a tenant', () => {
    const t = createTenant({ name: 'T', slug: 't' });
    const h = createHospital({ tenantId: t.id, name: 'Main', code: 'MH1' });
    expect(h.tenantId).toBe(t.id);
    expect(h.code).toBe('MH1');
  });

  it('prevents duplicate hospital code within same tenant', () => {
    const t = createTenant({ name: 'T', slug: 't2' });
    createHospital({ tenantId: t.id, name: 'H', code: 'H01' });
    expect(() => createHospital({ tenantId: t.id, name: 'H2', code: 'H01' })).toThrow('already exists');
  });

  it('lists hospitals for tenant', () => {
    const t = createTenant({ name: 'T', slug: 't3' });
    createHospital({ tenantId: t.id, name: 'H1', code: 'X1' });
    createHospital({ tenantId: t.id, name: 'H2', code: 'X2' });
    expect(listHospitals(t.id)).toHaveLength(2);
  });

  // ── Branches ───────────────────────────────────────────────────────────────

  it('creates a branch within a hospital', () => {
    const t = createTenant({ name: 'T', slug: 't4' });
    const h = createHospital({ tenantId: t.id, name: 'H', code: 'H4' });
    const b = createBranch({ tenantId: t.id, hospitalId: h.id, name: 'North Branch' });
    expect(b.hospitalId).toBe(h.id);
    expect(b.name).toBe('North Branch');
  });

  it('lists branches by tenantId + hospitalId', () => {
    const t = createTenant({ name: 'T', slug: 't5' });
    const h = createHospital({ tenantId: t.id, name: 'H', code: 'H5' });
    createBranch({ tenantId: t.id, hospitalId: h.id, name: 'East' });
    createBranch({ tenantId: t.id, hospitalId: h.id, name: 'West' });
    expect(listBranches(t.id, h.id)).toHaveLength(2);
  });

  // ── Users ──────────────────────────────────────────────────────────────────

  it('creates a user with hashed password (no plaintext in output)', () => {
    const t = createTenant({ name: 'T', slug: 't6' });
    const h = createHospital({ tenantId: t.id, name: 'H', code: 'H6' });
    const user = createUser({
      tenantId: t.id,
      hospitalId: h.id,
      email: 'doc@hospital.com',
      password: 'supersecret123',
      role: 'DOCTOR',
    });
    expect(user.email).toBe('doc@hospital.com');
    expect((user as Record<string, unknown>).passwordHash).toBeUndefined();
  });

  it('prevents duplicate email within tenant', () => {
    const t = createTenant({ name: 'T', slug: 't7' });
    const h = createHospital({ tenantId: t.id, name: 'H', code: 'H7' });
    createUser({ tenantId: t.id, hospitalId: h.id, email: 'a@b.com', password: 'pass1234', role: 'DOCTOR' });
    expect(() =>
      createUser({ tenantId: t.id, hospitalId: h.id, email: 'a@b.com', password: 'pass1234', role: 'NURSE' }),
    ).toThrow('already registered');
  });

  it('lists users without passwordHash', () => {
    const t = createTenant({ name: 'T', slug: 't8' });
    const h = createHospital({ tenantId: t.id, name: 'H', code: 'H8' });
    createUser({ tenantId: t.id, hospitalId: h.id, email: 'x@x.com', password: 'pass1234', role: 'NURSE' });
    const users = listUsers(t.id, h.id);
    expect(users.length).toBe(1);
    expect((users[0] as Record<string, unknown>).passwordHash).toBeUndefined();
  });
});
