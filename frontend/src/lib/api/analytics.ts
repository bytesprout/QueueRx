import api from '../axios'
import type {
  AnalyticsWaitTime,
  AnalyticsThroughput,
  AnalyticsQueueStat,
  AnalyticsPharmacyStat,
} from '../../types'

export const getWaitTimes = async (): Promise<AnalyticsWaitTime[]> => {
  const { data } = await api.get<AnalyticsWaitTime[]>('/analytics/wait-times')
  return data
}

export const getQueueStats = async (): Promise<AnalyticsQueueStat[]> => {
  const { data } = await api.get<AnalyticsQueueStat[]>('/analytics/queue-stats')
  return data
}

export const getThroughput = async (): Promise<AnalyticsThroughput[]> => {
  const { data } = await api.get<AnalyticsThroughput[]>('/analytics/throughput')
  return data
}

export const getPharmacyStats = async (): Promise<AnalyticsPharmacyStat[]> => {
  const { data } = await api.get<AnalyticsPharmacyStat[]>('/analytics/pharmacy-stats')
  return data
}

export const estimateWait = async (queueId: string): Promise<{ estimatedMinutes: number }> => {
  const { data } = await api.get<{ estimatedMinutes: number }>('/analytics/estimate-wait', {
    params: { queueId },
  })
  return data
}
