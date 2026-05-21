import { useEffect } from 'react'
import { useQuery } from '@tanstack/react-query'
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  LineChart, Line, PieChart, Pie, Cell, Legend,
} from 'recharts'
import { getWaitTimes, getQueueStats, getThroughput, getPharmacyStats } from '../lib/api/analytics'
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card'
import { BarChart3, RefreshCw } from 'lucide-react'
import { Button } from '../components/ui/button'

const COLORS = ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#06b6d4', '#ec4899']

export default function Analytics() {
  const opts = { refetchInterval: 30_000 }

  const waitQuery = useQuery({ queryKey: ['analytics-wait'], queryFn: getWaitTimes, ...opts })
  const statsQuery = useQuery({ queryKey: ['analytics-stats'], queryFn: getQueueStats, ...opts })
  const throughputQuery = useQuery({ queryKey: ['analytics-throughput'], queryFn: getThroughput, ...opts })
  const pharmacyQuery = useQuery({ queryKey: ['analytics-pharmacy'], queryFn: getPharmacyStats, ...opts })

  const isLoading = waitQuery.isLoading || statsQuery.isLoading || throughputQuery.isLoading || pharmacyQuery.isLoading

  const waitData = (waitQuery.data || []).map((d, i) => ({
    name: d.label || d.department || d.queue || `Queue ${i + 1}`,
    value: d.avgWaitMinutes,
  }))

  const throughputData = (throughputQuery.data || []).map((d, i) => ({
    name: d.label || d.hour || d.date || `T${i}`,
    count: d.count,
  }))

  const statsData = (statsQuery.data || []).map((d) => ({
    name: d.state,
    value: d.count,
  }))

  const pharmacyData = (pharmacyQuery.data || []).map((d, i) => ({
    name: d.label || d.status || `S${i}`,
    value: d.count,
  }))

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Analytics</h1>
          <p className="text-sm text-gray-500">Auto-refreshes every 30 seconds</p>
        </div>
        {isLoading && (
          <div className="flex items-center gap-2 text-sm text-gray-500">
            <RefreshCw className="h-4 w-4 animate-spin" />
            Refreshing...
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Wait Times Bar Chart */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Average Wait Times (minutes)</CardTitle>
          </CardHeader>
          <CardContent>
            {waitData.length === 0 ? (
              <EmptyChart />
            ) : (
              <ResponsiveContainer width="100%" height={250}>
                <BarChart data={waitData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                  <YAxis tick={{ fontSize: 12 }} />
                  <Tooltip />
                  <Bar dataKey="value" fill="#3b82f6" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        {/* Throughput Line Chart */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Queue Throughput</CardTitle>
          </CardHeader>
          <CardContent>
            {throughputData.length === 0 ? (
              <EmptyChart />
            ) : (
              <ResponsiveContainer width="100%" height={250}>
                <LineChart data={throughputData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                  <YAxis tick={{ fontSize: 12 }} />
                  <Tooltip />
                  <Line type="monotone" dataKey="count" stroke="#3b82f6" strokeWidth={2} dot={{ r: 3 }} />
                </LineChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        {/* Queue Stats Pie Chart */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Queue State Distribution</CardTitle>
          </CardHeader>
          <CardContent>
            {statsData.length === 0 ? (
              <EmptyChart />
            ) : (
              <ResponsiveContainer width="100%" height={250}>
                <PieChart>
                  <Pie
                    data={statsData}
                    cx="50%"
                    cy="50%"
                    innerRadius={60}
                    outerRadius={100}
                    paddingAngle={2}
                    dataKey="value"
                    label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                    labelLine={false}
                  >
                    {statsData.map((_, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <Legend />
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        {/* Pharmacy Stats Bar Chart */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Pharmacy Status Distribution</CardTitle>
          </CardHeader>
          <CardContent>
            {pharmacyData.length === 0 ? (
              <EmptyChart />
            ) : (
              <ResponsiveContainer width="100%" height={250}>
                <BarChart data={pharmacyData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                  <YAxis tick={{ fontSize: 12 }} />
                  <Tooltip />
                  <Bar dataKey="value" radius={[4, 4, 0, 0]}>
                    {pharmacyData.map((_, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}

function EmptyChart() {
  return (
    <div className="flex flex-col items-center justify-center h-[250px] text-gray-400">
      <BarChart3 className="h-10 w-10 mb-2" />
      <p className="text-sm">No data available</p>
    </div>
  )
}
