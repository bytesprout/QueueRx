import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { format } from 'date-fns'
import { Plus, Shield, Trash2, Pencil } from 'lucide-react'
import { getTenants, createTenant, deleteTenant } from '../lib/api/admin'
import { useAuthStore } from '../store/auth'
import { Button } from '../components/ui/button'
import { Input } from '../components/ui/input'
import { Label } from '../components/ui/label'
import { Select } from '../components/ui/select'
import { Badge } from '../components/ui/badge'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../components/ui/table'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '../components/ui/dialog'
import ErrorBanner from '../components/ErrorBanner'
import type { Tenant } from '../types'

const PLANS = ['FREE', 'BASIC', 'PROFESSIONAL', 'ENTERPRISE']

export default function Admin() {
  const user = useAuthStore((s) => s.user)
  const queryClient = useQueryClient()
  const [newOpen, setNewOpen] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [form, setForm] = useState({ name: '', plan: 'BASIC' })

  const { data: tenants = [], isLoading } = useQuery({
    queryKey: ['tenants'],
    queryFn: getTenants,
    enabled: user?.role === 'SUPER_ADMIN',
  })

  const createMutation = useMutation({
    mutationFn: createTenant,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tenants'] })
      setNewOpen(false)
      setForm({ name: '', plan: 'BASIC' })
    },
    onError: (err: unknown) => {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message || 'Failed to create tenant'
      setError(msg)
    },
  })

  const deleteMutation = useMutation({
    mutationFn: deleteTenant,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['tenants'] }),
    onError: (err: unknown) => {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message || 'Failed to delete tenant'
      setError(msg)
    },
  })

  if (user?.role !== 'SUPER_ADMIN') {
    return (
      <div className="flex flex-col items-center py-24 text-gray-400">
        <Shield className="h-16 w-16 mb-4" />
        <h2 className="text-xl font-semibold text-gray-700">Access Restricted</h2>
        <p className="mt-2 text-sm">This page is only accessible to Super Admins.</p>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Admin Panel</h1>
          <p className="text-sm text-gray-500">Manage tenants and system configuration</p>
        </div>
        <Button onClick={() => setNewOpen(true)}>
          <Plus className="h-4 w-4 mr-2" /> New Tenant
        </Button>
      </div>

      {error && <ErrorBanner message={error} onDismiss={() => setError(null)} />}

      <div className="rounded-lg border bg-white shadow-sm">
        <div className="px-6 py-4 border-b border-gray-100">
          <h2 className="text-base font-semibold text-gray-900">Tenants</h2>
          <p className="text-sm text-gray-500">{tenants.length} registered tenants</p>
        </div>
        {isLoading ? (
          <div className="flex justify-center py-16">
            <span className="h-10 w-10 animate-spin rounded-full border-4 border-blue-600 border-t-transparent" />
          </div>
        ) : tenants.length === 0 ? (
          <div className="flex flex-col items-center py-16 text-gray-400">
            <Shield className="h-12 w-12 mb-3" />
            <p className="text-base font-medium">No tenants yet</p>
            <Button className="mt-4" onClick={() => setNewOpen(true)}>
              <Plus className="h-4 w-4 mr-2" /> Create First Tenant
            </Button>
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>ID</TableHead>
                <TableHead>Name</TableHead>
                <TableHead>Plan</TableHead>
                <TableHead>Created</TableHead>
                <TableHead>Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {tenants.map((tenant: Tenant) => (
                <TableRow key={tenant.id}>
                  <TableCell className="font-mono text-xs text-gray-500">{tenant.id?.slice(0, 12)}…</TableCell>
                  <TableCell className="font-medium">{tenant.name}</TableCell>
                  <TableCell>
                    <Badge variant={tenant.plan === 'ENTERPRISE' ? 'default' : tenant.plan === 'PROFESSIONAL' ? 'info' : 'secondary'}>
                      {tenant.plan}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-sm text-gray-500">
                    {format(new Date(tenant.createdAt), 'MMM d, yyyy')}
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      <Button variant="ghost" size="icon" className="h-8 w-8">
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 text-red-600 hover:bg-red-50"
                        onClick={() => {
                          if (confirm(`Delete tenant "${tenant.name}"?`)) {
                            deleteMutation.mutate(tenant.id)
                          }
                        }}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </div>

      <Dialog open={newOpen} onOpenChange={setNewOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create New Tenant</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Tenant Name *</Label>
              <Input
                placeholder="Hospital Group Name"
                value={form.name}
                onChange={(e) => setForm(f => ({ ...f, name: e.target.value }))}
              />
            </div>
            <div className="space-y-2">
              <Label>Plan</Label>
              <Select
                value={form.plan}
                onChange={(e) => setForm(f => ({ ...f, plan: e.target.value }))}
              >
                {PLANS.map((p) => (
                  <option key={p} value={p}>{p}</option>
                ))}
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setNewOpen(false)}>Cancel</Button>
            <Button
              onClick={() => createMutation.mutate({ name: form.name, plan: form.plan })}
              disabled={createMutation.isPending || !form.name}
            >
              {createMutation.isPending ? 'Creating...' : 'Create Tenant'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
