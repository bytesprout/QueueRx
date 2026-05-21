import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { format, formatDistanceToNow } from 'date-fns'
import { Plus, Filter, Clock, User } from 'lucide-react'
import { getTokens, createToken, updateTokenState } from '../lib/api/queue'
import { Button } from '../components/ui/button'
import { Badge } from '../components/ui/badge'
import { Select } from '../components/ui/select'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '../components/ui/dialog'
import { Input } from '../components/ui/input'
import { Label } from '../components/ui/label'
import ErrorBanner from '../components/ErrorBanner'
import type { Token, TokenState } from '../types'

const STATE_OPTIONS: TokenState[] = [
  'REGISTERED', 'WAITING', 'CALLED', 'ACTIVE', 'ON_HOLD',
  'COMPLETED', 'REFERRED', 'PHARMACY_QUEUE', 'MEDICINE_READY', 'COLLECTED', 'NO_SHOW',
]

function getPriorityClass(priority: string) {
  switch (priority) {
    case 'EMERGENCY': return 'border-l-4 border-l-red-500'
    case 'URGENT': return 'border-l-4 border-l-yellow-500'
    default: return 'border-l-4 border-l-gray-200'
  }
}

function getStateBadgeVariant(state: string): 'default' | 'secondary' | 'destructive' | 'outline' | 'success' | 'warning' | 'info' | 'error' {
  switch (state) {
    case 'WAITING': return 'warning'
    case 'CALLED': return 'info'
    case 'ACTIVE': return 'success'
    case 'COMPLETED': return 'secondary'
    case 'NO_SHOW': return 'error'
    case 'ON_HOLD': return 'warning'
    case 'REFERRED': return 'info'
    default: return 'outline'
  }
}

function getNextActions(state: TokenState): { label: string; nextState: string; variant?: 'default' | 'destructive' | 'outline' | 'secondary' }[] {
  switch (state) {
    case 'REGISTERED':
      return [{ label: 'Move to Waiting', nextState: 'WAITING' }]
    case 'WAITING':
      return [{ label: 'Call Now', nextState: 'CALLED' }]
    case 'CALLED':
      return [
        { label: 'Mark Active', nextState: 'ACTIVE' },
        { label: 'No Show', nextState: 'NO_SHOW', variant: 'destructive' },
      ]
    case 'ACTIVE':
      return [
        { label: 'Complete', nextState: 'COMPLETED', variant: 'default' },
        { label: 'On Hold', nextState: 'ON_HOLD', variant: 'secondary' },
        { label: 'Refer', nextState: 'REFERRED', variant: 'outline' },
        { label: 'Send to Pharmacy', nextState: 'PHARMACY_QUEUE', variant: 'outline' },
      ]
    case 'ON_HOLD':
      return [{ label: 'Resume', nextState: 'ACTIVE' }]
    default:
      return []
  }
}

