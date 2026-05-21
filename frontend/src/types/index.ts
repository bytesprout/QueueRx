export interface Token {
  id: string
  tokenId: string
  tokenNumber?: string
  queueId?: string
  patientId?: string
  patientName?: string
  priority: 'NORMAL' | 'URGENT' | 'EMERGENCY'
  state: TokenState
  counterId?: string
  createdAt: string
  updatedAt: string
  calledAt?: string
}

export type TokenState =
  | 'REGISTERED'
  | 'WAITING'
  | 'CALLED'
  | 'ACTIVE'
  | 'ON_HOLD'
  | 'COMPLETED'
  | 'REFERRED'
  | 'PHARMACY_QUEUE'
  | 'MEDICINE_READY'
  | 'COLLECTED'
  | 'NO_SHOW'

export interface Patient {
  id: string
  uhid: string
  name: string
  dob: string
  gender: 'MALE' | 'FEMALE' | 'OTHER'
  phone?: string
  email?: string
  createdAt: string
}

export interface Appointment {
  id: string
  patientId: string
  patientName?: string
  departmentId: string
  departmentName?: string
  doctorId?: string
  scheduledAt: string
  type: 'WALK_IN' | 'SCHEDULED'
  status: string
  createdAt: string
}

export interface PharmacyToken {
  id: string
  tokenId: string
  patientId?: string
  patientName?: string
  prescriptionId?: string
  status: 'PENDING' | 'PREPARING' | 'READY' | 'DISPENSED'
  createdAt: string
  updatedAt: string
}

export interface Tenant {
  id: string
  name: string
  plan: string
  createdAt: string
}

export interface Hospital {
  id: string
  name: string
  tenantId: string
  address?: string
  createdAt: string
}

export interface Branch {
  id: string
  name: string
  hospitalId: string
  address?: string
  createdAt: string
}

export interface Department {
  id: string
  name: string
  branchId: string
  description?: string
  createdAt: string
}

export interface Counter {
  id: string
  name: string
  branchId: string
  departmentId?: string
  createdAt: string
}

export interface User {
  id: string
  username: string
  role: string
  tenantId: string
  hospitalId?: string
  branchId?: string
  createdAt: string
}

export interface AnalyticsWaitTime {
  department?: string
  queue?: string
  avgWaitMinutes: number
  label?: string
}

export interface AnalyticsThroughput {
  hour?: string
  date?: string
  count: number
  label?: string
}

export interface AnalyticsQueueStat {
  state: string
  count: number
}

export interface AnalyticsPharmacyStat {
  status: string
  count: number
  label?: string
}

export interface DisplayQueueEvent {
  tokenNumber: string
  state: TokenState
  counterId?: string
  calledAt?: string
}
