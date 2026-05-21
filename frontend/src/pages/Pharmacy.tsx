import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { format } from 'date-fns'
import { Plus, Pill, ArrowRight } from 'lucide-react'
import { getPharmacyTokens, createPharmacyToken, updatePharmacyTokenStatus } from '../lib/api/pharmacy'
import { Button } from '../components/ui/button'
import { Input } from '../components/ui/input'
import { Label } from '../components/ui/label'
import { Badge } from '../components/ui/badge'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../components/ui/table'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '../components/ui/dialog'
import ErrorBanner from '../components/ErrorBanner'
import type { PharmacyToken } from '../types'

type PharmacyStatus = 'PENDING' | 'PREPARING' | 'READY' | 'DISPENSED'

const PIPELINE: PharmacyStatus[] = ['PENDING', 'PREPARING', 'READY', 'DISPENSED']

function getStatusVariant(status: string): 'default' | 'secondary' | 'success' | 'warning' | 'info' {
  switch (status) {
    case 'PENDING': return 'secondary'
    case 'PREPARING': return 'warning'
    case 'READY': return 'info'
    case 'DISPENSED': return 'success'
    default: return 'default'
  }
}

function getNextStatus(current: PharmacyStatus): PharmacyStatus | null {
  const idx = PIPELINE.indexOf(current)
  return idx < PIPELINE.length - 1 ? PIPELINE[idx + 1] : null
}

export default function Pharmacy() {
  const queryClient = useQueryClient()
  const [newOpen, setNewOpen] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [form, setForm] = useState({
    tokenId: crypto.randomUUID(),
    patientId: '',
    prescriptionId: '',
  })

  const { data: tokens = [], isLoading } = useQuery({
    queryKey: ['pharmacy-tokens'],
    queryFn: getPharmacyTokens,
    refetchInterval: 15_000,
  })

  const statusMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: PharmacyStatus }) =>
      updatePharmacyTokenStatus(id, status),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['pharmacy-tokens'] }),
    onError: (err: unknown) => {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message || 'Failed to update status'
      setError(msg)
    },
  })

  const createMutation = useMutation({
    mutationFn: createPharmacyToken,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['pharmacy-tokens'] })
      setNewOpen(false)
      setForm({ tokenId: crypto.randomUUID(), patientId: '', prescriptionId: '' })
    },
    onError: (err: unknown) => {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message || 'Failed to create pharmacy token'
      setError(msg)
    },
  })

  // Group tokens by status for the pipeline view
  const grouped = PIPELINE.reduce<Record<string, PharmacyToken[]>>((acc, s) => {
    acc[s] = tokens.filter((t) => t.status === s)
    return acc
  }, {} as Record<string, PharmacyToken[]>)

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Pharmacy Queue</h1>
          <p className="text-sm text-gray-500">{tokens.length} total pharmacy tokens</p>
        </div>
        <Button onClick={() => setNewOpen(true)}>
          <Plus className="h-4 w-4 mr-2" /> New Pharmacy Token
        </Button>
      </div>

      {error && <ErrorBanner message={error} onDismiss={() => setError(null)} />}

      {/* Status Pipeline */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {PIPELINE.map((status, i) => (
          <div key={status} className="relative">
            <div className="rounded-lg border bg-white p-4 shadow-sm">
              <div className="flex items-center justify-between mb-3">
                <Badge variant={getStatusVariant(status)}>{status}</Badge>
                <span className="text-2xl font-bold text-gray-900">{grouped[status].length}</span>
              </div>
              <div className="space-y-2 max-h-32 overflow-y-auto">
                {grouped[status].slice(0, 3).map((t) => (
                  <div key={t.id} className="text-xs text-gray-500 truncate">
                    #{t.tokenId?.slice(0, 8)} {t.patientName ? `· ${t.patientName}` : ''}
                  </div>
                ))}
                {grouped[status].length > 3 && (
                  <div className="text-xs text-gray-400">+{grouped[status].length - 3} more</div>
                )}
              </div>
            </div>
            {i < PIPELINE.length - 1 && (
              <div className="hidden lg:flex absolute -right-2 top-1/2 -translate-y-1/2 z-10">
                <ArrowRight className="h-4 w-4 text-gray-400" />
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Token table */}
      <div className="rounded-lg border bg-white shadow-sm">
        {isLoading ? (
          <div className="flex justify-center py-16">
            <span className="h-10 w-10 animate-spin rounded-full border-4 border-blue-600 border-t-transparent" />
          </div>
        ) : tokens.length === 0 ? (
          <div className="flex flex-col items-center py-16 text-gray-400">
            <Pill className="h-12 w-12 mb-3" />
            <p className="text-base font-medium">No pharmacy tokens yet</p>
            <Button className="mt-4" onClick={() => setNewOpen(true)}>
              <Plus className="h-4 w-4 mr-2" /> New Pharmacy Token
            </Button>
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Token ID</TableHead>
                <TableHead>Patient</TableHead>
                <TableHead>Prescription</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Created</TableHead>
                <TableHead>Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {tokens.map((token: PharmacyToken) => {
                const next = getNextStatus(token.status)
                return (
                  <TableRow key={token.id}>
                    <TableCell className="font-mono text-xs">{token.tokenId?.slice(0, 8)}…</TableCell>
                    <TableCell className="text-sm">{token.patientName || token.patientId?.slice(0, 8) || '—'}</TableCell>
                    <TableCell className="text-sm font-mono">{token.prescriptionId?.slice(0, 8) || '—'}</TableCell>
                    <TableCell>
                      <Badge variant={getStatusVariant(token.status)}>{token.status}</Badge>
                    </TableCell>
                    <TableCell className="text-sm text-gray-500">
                      {format(new Date(token.createdAt), 'MMM d, yyyy HH:mm')}
                    </TableCell>
                    <TableCell>
                      {next && (
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={statusMutation.isPending}
                          onClick={() => statusMutation.mutate({ id: token.id, status: next })}
                        >
                          → {next}
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
        )}
      </div>

      <Dialog open={newOpen} onOpenChange={setNewOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>New Pharmacy Token</DialogTitle>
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
              <Label>Prescription ID (optional)</Label>
              <Input
                placeholder="Prescription UUID"
                value={form.prescriptionId}
                onChange={(e) => setForm(f => ({ ...f, prescriptionId: e.target.value }))}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setNewOpen(false)}>Cancel</Button>
            <Button
              onClick={() => createMutation.mutate({
                tokenId: form.tokenId,
                ...(form.patientId ? { patientId: form.patientId } : {}),
                ...(form.prescriptionId ? { prescriptionId: form.prescriptionId } : {}),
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
