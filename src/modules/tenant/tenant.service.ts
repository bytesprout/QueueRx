import { scryptSync, randomBytes, timingSafeEqual } from 'crypto';
import { ConflictError, NotFoundError } from '../../core/errors/app-error';

export type Tenant = {
  id: string;
  name: string;
  slug: string;
  createdAt: Date;
  updatedAt: Date;
  deletedAt?: Date;
};

export type Hospital = {
  id: string;
  tenantId: string;
  name: string;
  code: string;
  createdAt: Date;
  updatedAt: Date;
  deletedAt?: Date;
};

export type Branch = {
  id: string;
  tenantId: string;
  hospitalId: string;
  name: string;
  createdAt: Date;
  updatedAt: Date;
  deletedAt?: Date;
};

export type ManagedUser = {
  id: string;
  tenantId: string;
  hospitalId: string;
  branchId?: string;
  email: string;
  passwordHash: string;
  role: string;
  createdAt: Date;
  updatedAt: Date;
  deletedAt?: Date;
};

const tenantStore = new Map<string, Tenant>();
const hospitalStore = new Map<string, Hospital>();
const branchStore = new Map<string, Branch>();
const userStore = new Map<string, ManagedUser>();

// ── Password hashing ─────────────────────────────────────────────────────────

function hashPassword(password: string): string {
  const salt = randomBytes(16).toString('hex');
  const hash = scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [salt, hash] = stored.split(':');
  if (!salt || !hash) return false;
  const candidate = scryptSync(password, salt, 64);
  return timingSafeEqual(candidate, Buffer.from(hash, 'hex'));
}

// ── Tenants ───────────────────────────────────────────────────────────────────

export function createTenant(params: { name: string; slug: string }): Tenant {
  const existing = Array.from(tenantStore.values()).find(
    (t) => t.slug === params.slug && !t.deletedAt,
  );
  if (existing) throw new ConflictError(`Tenant slug '${params.slug}' already exists`);

  const tenant: Tenant = {
    id: crypto.randomUUID(),
    name: params.name,
    slug: params.slug,
    createdAt: new Date(),
    updatedAt: new Date(),
  };
  tenantStore.set(tenant.id, tenant);
  return tenant;
}

export function listTenants(): Tenant[] {
  return Array.from(tenantStore.values()).filter((t) => !t.deletedAt);
}

export function getTenant(id: string): Tenant {
  const t = tenantStore.get(id);
  if (!t || t.deletedAt) throw new NotFoundError('Tenant not found');
  return t;
}

export function updateTenant(id: string, params: { name?: string; slug?: string }): Tenant {
  const tenant = getTenant(id);
  if (params.name) tenant.name = params.name;
  if (params.slug) {
    const clash = Array.from(tenantStore.values()).find(
      (t) => t.slug === params.slug && t.id !== id && !t.deletedAt,
    );
    if (clash) throw new ConflictError(`Tenant slug '${params.slug}' already exists`);
    tenant.slug = params.slug;
  }
  tenant.updatedAt = new Date();
  return tenant;
}

export function deleteTenant(id: string): void {
  const tenant = getTenant(id);
  tenant.deletedAt = new Date();
}

// ── Hospitals ─────────────────────────────────────────────────────────────────

export function createHospital(params: {
  tenantId: string;
  name: string;
  code: string;
}): Hospital {
  getTenant(params.tenantId); // validates tenant exists
  const clash = Array.from(hospitalStore.values()).find(
    (h) => h.tenantId === params.tenantId && h.code === params.code && !h.deletedAt,
  );
  if (clash) throw new ConflictError(`Hospital code '${params.code}' already exists in tenant`);

  const hospital: Hospital = {
    id: crypto.randomUUID(),
    tenantId: params.tenantId,
    name: params.name,
    code: params.code,
    createdAt: new Date(),
    updatedAt: new Date(),
  };
  hospitalStore.set(hospital.id, hospital);
  return hospital;
}

export function listHospitals(tenantId: string): Hospital[] {
  return Array.from(hospitalStore.values()).filter(
    (h) => h.tenantId === tenantId && !h.deletedAt,
  );
}