export default function Queue() {
  const queryClient = useQueryClient()
  const [stateFilter, setStateFilter] = useState<string>('ALL')
  const [priorityFilter, setPriorityFilter] = useState<string>('ALL')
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
    refetchInterval: 15_000,
  })

  const stateMutation = useMutation({
    mutationFn: ({ tokenId, nextState }: { tokenId: string; nextState: string }) =>
      updateTokenState(tokenId, nextState),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['tokens'] }),
    onError: (err: unknown) => {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message || 'Failed to update token state'
      setError(msg)
    },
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

  const filtered = tokens.filter((t) => {
    const stateOk = stateFilter === 'ALL' || t.state === stateFilter
    const priOk = priorityFilter === 'ALL' || t.priority === priorityFilter
    return stateOk && priOk
  })

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Queue Management</h1>
          <p className="text-sm text-gray-500">{tokens.length} total tokens</p>
        </div>
        <Button onClick={() => setNewTokenOpen(true)}>
          <Plus className="h-4 w-4 mr-2" /> New Token
        </Button>
      </div>

      {error && <ErrorBanner message={error} onDismiss={() => setError(null)} />}

      {/* Filters */}
      <div className="flex flex-wrap gap-3 items-center">
        <Filter className="h-4 w-4 text-gray-500" />
        <div className="flex items-center gap-2">
          <label className="text-sm text-gray-600">State:</label>
          <Select value={stateFilter} onChange={(e) => setStateFilter(e.target.value)} className="w-44">
            <option value="ALL">All States</option>
            {STATE_OPTIONS.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </Select>
        </div>
        <div className="flex items-center gap-2">
          <label className="text-sm text-gray-600">Priority:</label>
          <Select value={priorityFilter} onChange={(e) => setPriorityFilter(e.target.value)} className="w-36">
            <option value="ALL">All</option>
            <option value="NORMAL">Normal</option>
            <option value="URGENT">Urgent</option>
            <option value="EMERGENCY">Emergency</option>
          </Select>
        </div>
        <span className="text-sm text-gray-500">{filtered.length} shown</span>
      </div>

      {/* Token cards */}
      {isLoading ? (
        <div className="flex justify-center py-16">
          <span className="h-10 w-10 animate-spin rounded-full border-4 border-blue-600 border-t-transparent" />
        </div>
      ) : filtered.length === 0 ? (
        <div className="flex flex-col items-center py-16 text-gray-400">
          <Clock className="h-12 w-12 mb-3" />
          <p className="text-base font-medium">No tokens match the current filter</p>
          <Button className="mt-4" onClick={() => setNewTokenOpen(true)}>
            <Plus className="h-4 w-4 mr-2" /> New Token
          </Button>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((token: Token) => {
            const actions = getNextActions(token.state)
            return (
              <div
                key={token.id}
                className={`bg-white rounded-lg border shadow-sm p-4 space-y-3 ${getPriorityClass(token.priority)}`}
              >
                <div className="flex items-start justify-between">
                  <div>
                    <p className="font-mono text-xs text-gray-400">#{token.tokenId?.slice(0, 8)}</p>
                    <p className="font-semibold text-gray-900 mt-0.5">
                      {token.tokenNumber || token.tokenId?.slice(0, 12)}
                    </p>
                  </div>
                  <Badge variant={getStateBadgeVariant(token.state)}>{token.state}</Badge>
                </div>

                <div className="flex items-center gap-4 text-sm text-gray-600">
                  <div className="flex items-center gap-1">
                    <User className="h-3.5 w-3.5" />
                    <span>{token.patientName || token.patientId?.slice(0, 8) || 'No patient'}</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <Clock className="h-3.5 w-3.5" />
                    <span>{formatDistanceToNow(new Date(token.createdAt), { addSuffix: true })}</span>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  {token.priority !== 'NORMAL' && (
                    <Badge variant={token.priority === 'EMERGENCY' ? 'error' : 'warning'}>
                      {token.priority}
                    </Badge>
                  )}
                  <span className="text-xs text-gray-400">
                    {format(new Date(token.createdAt), 'HH:mm')}
                  </span>
                </div>

                {actions.length > 0 && (
                  <div className="flex flex-wrap gap-2 pt-1 border-t border-gray-100">
                    {actions.map(({ label, nextState, variant = 'default' }) => (
                      <Button
                        key={nextState}
                        size="sm"
                        variant={variant}
                        disabled={stateMutation.isPending}
                        onClick={() => stateMutation.mutate({ tokenId: token.tokenId || token.id, nextState })}
                      >
                        {label}
                      </Button>
                    ))}
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}

      {/* New Token Dialog */}
      <Dialog open={newTokenOpen} onOpenChange={setNewTokenOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create New Token</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Token ID</Label>
              <div className="flex gap-2">
                <Input value={form.tokenId} readOnly className="font-mono text-xs" />
                <Button variant="outline" size="sm" onClick={() => setForm(f => ({ ...f, tokenId: crypto.randomUUID() }))}>
                  New
                </Button>
              </div>
            </div>
            <div className="space-y-2">
              <Label>Patient ID (optional)</Label>
              <Input
                placeholder="Patient UUID"
                value={form.patientId}
                onChange={(e) => setForm(f => ({ ...f, patientId: e.target.value }))}
              />
            </div>
            <div className="space-y-2">
              <Label>Queue ID (optional)</Label>
              <Input
                placeholder="Queue UUID"
                value={form.queueId}
                onChange={(e) => setForm(f => ({ ...f, queueId: e.target.value }))}
              />
            </div>
            <div className="space-y-2">
              <Label>Priority</Label>
              <Select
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
