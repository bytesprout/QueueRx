import { NotFoundError } from '../../core/errors/app-error';

export type Department = {
  id: string;
  tenantId: string;
  hospitalId: string;
  branchId?: string;
  name: string;
  createdAt: Date;
  updatedAt: Date;
  deletedAt?: Date;
};

export type Counter = {
  id: string;
  tenantId: string;
  hospitalId: string;
  branchId?: string;
  departmentId?: string;
  queueId?: string;
  name: string;
  isActive: boolean;
  currentStaffId?: string;
  createdAt: Date;
  updatedAt: Date;
  deletedAt?: Date;
};

const departmentStore = new Map<string, Department>();
const counterStore = new Map<string, Counter>();

// ── Departments ───────────────────────────────────────────────────────────────

export function createDepartment(params: {
  tenantId: string;
  hospitalId: string;
  branchId?: string;
  name: string;
}): Department {
  const dept: Department = {
    id: crypto.randomUUID(),
    tenantId: params.tenantId,
    hospitalId: params.hospitalId,
    branchId: params.branchId,
    name: params.name,
    createdAt: new Date(),
    updatedAt: new Date(),
  };
  departmentStore.set(dept.id, dept);
  return dept;
}

export function listDepartments(tenantId: string, hospitalId: string): Department[] {
  return Array.from(departmentStore.values()).filter(
    (d) => d.tenantId === tenantId && d.hospitalId === hospitalId && !d.deletedAt,
  );
}

export function getDepartment(id: string, tenantId: string): Department {
  const d = departmentStore.get(id);
  if (!d || d.deletedAt || d.tenantId !== tenantId) throw new NotFoundError('Department not found');
  return d;
}

export function updateDepartment(
  id: string,
  tenantId: string,
  params: { name?: string },
): Department {
  const dept = getDepartment(id, tenantId);
  if (params.name) dept.name = params.name;
  dept.updatedAt = new Date();
  return dept;
}

export function deleteDepartment(id: string, tenantId: string): void {
  const dept = getDepartment(id, tenantId);
  dept.deletedAt = new Date();
}

// ── Counters ──────────────────────────────────────────────────────────────────

export function createCounter(params: {
  tenantId: string;
  hospitalId: string;
  branchId?: string;
  departmentId?: string;
  queueId?: string;
  name: string;
}): Counter {
  const counter: Counter = {
    id: crypto.randomUUID(),
    tenantId: params.tenantId,
    hospitalId: params.hospitalId,
    branchId: params.branchId,
    departmentId: params.departmentId,
    queueId: params.queueId,
    name: params.name,
    isActive: true,
    createdAt: new Date(),
    updatedAt: new Date(),
  };
  counterStore.set(counter.id, counter);
  return counter;
}

export function listCounters(tenantId: string, hospitalId: string): Counter[] {
  return Array.from(counterStore.values()).filter(
    (c) => c.tenantId === tenantId && c.hospitalId === hospitalId && !c.deletedAt,
  );
}

export function getCounter(id: string, tenantId: string): Counter {
  const c = counterStore.get(id);
  if (!c || c.deletedAt || c.tenantId !== tenantId) throw new NotFoundError('Counter not found');
  return c;
}

export function updateCounter(
  id: string,
  tenantId: string,
  params: { name?: string; isActive?: boolean; queueId?: string; currentStaffId?: string },
): Counter {
  const counter = getCounter(id, tenantId);
  if (params.name !== undefined) counter.name = params.name;
  if (params.isActive !== undefined) counter.isActive = params.isActive;
  if (params.queueId !== undefined) counter.queueId = params.queueId;
  if (params.currentStaffId !== undefined) counter.currentStaffId = params.currentStaffId;
  counter.updatedAt = new Date();
  return counter;
}

export function deleteCounter(id: string, tenantId: string): void {
  const counter = getCounter(id, tenantId);
  counter.deletedAt = new Date();
}

/** Test teardown. */
export function clearHospitalStore(): void {
  departmentStore.clear();
  counterStore.clear();
}