export function getHospital(id: string, tenantId: string): Hospital {
  const h = hospitalStore.get(id);
  if (!h || h.deletedAt || h.tenantId !== tenantId) throw new NotFoundError('Hospital not found');
  return h;
}

export function updateHospital(
  id: string,
  tenantId: string,
  params: { name?: string },
): Hospital {
  const hospital = getHospital(id, tenantId);
  if (params.name) hospital.name = params.name;
  hospital.updatedAt = new Date();
  return hospital;
}

export function deleteHospital(id: string, tenantId: string): void {
  const hospital = getHospital(id, tenantId);
  hospital.deletedAt = new Date();
}

// ── Branches ──────────────────────────────────────────────────────────────────

export function createBranch(params: {
  tenantId: string;
  hospitalId: string;
  name: string;
}): Branch {
  getHospital(params.hospitalId, params.tenantId); // validates hospital

  const branch: Branch = {
    id: crypto.randomUUID(),
    tenantId: params.tenantId,
    hospitalId: params.hospitalId,
    name: params.name,
    createdAt: new Date(),
    updatedAt: new Date(),
  };
  branchStore.set(branch.id, branch);
  return branch;
}

export function listBranches(tenantId: string, hospitalId: string): Branch[] {
  return Array.from(branchStore.values()).filter(
    (b) => b.tenantId === tenantId && b.hospitalId === hospitalId && !b.deletedAt,
  );
}

export function getBranch(id: string, tenantId: string): Branch {
  const b = branchStore.get(id);
  if (!b || b.deletedAt || b.tenantId !== tenantId) throw new NotFoundError('Branch not found');
  return b;
}

export function updateBranch(id: string, tenantId: string, params: { name?: string }): Branch {
  const branch = getBranch(id, tenantId);
  if (params.name) branch.name = params.name;
  branch.updatedAt = new Date();
  return branch;
}

export function deleteBranch(id: string, tenantId: string): void {
  const branch = getBranch(id, tenantId);
  branch.deletedAt = new Date();
}

// ── Users ─────────────────────────────────────────────────────────────────────

export function createUser(params: {
  tenantId: string;
  hospitalId: string;
  branchId?: string;
  email: string;
  password: string;
  role: string;
}): Omit<ManagedUser, 'passwordHash'> {
  const clash = Array.from(userStore.values()).find(
    (u) => u.tenantId === params.tenantId && u.email === params.email && !u.deletedAt,
  );
  if (clash) throw new ConflictError('Email already registered in this tenant');

  const user: ManagedUser = {
    id: crypto.randomUUID(),
    tenantId: params.tenantId,
    hospitalId: params.hospitalId,
    branchId: params.branchId,
    email: params.email,
    passwordHash: hashPassword(params.password),
    role: params.role,
    createdAt: new Date(),
    updatedAt: new Date(),
  };
  userStore.set(user.id, user);
  const { passwordHash: _ph, ...safe } = user;
  void _ph;
  return safe;
}

export function findUserByEmail(
  email: string,
  tenantId: string,
): ManagedUser | undefined {
  return Array.from(userStore.values()).find(
    (u) => u.email === email && u.tenantId === tenantId && !u.deletedAt,
  );
}

export function listUsers(tenantId: string, hospitalId: string): Omit<ManagedUser, 'passwordHash'>[] {
  return Array.from(userStore.values())
    .filter((u) => u.tenantId === tenantId && u.hospitalId === hospitalId && !u.deletedAt)
    .map(({ passwordHash: _ph, ...safe }) => { void _ph; return safe; });
}

export function deleteUser(id: string, tenantId: string): void {
  const user = userStore.get(id);
  if (!user || user.deletedAt || user.tenantId !== tenantId) throw new NotFoundError('User not found');
  user.deletedAt = new Date();
}

/** Test teardown. */
export function clearTenantStore(): void {
  tenantStore.clear();
  hospitalStore.clear();
  branchStore.clear();
  userStore.clear();
}
