import api from '../axios'
import type { Appointment } from '../../types'

export const getAppointments = async (): Promise<Appointment[]> => {
  const { data } = await api.get<Appointment[]>('/appointments')
  return data
}

export const createAppointment = async (payload: {
  patientId: string
  departmentId: string
  doctorId?: string
  scheduledAt: string
  type: 'WALK_IN' | 'SCHEDULED'
}): Promise<Appointment> => {
  const { data } = await api.post<Appointment>('/appointments', payload)
  return data
}

export const updateAppointmentStatus = async (
  id: string,
  status: string
): Promise<Appointment> => {
  const { data } = await api.patch<Appointment>(`/appointments/${id}/status`, { status })
  return data
}
