import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { format } from 'date-fns'
import { ListOrdered, Plus, Users, CheckCircle, Clock, Activity } from 'lucide-react'
import { getTokens, createToken } from '../lib/api/queue'
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card'
import { Button } from '../components/ui/button'
import { Badge } from '../components/ui/badge'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../components/ui/table'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '../components/ui/dialog'
import { Input } from '../components/ui/input'
import { Label } from '../components/ui/label'
import { Select } from '../components/ui/select'
import ErrorBanner from '../components/ErrorBanner'
import type { Token } from '../types'

function getStateBadgeVariant(state: string) {
  switch (state) {
    case 'WAITING': return 'warning'
    case 'CALLED': return 'info'
    case 'ACTIVE': return 'success'
    case 'COMPLETED': return 'secondary'
    case 'NO_SHOW': return 'error'
    default: return 'outline'
  }
}

function getPriorityBadge(priority: string) {
  switch (priority) {
    case 'EMERGENCY': return <Badge variant="error">EMERGENCY</Badge>
    case 'URGENT': return <Badge variant="warning">URGENT</Badge>
    default: return <Badge variant="secondary">NORMAL</Badge>
  }
}

export default function Dashboard() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [newTokenOpen, setNewTokenOpen] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [form, setForm] = useState({
    tokenId: crypto.randomUUID(),
    patientId: '',
    queueId: '',
    priority: 'NORMAL' as 'NORMAL' | 'URGENT' | 'EMERGENCY',
  })

  const { data: tokens = [], isLoading } = useQuery({
    queryKey: ['tokens'],
    queryFn: () => getTokens(),
  })

  const createMutation = useMutation({
    mutationFn: createToken,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tokens'] })
      setNewTokenOpen(false)
      setForm({ tokenId: crypto.randomUUID(), patientId: '', queueId: '', priority: 'NORMAL' })
    },
    onError: (err: unknown) => {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message || 'Failed to create token'
      setError(msg)
    },
  })

  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const todayTokens = tokens.filter((t) => new Date(t.createdAt) >= today)
  const waitingCount = tokens.filter((t) => t.state === 'WAITING').length
  const activeCount = tokens.filter((t) => t.state === 'CALLED' || t.state === 'ACTIVE').length
  const completedCount = tokens.filter((t) => t.state === 'COMPLETED').length
  const recentTokens = [...tokens].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()).slice(0, 10)

  const stats = [
    { label: 'Total Tokens Today', value: todayTokens.length, icon: ListOrdered, color: 'text-blue-600 bg-blue-50' },
    { label: 'Waiting', value: waitingCount, icon: Clock, color: 'text-yellow-600 bg-yellow-50' },
    { label: 'Called / Active', value: activeCount, icon: Activity, color: 'text-indigo-600 bg-indigo-50' },
    { label: 'Completed', value: completedCount, icon: CheckCircle, color: 'text-green-600 bg-green-50' },
  ]

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Dashboard</h1>
          <p className="text-sm text-gray-500">{format(new Date(), 'EEEE, MMMM d, yyyy')}</p>
        </div>
        <div className="flex gap-2">
          <Button onClick={() => setNewTokenOpen(true)}>
            <Plus className="h-4 w-4 mr-2" />
            New Token
          </Button>
          <Button variant="outline" onClick={() => navigate('/queue')}>
            <ListOrdered className="h-4 w-4 mr-2" />
            View Queue
          </Button>
        </div>
      </div>

      {error && <ErrorBanner message={error} onDismiss={() => setError(null)} />}

      {/* Stat cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map(({ label, value, icon: Icon, color }) => (
          <Card key={label}>
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-gray-500">{label}</p>
                  <p className="text-3xl font-bold text-gray-900 mt-1">{isLoading ? '—' : value}</p>
                </div>
                <div className={`h-12 w-12 rounded-full flex items-center justify-center ${color}`}>
                  <Icon className="h-6 w-6" />
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Recent tokens */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between pb-4">
          <CardTitle className="text-lg">Recent Tokens</CardTitle>
          <Button variant="outline" size="sm" onClick={() => navigate('/queue')}>
            View All
          </Button>
        </CardHeader>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="flex justify-center py-12">
              <span className="h-8 w-8 animate-spin rounded-full border-4 border-blue-600 border-t-transparent" />
            </div>
          ) : recentTokens.length === 0 ? (
            <div className="flex flex-col items-center py-12 text-gray-400">
              <ListOrdered className="h-12 w-12 mb-3" />
              <p className="text-sm">No tokens yet. Create your first token.</p>
              <Button className="mt-4" onClick={() => setNewTokenOpen(true)}>
                <Plus className="h-4 w-4 mr-2" /> New Token
              </Button>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Token ID</TableHead>
                  <TableHead>Patient</TableHead>
                  <TableHead>Priority</TableHead>
                  <TableHead>State</TableHead>
                  <TableHead>Created</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {recentTokens.map((token: Token) => (
                  <TableRow key={token.id}>
                    <TableCell className="font-mono text-xs">{token.tokenId?.slice(0, 8)}…</TableCell>
                    <TableCell className="text-sm">{token.patientName || token.patientId?.slice(0, 8) || '—'}</TableCell>
                    <TableCell>{getPriorityBadge(token.priority)}</TableCell>
                    <TableCell>
                      <Badge variant={getStateBadgeVariant(token.state)}>{token.state}</Badge>
                    </TableCell>
                    <TableCell className="text-sm text-gray-500">
                      {format(new Date(token.createdAt), 'MMM d, yyyy HH:mm')}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Quick links */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        {[
          { label: 'Patients', icon: Users, to: '/patients' },
          { label: 'Appointments', icon: Activity, to: '/appointments' },
          { label: 'Pharmacy', icon: CheckCircle, to: '/pharmacy' },
          { label: 'Analytics', icon: ListOrdered, to: '/analytics' },
        ].map(({ label, icon: Icon, to }) => (
          <button
            key={to}
            onClick={() => navigate(to)}
            className="flex flex-col items-center gap-2 rounded-lg border border-gray-200 bg-white p-4 hover:bg-gray-50 transition-colors"
          >
            <Icon className="h-6 w-6 text-blue-600" />
            <span className="text-sm font-medium text-gray-700">{label}</span>
          </button>
        ))}
      </div>

      {/* New Token Dialog */}
      <Dialog open={newTokenOpen} onOpenChange={setNewTokenOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create New Token</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Token ID (auto-generated)</Label>
              <div className="flex gap-2">
                <Input value={form.tokenId} readOnly className="font-mono text-xs" />
                <Button variant="outline" size="sm" onClick={() => setForm(f => ({ ...f, tokenId: crypto.randomUUID() }))}>
                  Regenerate
                </Button>
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="patientId">Patient ID (optional)</Label>
              <Input
                id="patientId"
                placeholder="Patient UUID"
                value={form.patientId}
                onChange={(e) => setForm(f => ({ ...f, patientId: e.target.value }))}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="queueId">Queue ID (optional)</Label>
              <Input
                id="queueId"
                placeholder="Queue UUID"
                value={form.queueId}
                onChange={(e) => setForm(f => ({ ...f, queueId: e.target.value }))}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="priority">Priority</Label>
              <Select
                id="priority"
                value={form.priority}
                onChange={(e) => setForm(f => ({ ...f, priority: e.target.value as 'NORMAL' | 'URGENT' | 'EMERGENCY' }))}
              >
                <option value="NORMAL">Normal</option>
                <option value="URGENT">Urgent</option>
                <option value="EMERGENCY">Emergency</option>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setNewTokenOpen(false)}>Cancel</Button>
            <Button
              onClick={() => createMutation.mutate({
                tokenId: form.tokenId,
                ...(form.patientId ? { patientId: form.patientId } : {}),
                ...(form.queueId ? { queueId: form.queueId } : {}),
                priority: form.priority,
              })}
              disabled={createMutation.isPending}
            >
              {createMutation.isPending ? 'Creating...' : 'Create Token'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
