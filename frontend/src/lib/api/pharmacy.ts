import api from '../axios'
import type { PharmacyToken } from '../../types'

export const getPharmacyTokens = async (): Promise<PharmacyToken[]> => {
  const { data } = await api.get<PharmacyToken[]>('/pharmacy/tokens')
  return data
}

export const createPharmacyToken = async (payload: {
  tokenId: string
  patientId?: string
  prescriptionId?: string
}): Promise<PharmacyToken> => {
  const { data } = await api.post<PharmacyToken>('/pharmacy/tokens', payload)
  return data
}

export const updatePharmacyTokenStatus = async (
  id: string,
  status: 'PENDING' | 'PREPARING' | 'READY' | 'DISPENSED'
): Promise<PharmacyToken> => {
  const { data } = await api.patch<PharmacyToken>(`/pharmacy/tokens/${id}/status`, { status })
  return data
}
