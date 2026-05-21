import { scryptSync, randomBytes, timingSafeEqual } from 'crypto';
import { ConflictError, NotFoundError } from '../../core/errors/app-error';
import { getPrismaClient } from '../../core/db/prisma';
import { RoleName } from '@prisma/client';

export type Tenant = {
  id: string;
  name: string;
  slug: string;
  createdAt: Date;
  updatedAt: Date;
  deletedAt?: Date | null;
};

export type Hospital = {
  id: string;
  tenantId: string;
  name: string;
  code: string;
  createdAt: Date;
  updatedAt: Date;
  deletedAt?: Date | null;
};

export type Branch = {
  id: string;
  tenantId: string;
  hospitalId: string;
  name: string;
  createdAt: Date;
  updatedAt: Date;
  deletedAt?: Date | null;
};

export type ManagedUser = {
  id: string;
  tenantId: string;
  hospitalId: string;
  branchId?: string | null;
  email: string;
  passwordHash: string;
  role: string;
  createdAt: Date;
  updatedAt: Date;
  deletedAt?: Date | null;
};

// ── Password hashing ─────────────────────────────────────────────────────────

export function hashPassword(password: string): string {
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

export async function createTenant(params: { name: string; slug: string }): Promise<Tenant> {
  const prisma = getPrismaClient();
  try {
    return await prisma.tenant.create({ data: { name: params.name, slug: params.slug } });
  } catch (err: unknown) {
    const e = err as { code?: string };
    if (e.code === 'P2002') throw new ConflictError(`Tenant slug '${params.slug}' already exists`);
    throw err;
  }
}

export async function listTenants(): Promise<Tenant[]> {
  return getPrismaClient().tenant.findMany({ where: { deletedAt: null } });
}

export async function getTenant(id: string): Promise<Tenant> {
  const t = await getPrismaClient().tenant.findFirst({ where: { id, deletedAt: null } });
  if (!t) throw new NotFoundError('Tenant not found');
  return t;
}

export async function updateTenant(id: string, params: { name?: string; slug?: string }): Promise<Tenant> {
  await getTenant(id);
  try {
    return await getPrismaClient().tenant.update({ where: { id }, data: { ...params, updatedAt: new Date() } });
  } catch (err: unknown) {
    const e = err as { code?: string };
    if (e.code === 'P2002') throw new ConflictError(`Tenant slug '${params.slug}' already exists`);
    throw err;
  }
}

export async function deleteTenant(id: string): Promise<void> {
  await getTenant(id);
  await getPrismaClient().tenant.update({ where: { id }, data: { deletedAt: new Date() } });
}

// ── Hospitals ─────────────────────────────────────────────────────────────────

export async function createHospital(params: {
  tenantId: string;
  name: string;
  code: string;
}): Promise<Hospital> {
  await getTenant(params.tenantId);
  const prisma = getPrismaClient();
  try {
    return await prisma.hospital.create({
      data: { tenantId: params.tenantId, name: params.name, code: params.code },
    });
  } catch (err: unknown) {
    const e = err as { code?: string };
    if (e.code === 'P2002') throw new ConflictError(`Hospital code '${params.code}' already exists in tenant`);
    throw err;
  }
}

export async function listHospitals(tenantId: string): Promise<Hospital[]> {
  return getPrismaClient().hospital.findMany({ where: { tenantId, deletedAt: null } });
}

export async function getHospital(id: string, tenantId: string): Promise<Hospital> {
  const h = await getPrismaClient().hospital.findFirst({ where: { id, tenantId, deletedAt: null } });
  if (!h) throw new NotFoundError('Hospital not found');
  return h;
}

export async function updateHospital(
  id: string,
  tenantId: string,
  params: { name?: string },
): Promise<Hospital> {
  await getHospital(id, tenantId);
  return getPrismaClient().hospital.update({ where: { id }, data: { ...params, updatedAt: new Date() } });
}

export async function deleteHospital(id: string, tenantId: string): Promise<void> {
  await getHospital(id, tenantId);
  await getPrismaClient().hospital.update({ where: { id }, data: { deletedAt: new Date() } });
}

// ── Branches ──────────────────────────────────────────────────────────────────

export async function createBranch(params: {
  tenantId: string;
  hospitalId: string;
  name: string;
}): Promise<Branch> {
  await getHospital(params.hospitalId, params.tenantId);
  return getPrismaClient().branch.create({
    data: { tenantId: params.tenantId, hospitalId: params.hospitalId, name: params.name },
  });
}

export async function listBranches(tenantId: string, hospitalId: string): Promise<Branch[]> {
  return getPrismaClient().branch.findMany({ where: { tenantId, hospitalId, deletedAt: null } });
}

export async function getBranch(id: string, tenantId: string): Promise<Branch> {
  const b = await getPrismaClient().branch.findFirst({ where: { id, tenantId, deletedAt: null } });
  if (!b) throw new NotFoundError('Branch not found');
  return b;
}

export async function updateBranch(id: string, tenantId: string, params: { name?: string }): Promise<Branch> {
  await getBranch(id, tenantId);
  return getPrismaClient().branch.update({ where: { id }, data: { ...params, updatedAt: new Date() } });
}

export async function deleteBranch(id: string, tenantId: string): Promise<void> {
  await getBranch(id, tenantId);
  await getPrismaClient().branch.update({ where: { id }, data: { deletedAt: new Date() } });
}

// ── Users ─────────────────────────────────────────────────────────────────────

export async function createUser(params: {
  tenantId: string;
  hospitalId: string;
  branchId?: string;
  email: string;
  password: string;
  role: string;
}): Promise<Omit<ManagedUser, 'passwordHash'>> {
  const prisma = getPrismaClient();
  try {
    const user = await prisma.user.create({
      data: {
        tenantId: params.tenantId,
        hospitalId: params.hospitalId,
        branchId: params.branchId,
        email: params.email,
        passwordHash: hashPassword(params.password),
        role: params.role as RoleName,
      },
    });
    const { passwordHash: _ph, ...safe } = user;
    void _ph;
    return { ...safe, role: safe.role as string };
  } catch (err: unknown) {
    const e = err as { code?: string };
    if (e.code === 'P2002') throw new ConflictError('Email already registered in this tenant');
    throw err;
  }
}

export async function findUserByEmail(
  email: string,
  tenantId: string,
): Promise<ManagedUser | undefined> {
  const u = await getPrismaClient().user.findFirst({
    where: { email, tenantId, deletedAt: null },
  });
  if (!u) return undefined;
  return { ...u, role: u.role as string };
}

export async function listUsers(tenantId: string, hospitalId: string): Promise<Omit<ManagedUser, 'passwordHash'>[]> {
  const users = await getPrismaClient().user.findMany({
    where: { tenantId, hospitalId, deletedAt: null },
  });
  return users.map(({ passwordHash: _ph, ...safe }) => {
    void _ph;
    return { ...safe, role: safe.role as string };
  });
}

export async function deleteUser(id: string, tenantId: string): Promise<void> {
  const u = await getPrismaClient().user.findFirst({ where: { id, tenantId, deletedAt: null } });
  if (!u) throw new NotFoundError('User not found');
  await getPrismaClient().user.update({ where: { id }, data: { deletedAt: new Date() } });
}

/** No-op — kept for backward compatibility with test imports. */
export function clearTenantStore(): void {
  // no-op: data is now persisted in the database
}
