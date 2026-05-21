import { NotFoundError } from '../../core/errors/app-error';
import { getPrismaClient } from '../../core/db/prisma';

export type Department = {
  id: string;
  tenantId: string;
  hospitalId: string;
  branchId?: string | null;
  name: string;
  createdAt: Date;
  updatedAt: Date;
  deletedAt?: Date | null;
};

export type Counter = {
  id: string;
  tenantId: string;
  hospitalId: string;
  branchId?: string | null;
  departmentId?: string | null;
  queueId?: string | null;
  name: string;
  isActive: boolean;
  currentStaffId?: string | null;
  createdAt: Date;
  updatedAt: Date;
  deletedAt?: Date | null;
};

// ── Departments ───────────────────────────────────────────────────────────────

export async function createDepartment(params: {
  tenantId: string;
  hospitalId: string;
  branchId?: string;
  name: string;
}): Promise<Department> {
  return getPrismaClient().department.create({
    data: {
      tenantId: params.tenantId,
      hospitalId: params.hospitalId,
      branchId: params.branchId,
      name: params.name,
    },
  });
}

export async function listDepartments(tenantId: string, hospitalId: string): Promise<Department[]> {
  return getPrismaClient().department.findMany({ where: { tenantId, hospitalId, deletedAt: null } });
}

export async function getDepartment(id: string, tenantId: string): Promise<Department> {
  const d = await getPrismaClient().department.findFirst({ where: { id, tenantId, deletedAt: null } });
  if (!d) throw new NotFoundError('Department not found');
  return d;
}

export async function updateDepartment(
  id: string,
  tenantId: string,
  params: { name?: string },
): Promise<Department> {
  await getDepartment(id, tenantId);
  return getPrismaClient().department.update({ where: { id }, data: { ...params, updatedAt: new Date() } });
}

export async function deleteDepartment(id: string, tenantId: string): Promise<void> {
  await getDepartment(id, tenantId);
  await getPrismaClient().department.update({ where: { id }, data: { deletedAt: new Date() } });
}

// ── Counters ──────────────────────────────────────────────────────────────────

export async function createCounter(params: {
  tenantId: string;
  hospitalId: string;
  branchId?: string;
  departmentId?: string;
  queueId?: string;
  name: string;
}): Promise<Counter> {
  return getPrismaClient().counter.create({
    data: {
      tenantId: params.tenantId,
      hospitalId: params.hospitalId,
      branchId: params.branchId,
      departmentId: params.departmentId,
      queueId: params.queueId,
      name: params.name,
      isActive: true,
    },
  });
}

export async function listCounters(tenantId: string, hospitalId: string): Promise<Counter[]> {
  return getPrismaClient().counter.findMany({ where: { tenantId, hospitalId, deletedAt: null } });
}

export async function getCounter(id: string, tenantId: string): Promise<Counter> {
  const c = await getPrismaClient().counter.findFirst({ where: { id, tenantId, deletedAt: null } });
  if (!c) throw new NotFoundError('Counter not found');
  return c;
}

export async function updateCounter(
  id: string,
  tenantId: string,
  params: { name?: string; isActive?: boolean; queueId?: string; currentStaffId?: string },
): Promise<Counter> {
  await getCounter(id, tenantId);
  return getPrismaClient().counter.update({ where: { id }, data: { ...params, updatedAt: new Date() } });
}

export async function deleteCounter(id: string, tenantId: string): Promise<void> {
  await getCounter(id, tenantId);
  await getPrismaClient().counter.update({ where: { id }, data: { deletedAt: new Date() } });
}

/** No-op — kept for backward compatibility with test imports. */
export function clearHospitalStore(): void {
  // no-op: data is now persisted in the database
}
