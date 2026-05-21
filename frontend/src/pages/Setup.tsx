import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { format } from 'date-fns'
import { Plus, Trash2, Settings, Building2, GitBranch, LayoutGrid, Monitor, Users } from 'lucide-react'
import {
  getHospitals, createHospital, deleteHospital,
  getBranches, createBranch, deleteBranch,
  getDepartments, createDepartment, deleteDepartment,
  getCounters, createCounter, deleteCounter,
  getUsers, createUser, deleteUser,
} from '../lib/api/setup'
import { useAuthStore } from '../store/auth'
import { Button } from '../components/ui/button'
import { Input } from '../components/ui/input'
import { Label } from '../components/ui/label'
import { Select } from '../components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../components/ui/table'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '../components/ui/dialog'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '../components/ui/tabs'
import ErrorBanner from '../components/ErrorBanner'

const ROLES = [
  'SUPER_ADMIN', 'TENANT_ADMIN', 'HOSPITAL_ADMIN', 'BRANCH_MANAGER', 'DOCTOR',
  'NURSE', 'RECEPTIONIST', 'PHARMACIST', 'PHARMACY_MANAGER', 'LAB_TECHNICIAN',
  'RADIOLOGIST', 'SIGNAGE_MANAGER', 'AUDIT_VIEWER',
]

export default function Setup() {
  const user = useAuthStore((s) => s.user)
  const [tab, setTab] = useState('hospitals')
  const [error, setError] = useState<string | null>(null)

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Hospital Setup</h1>
        <p className="text-sm text-gray-500">Configure hospitals, branches, departments, counters, and users</p>
      </div>

      {error && <ErrorBanner message={error} onDismiss={() => setError(null)} />}

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList>
          <TabsTrigger value="hospitals"><Building2 className="h-4 w-4 mr-1.5" />Hospitals</TabsTrigger>
          <TabsTrigger value="branches"><GitBranch className="h-4 w-4 mr-1.5" />Branches</TabsTrigger>
          <TabsTrigger value="departments"><LayoutGrid className="h-4 w-4 mr-1.5" />Departments</TabsTrigger>
          <TabsTrigger value="counters"><Monitor className="h-4 w-4 mr-1.5" />Counters</TabsTrigger>
          <TabsTrigger value="users"><Users className="h-4 w-4 mr-1.5" />Users</TabsTrigger>
        </TabsList>

        <TabsContent value="hospitals">
          <HospitalsTab user={user} setError={setError} />
        </TabsContent>
        <TabsContent value="branches">
          <BranchesTab user={user} setError={setError} />
        </TabsContent>
        <TabsContent value="departments">
          <DepartmentsTab user={user} setError={setError} />
        </TabsContent>
        <TabsContent value="counters">
          <CountersTab user={user} setError={setError} />
        </TabsContent>
        <TabsContent value="users">
          <UsersTab user={user} setError={setError} />
        </TabsContent>
      </Tabs>
    </div>
  )
}

type UserType = { userId: string; role: string; tenantId: string; hospitalId: string; branchId?: string; username?: string } | null

function HospitalsTab({ user, setError }: { user: UserType; setError: (e: string | null) => void }) {
  const qc = useQueryClient()
  const [open, setOpen] = useState(false)
  const [form, setForm] = useState({ name: '', tenantId: user?.tenantId || '', address: '' })

  const { data: items = [], isLoading } = useQuery({ queryKey: ['hospitals'], queryFn: getHospitals })

  const createMut = useMutation({
    mutationFn: createHospital,
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['hospitals'] }); setOpen(false); setForm({ name: '', tenantId: user?.tenantId || '', address: '' }) },
    onError: (e: unknown) => setError((e as { response?: { data?: { message?: string } } })?.response?.data?.message || 'Error'),
  })

  const deleteMut = useMutation({
    mutationFn: deleteHospital,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['hospitals'] }),
    onError: (e: unknown) => setError((e as { response?: { data?: { message?: string } } })?.response?.data?.message || 'Error'),
  })

  return (
    <CrudTable
      title="Hospitals"
      columns={['Name', 'Tenant ID', 'Address', 'Created']}
      items={items}
      isLoading={isLoading}
      onNew={() => setOpen(true)}
      onDelete={(id) => { if (confirm('Delete hospital?')) deleteMut.mutate(id) }}
      renderRow={(item) => [item.name, item.tenantId?.slice(0, 12) + '…', item.address || '—', format(new Date(item.createdAt), 'MMM d, yyyy')]}
      icon={<Building2 className="h-12 w-12 mb-3 text-gray-300" />}
      emptyText="No hospitals yet"
    >
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Add Hospital</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <FormField label="Name *"><Input value={form.name} onChange={(e) => setForm(f => ({ ...f, name: e.target.value }))} placeholder="Hospital name" /></FormField>
            <FormField label="Tenant ID *"><Input value={form.tenantId} onChange={(e) => setForm(f => ({ ...f, tenantId: e.target.value }))} placeholder="Tenant UUID" /></FormField>
            <FormField label="Address"><Input value={form.address} onChange={(e) => setForm(f => ({ ...f, address: e.target.value }))} placeholder="Street address" /></FormField>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button onClick={() => createMut.mutate({ name: form.name, tenantId: form.tenantId, ...(form.address ? { address: form.address } : {}) })} disabled={createMut.isPending || !form.name}>
              {createMut.isPending ? 'Adding...' : 'Add Hospital'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </CrudTable>
  )
}

