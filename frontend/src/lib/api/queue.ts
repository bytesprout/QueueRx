import api from '../axios'
import type { Token, TokenState } from '../../types'

export const getTokens = async (params?: { queueId?: string; state?: TokenState }): Promise<Token[]> => {
  const { data } = await api.get<Token[]>('/queue/tokens', { params })
  return data
}

export const createToken = async (payload: {
  tokenId: string
  queueId?: string
  patientId?: string
  priority?: 'NORMAL' | 'URGENT' | 'EMERGENCY'
}): Promise<Token> => {
  const { data } = await api.post<Token>('/queue/tokens', payload)
  return data
}

export const updateTokenState = async (
  tokenId: string,
  nextState: string,
  counterId?: string
): Promise<Token> => {
  const { data } = await api.patch<Token>(`/queue/tokens/${tokenId}/state`, { nextState, counterId })
  return data
}

export const updateTokenCounter = async (tokenId: string, counterId: string): Promise<Token> => {
  const { data } = await api.patch<Token>(`/queue/tokens/${tokenId}/counter`, { counterId })
  return data
}
