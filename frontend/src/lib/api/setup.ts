import api from '../axios'
import type { Hospital, Branch, Department, Counter, User } from '../../types'

// Hospitals
export const getHospitals = async (): Promise<Hospital[]> => {
  const { data } = await api.get<Hospital[]>('/hospitals')
  return data
}

export const createHospital = async (payload: {
  name: string
  tenantId: string
  address?: string
}): Promise<Hospital> => {
  const { data } = await api.post<Hospital>('/hospitals', payload)
  return data
}

export const updateHospital = async (id: string, payload: Partial<Hospital>): Promise<Hospital> => {
  const { data } = await api.patch<Hospital>(`/hospitals/${id}`, payload)
  return data
}

export const deleteHospital = async (id: string): Promise<void> => {
  await api.delete(`/hospitals/${id}`)
}

// Branches
export const getBranches = async (): Promise<Branch[]> => {
  const { data } = await api.get<Branch[]>('/branches')
  return data
}

export const createBranch = async (payload: {
  name: string
  hospitalId: string
  address?: string
}): Promise<Branch> => {
  const { data } = await api.post<Branch>('/branches', payload)
  return data
}

export const updateBranch = async (id: string, payload: Partial<Branch>): Promise<Branch> => {
  const { data } = await api.patch<Branch>(`/branches/${id}`, payload)
  return data
}

export const deleteBranch = async (id: string): Promise<void> => {
  await api.delete(`/branches/${id}`)
}

// Departments
export const getDepartments = async (): Promise<Department[]> => {
  const { data } = await api.get<Department[]>('/departments')
  return data
}

export const createDepartment = async (payload: {
  name: string
  branchId: string
  description?: string
}): Promise<Department> => {
  const { data } = await api.post<Department>('/departments', payload)
  return data
}

export const updateDepartment = async (
  id: string,
  payload: Partial<Department>
): Promise<Department> => {
  const { data } = await api.patch<Department>(`/departments/${id}`, payload)
  return data
}

export const deleteDepartment = async (id: string): Promise<void> => {
  await api.delete(`/departments/${id}`)
}

// Counters
export const getCounters = async (): Promise<Counter[]> => {
  const { data } = await api.get<Counter[]>('/counters')
  return data
}

export const createCounter = async (payload: {
  name: string
  branchId: string
  departmentId?: string
}): Promise<Counter> => {
  const { data } = await api.post<Counter>('/counters', payload)
  return data
}

export const updateCounter = async (id: string, payload: Partial<Counter>): Promise<Counter> => {
  const { data } = await api.patch<Counter>(`/counters/${id}`, payload)
  return data
}

export const deleteCounter = async (id: string): Promise<void> => {
  await api.delete(`/counters/${id}`)
}

// Users
export const getUsers = async (): Promise<User[]> => {
  const { data } = await api.get<User[]>('/users')
  return data
}

export const createUser = async (payload: {
  username: string
  password: string
  role: string
  tenantId: string
  hospitalId?: string
  branchId?: string
}): Promise<User> => {
  const { data } = await api.post<User>('/users', payload)
  return data
}

export const deleteUser = async (id: string): Promise<void> => {
  await api.delete(`/users/${id}`)
}