function BranchesTab({ user, setError }: { user: UserType; setError: (e: string | null) => void }) {
  const qc = useQueryClient()
  const [open, setOpen] = useState(false)
  const [form, setForm] = useState({ name: '', hospitalId: user?.hospitalId || '', address: '' })

  const { data: items = [], isLoading } = useQuery({ queryKey: ['branches'], queryFn: getBranches })

  const createMut = useMutation({
    mutationFn: createBranch,
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['branches'] }); setOpen(false); setForm({ name: '', hospitalId: user?.hospitalId || '', address: '' }) },
    onError: (e: unknown) => setError((e as { response?: { data?: { message?: string } } })?.response?.data?.message || 'Error'),
  })

  const deleteMut = useMutation({
    mutationFn: deleteBranch,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['branches'] }),
    onError: (e: unknown) => setError((e as { response?: { data?: { message?: string } } })?.response?.data?.message || 'Error'),
  })

  return (
    <CrudTable
      title="Branches"
      columns={['Name', 'Hospital ID', 'Address', 'Created']}
      items={items}
      isLoading={isLoading}
      onNew={() => setOpen(true)}
      onDelete={(id) => { if (confirm('Delete branch?')) deleteMut.mutate(id) }}
      renderRow={(item) => [item.name, item.hospitalId?.slice(0, 12) + '…', item.address || '—', format(new Date(item.createdAt), 'MMM d, yyyy')]}
      icon={<GitBranch className="h-12 w-12 mb-3 text-gray-300" />}
      emptyText="No branches yet"
    >
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Add Branch</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <FormField label="Name *"><Input value={form.name} onChange={(e) => setForm(f => ({ ...f, name: e.target.value }))} placeholder="Branch name" /></FormField>
            <FormField label="Hospital ID *"><Input value={form.hospitalId} onChange={(e) => setForm(f => ({ ...f, hospitalId: e.target.value }))} placeholder="Hospital UUID" /></FormField>
            <FormField label="Address"><Input value={form.address} onChange={(e) => setForm(f => ({ ...f, address: e.target.value }))} placeholder="Street address" /></FormField>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button onClick={() => createMut.mutate({ name: form.name, hospitalId: form.hospitalId, ...(form.address ? { address: form.address } : {}) })} disabled={createMut.isPending || !form.name}>
              {createMut.isPending ? 'Adding...' : 'Add Branch'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </CrudTable>
  )
}

function DepartmentsTab({ user, setError }: { user: UserType; setError: (e: string | null) => void }) {
  const qc = useQueryClient()
  const [open, setOpen] = useState(false)
  const [form, setForm] = useState({ name: '', branchId: user?.branchId || '', description: '' })

  const { data: items = [], isLoading } = useQuery({ queryKey: ['departments'], queryFn: getDepartments })

  const createMut = useMutation({
    mutationFn: createDepartment,
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['departments'] }); setOpen(false); setForm({ name: '', branchId: user?.branchId || '', description: '' }) },
    onError: (e: unknown) => setError((e as { response?: { data?: { message?: string } } })?.response?.data?.message || 'Error'),
  })

  const deleteMut = useMutation({
    mutationFn: deleteDepartment,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['departments'] }),
    onError: (e: unknown) => setError((e as { response?: { data?: { message?: string } } })?.response?.data?.message || 'Error'),
  })

  return (
    <CrudTable
      title="Departments"
      columns={['Name', 'Branch ID', 'Description', 'Created']}
      items={items}
      isLoading={isLoading}
      onNew={() => setOpen(true)}
      onDelete={(id) => { if (confirm('Delete department?')) deleteMut.mutate(id) }}
      renderRow={(item) => [item.name, item.branchId?.slice(0, 12) + '…', item.description || '—', format(new Date(item.createdAt), 'MMM d, yyyy')]}
      icon={<LayoutGrid className="h-12 w-12 mb-3 text-gray-300" />}
      emptyText="No departments yet"
    >
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Add Department</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <FormField label="Name *"><Input value={form.name} onChange={(e) => setForm(f => ({ ...f, name: e.target.value }))} placeholder="Department name" /></FormField>
            <FormField label="Branch ID *"><Input value={form.branchId} onChange={(e) => setForm(f => ({ ...f, branchId: e.target.value }))} placeholder="Branch UUID" /></FormField>
            <FormField label="Description"><Input value={form.description} onChange={(e) => setForm(f => ({ ...f, description: e.target.value }))} placeholder="Optional description" /></FormField>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button onClick={() => createMut.mutate({ name: form.name, branchId: form.branchId, ...(form.description ? { description: form.description } : {}) })} disabled={createMut.isPending || !form.name}>
              {createMut.isPending ? 'Adding...' : 'Add Department'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </CrudTable>
  )
}

