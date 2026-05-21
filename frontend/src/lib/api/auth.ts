import api from '../axios'

export interface LoginPayload {
  email: string
  password: string
  tenantId: string
}

export interface LoginResponse {
  accessToken: string
  refreshToken: string
}

// Decode JWT payload without a library
export function decodeJwtPayload(token: string): Record<string, unknown> {
  try {
    const b64 = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')
    return JSON.parse(atob(b64))
  } catch {
    return {}
  }
}

export const login = async (payload: LoginPayload): Promise<LoginResponse> => {
  const { data } = await api.post<LoginResponse>('/auth/login', payload)
  return data
}

export const refreshToken = async (refreshToken: string): Promise<{ accessToken: string }> => {
  const { data } = await api.post<{ accessToken: string }>('/auth/refresh', { refreshToken })
  return data
}
