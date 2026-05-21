import api from '../axios'
import type { Patient } from '../../types'

export const getPatients = async (): Promise<Patient[]> => {
  const { data } = await api.get<Patient[]>('/patients')
  return data
}

export const createPatient = async (payload: {
  name: string
  dob: string
  gender: 'MALE' | 'FEMALE' | 'OTHER'
  phone?: string
  email?: string
}): Promise<Patient> => {
  const { data } = await api.post<Patient>('/patients', payload)
  return data
}

export const getPatientByUhid = async (uhid: string): Promise<Patient> => {
  const { data } = await api.get<Patient>(`/patients/uhid/${uhid}`)
  return data
}

export const getPatientById = async (id: string): Promise<Patient> => {
  const { data } = await api.get<Patient>(`/patients/${id}`)
  return data
}

export const checkInPatient = async (payload: {
  patientId: string
  queueId?: string
}): Promise<unknown> => {
  const { data } = await api.post('/patients/check-in', payload)
  return data
}