function CountersTab({ user, setError }: { user: UserType; setError: (e: string | null) => void }) {
  const qc = useQueryClient()
  const [open, setOpen] = useState(false)
  const [form, setForm] = useState({ name: '', branchId: user?.branchId || '', departmentId: '' })

  const { data: items = [], isLoading } = useQuery({ queryKey: ['counters'], queryFn: getCounters })

  const createMut = useMutation({
    mutationFn: createCounter,
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['counters'] }); setOpen(false); setForm({ name: '', branchId: user?.branchId || '', departmentId: '' }) },
    onError: (e: unknown) => setError((e as { response?: { data?: { message?: string } } })?.response?.data?.message || 'Error'),
  })

  const deleteMut = useMutation({
    mutationFn: deleteCounter,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['counters'] }),
    onError: (e: unknown) => setError((e as { response?: { data?: { message?: string } } })?.response?.data?.message || 'Error'),
  })

  return (
    <CrudTable
      title="Counters"
      columns={['Name', 'Branch ID', 'Department ID', 'Created']}
      items={items}
      isLoading={isLoading}
      onNew={() => setOpen(true)}
      onDelete={(id) => { if (confirm('Delete counter?')) deleteMut.mutate(id) }}
      renderRow={(item) => [item.name, item.branchId?.slice(0, 12) + '…', item.departmentId?.slice(0, 12) + '…' || '—', format(new Date(item.createdAt), 'MMM d, yyyy')]}
      icon={<Monitor className="h-12 w-12 mb-3 text-gray-300" />}
      emptyText="No counters yet"
    >
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Add Counter</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <FormField label="Name *"><Input value={form.name} onChange={(e) => setForm(f => ({ ...f, name: e.target.value }))} placeholder="Counter name e.g. Counter 1" /></FormField>
            <FormField label="Branch ID *"><Input value={form.branchId} onChange={(e) => setForm(f => ({ ...f, branchId: e.target.value }))} placeholder="Branch UUID" /></FormField>
            <FormField label="Department ID (optional)"><Input value={form.departmentId} onChange={(e) => setForm(f => ({ ...f, departmentId: e.target.value }))} placeholder="Department UUID" /></FormField>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button onClick={() => createMut.mutate({ name: form.name, branchId: form.branchId, ...(form.departmentId ? { departmentId: form.departmentId } : {}) })} disabled={createMut.isPending || !form.name}>
              {createMut.isPending ? 'Adding...' : 'Add Counter'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </CrudTable>
  )
}

