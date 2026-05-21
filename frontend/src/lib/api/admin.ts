import api from '../axios'
import type { Tenant } from '../../types'

export const getTenants = async (): Promise<Tenant[]> => {
  const { data } = await api.get<Tenant[]>('/admin/tenants')
  return data
}

export const createTenant = async (payload: { name: string; plan: string }): Promise<Tenant> => {
  const { data } = await api.post<Tenant>('/admin/tenants', payload)
  return data
}

export const updateTenant = async (
  id: string,
  payload: { name?: string; plan?: string }
): Promise<Tenant> => {
  const { data } = await api.patch<Tenant>(`/admin/tenants/${id}`, payload)
  return data
}

export const deleteTenant = async (id: string): Promise<void> => {
  await api.delete(`/admin/tenants/${id}`)
}