function UsersTab({ user, setError }: { user: UserType; setError: (e: string | null) => void }) {
  const qc = useQueryClient()
  const [open, setOpen] = useState(false)
  const [form, setForm] = useState({
    username: '', password: '', role: 'RECEPTIONIST',
    tenantId: user?.tenantId || '', hospitalId: user?.hospitalId || '', branchId: '',
  })

  const { data: items = [], isLoading } = useQuery({ queryKey: ['users'], queryFn: getUsers })

  const createMut = useMutation({
    mutationFn: createUser,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['users'] })
      setOpen(false)
      setForm({ username: '', password: '', role: 'RECEPTIONIST', tenantId: user?.tenantId || '', hospitalId: user?.hospitalId || '', branchId: '' })
    },
    onError: (e: unknown) => setError((e as { response?: { data?: { message?: string } } })?.response?.data?.message || 'Error'),
  })

  const deleteMut = useMutation({
    mutationFn: deleteUser,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['users'] }),
    onError: (e: unknown) => setError((e as { response?: { data?: { message?: string } } })?.response?.data?.message || 'Error'),
  })

  return (
    <CrudTable
      title="Users"
      columns={['Username', 'Role', 'Tenant ID', 'Created']}
      items={items}
      isLoading={isLoading}
      onNew={() => setOpen(true)}
      onDelete={(id) => { if (confirm('Delete user?')) deleteMut.mutate(id) }}
      renderRow={(item) => [item.username, item.role, item.tenantId?.slice(0, 12) + '…', format(new Date(item.createdAt), 'MMM d, yyyy')]}
      icon={<Users className="h-12 w-12 mb-3 text-gray-300" />}
      emptyText="No users yet"
    >
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Add User</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <FormField label="Username *"><Input value={form.username} onChange={(e) => setForm(f => ({ ...f, username: e.target.value }))} placeholder="username" /></FormField>
            <FormField label="Password *"><Input type="password" value={form.password} onChange={(e) => setForm(f => ({ ...f, password: e.target.value }))} placeholder="Password (min 6 chars)" /></FormField>
            <FormField label="Role">
              <Select value={form.role} onChange={(e) => setForm(f => ({ ...f, role: e.target.value }))}>
                {ROLES.map((r) => <option key={r} value={r}>{r}</option>)}
              </Select>
            </FormField>
            <FormField label="Tenant ID *"><Input value={form.tenantId} onChange={(e) => setForm(f => ({ ...f, tenantId: e.target.value }))} placeholder="Tenant UUID" /></FormField>
            <FormField label="Hospital ID"><Input value={form.hospitalId} onChange={(e) => setForm(f => ({ ...f, hospitalId: e.target.value }))} placeholder="Hospital UUID" /></FormField>
            <FormField label="Branch ID (optional)"><Input value={form.branchId} onChange={(e) => setForm(f => ({ ...f, branchId: e.target.value }))} placeholder="Branch UUID" /></FormField>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button
              onClick={() => createMut.mutate({
                username: form.username, password: form.password, role: form.role,
                tenantId: form.tenantId,
                ...(form.hospitalId ? { hospitalId: form.hospitalId } : {}),
                ...(form.branchId ? { branchId: form.branchId } : {}),
              })}
              disabled={createMut.isPending || !form.username || !form.password}
            >
              {createMut.isPending ? 'Adding...' : 'Add User'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </CrudTable>
  )
}

function FormField({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-2">
      <Label>{label}</Label>
      {children}
    </div>
  )
}

interface CrudTableProps<T extends { id: string }> {
  title: string
  columns: string[]
  items: T[]
  isLoading: boolean
  onNew: () => void
  onDelete: (id: string) => void
  renderRow: (item: T) => (string | undefined)[]
  icon: React.ReactNode
  emptyText: string
  children?: React.ReactNode
}

function CrudTable<T extends { id: string }>({ title, columns, items, isLoading, onNew, onDelete, renderRow, icon, emptyText, children }: CrudTableProps<T>) {
  return (
    <div className="rounded-lg border bg-white shadow-sm mt-4">
      <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
        <div>
          <h2 className="text-base font-semibold text-gray-900">{title}</h2>
          <p className="text-sm text-gray-500">{items.length} {title.toLowerCase()}</p>
        </div>
        <Button size="sm" onClick={onNew}>
          <Plus className="h-4 w-4 mr-1.5" /> Add {title.slice(0, -1)}
        </Button>
      </div>
      {isLoading ? (
        <div className="flex justify-center py-12">
          <span className="h-8 w-8 animate-spin rounded-full border-4 border-blue-600 border-t-transparent" />
        </div>
      ) : items.length === 0 ? (
        <div className="flex flex-col items-center py-12 text-gray-400">
          {icon}
          <p className="text-sm">{emptyText}</p>
          <Button className="mt-3" size="sm" onClick={onNew}>
            <Plus className="h-4 w-4 mr-1.5" /> Add first
          </Button>
        </div>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              {columns.map((col) => <TableHead key={col}>{col}</TableHead>)}
              <TableHead>Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {items.map((item) => (
              <TableRow key={item.id}>
                {renderRow(item).map((val, i) => (
                  <TableCell key={i} className="text-sm">{val}</TableCell>
                ))}
                <TableCell>
                  <Button
                    variant="ghost" size="icon" className="h-8 w-8 text-red-600 hover:bg-red-50"
                    onClick={() => onDelete(item.id)}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
      {children}
    </div>
  )
}
