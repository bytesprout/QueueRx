import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { format } from 'date-fns'
import { Plus, Calendar } from 'lucide-react'
import { getAppointments, createAppointment, updateAppointmentStatus } from '../lib/api/appointments'
import { Button } from '../components/ui/button'
import { Input } from '../components/ui/input'
import { Label } from '../components/ui/label'
import { Select } from '../components/ui/select'
import { Badge } from '../components/ui/badge'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../components/ui/table'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '../components/ui/dialog'
import ErrorBanner from '../components/ErrorBanner'
import type { Appointment } from '../types'

const APPOINTMENT_STATUSES = [
  'SCHEDULED', 'CHECKED_IN', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED', 'NO_SHOW',
]

function getStatusVariant(status: string): 'default' | 'secondary' | 'destructive' | 'outline' | 'success' | 'warning' | 'info' | 'error' {
  switch (status) {
    case 'SCHEDULED': return 'info'
    case 'CHECKED_IN': return 'warning'
    case 'IN_PROGRESS': return 'default'
    case 'COMPLETED': return 'success'
    case 'CANCELLED': return 'error'
    case 'NO_SHOW': return 'secondary'
    default: return 'outline'
  }
}

export default function Appointments() {
  const queryClient = useQueryClient()
  const [newOpen, setNewOpen] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [form, setForm] = useState({
    patientId: '',
    departmentId: '',
    doctorId: '',
    scheduledAt: '',
    type: 'SCHEDULED' as 'WALK_IN' | 'SCHEDULED',
  })

  const { data: appointments = [], isLoading } = useQuery({
    queryKey: ['appointments'],
    queryFn: getAppointments,
  })

  const createMutation = useMutation({
    mutationFn: createAppointment,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['appointments'] })
      setNewOpen(false)
      setForm({ patientId: '', departmentId: '', doctorId: '', scheduledAt: '', type: 'SCHEDULED' })
    },
    onError: (err: unknown) => {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message || 'Failed to create appointment'
      setError(msg)
    },
  })

  const statusMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) => updateAppointmentStatus(id, status),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['appointments'] }),
    onError: (err: unknown) => {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message || 'Failed to update status'
      setError(msg)
    },
  })

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Appointments</h1>
          <p className="text-sm text-gray-500">{appointments.length} appointments</p>
        </div>
        <Button onClick={() => setNewOpen(true)}>
          <Plus className="h-4 w-4 mr-2" /> New Appointment
        </Button>
      </div>

      {error && <ErrorBanner message={error} onDismiss={() => setError(null)} />}

      <div className="rounded-lg border bg-white shadow-sm">
        {isLoading ? (
          <div className="flex justify-center py-16">
            <span className="h-10 w-10 animate-spin rounded-full border-4 border-blue-600 border-t-transparent" />
          </div>
        ) : appointments.length === 0 ? (
          <div className="flex flex-col items-center py-16 text-gray-400">
            <Calendar className="h-12 w-12 mb-3" />
            <p className="text-base font-medium">No appointments scheduled</p>
            <Button className="mt-4" onClick={() => setNewOpen(true)}>
              <Plus className="h-4 w-4 mr-2" /> New Appointment
            </Button>
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Patient</TableHead>
                <TableHead>Department</TableHead>
                <TableHead>Scheduled At</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Update Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {appointments.map((apt: Appointment) => (
                <TableRow key={apt.id}>
                  <TableCell className="text-sm font-medium">
                    {apt.patientName || apt.patientId?.slice(0, 8)}
                  </TableCell>
                  <TableCell className="text-sm text-gray-600">
                    {apt.departmentName || apt.departmentId?.slice(0, 8)}
                  </TableCell>
                  <TableCell className="text-sm">
                    {format(new Date(apt.scheduledAt), 'MMM d, yyyy HH:mm')}
                  </TableCell>
                  <TableCell>
                    <Badge variant={apt.type === 'WALK_IN' ? 'warning' : 'info'}>
                      {apt.type.replace('_', ' ')}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <Badge variant={getStatusVariant(apt.status)}>{apt.status}</Badge>
                  </TableCell>
                  <TableCell>
                    <Select
                      value={apt.status}
                      onChange={(e) => statusMutation.mutate({ id: apt.id, status: e.target.value })}
                      className="w-40 h-8 text-xs"
                    >
                      {APPOINTMENT_STATUSES.map((s) => (
                        <option key={s} value={s}>{s}</option>
                      ))}
                    </Select>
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
            <DialogTitle>New Appointment</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Patient ID *</Label>
              <Input
                placeholder="Patient UUID"
                value={form.patientId}
                onChange={(e) => setForm(f => ({ ...f, patientId: e.target.value }))}
              />
            </div>
            <div className="space-y-2">
              <Label>Department ID *</Label>
              <Input
                placeholder="Department UUID"
                value={form.departmentId}
                onChange={(e) => setForm(f => ({ ...f, departmentId: e.target.value }))}
              />
            </div>
            <div className="space-y-2">
              <Label>Doctor ID (optional)</Label>
              <Input
                placeholder="Doctor UUID"
                value={form.doctorId}
                onChange={(e) => setForm(f => ({ ...f, doctorId: e.target.value }))}
              />
            </div>
            <div className="space-y-2">
              <Label>Scheduled At *</Label>
              <Input
                type="datetime-local"
                value={form.scheduledAt}
                onChange={(e) => setForm(f => ({ ...f, scheduledAt: e.target.value }))}
              />
            </div>
            <div className="space-y-2">
              <Label>Type</Label>
              <Select
                value={form.type}
                onChange={(e) => setForm(f => ({ ...f, type: e.target.value as 'WALK_IN' | 'SCHEDULED' }))}
              >
                <option value="SCHEDULED">Scheduled</option>
                <option value="WALK_IN">Walk In</option>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setNewOpen(false)}>Cancel</Button>
            <Button
              onClick={() => createMutation.mutate({
                patientId: form.patientId,
                departmentId: form.departmentId,
                ...(form.doctorId ? { doctorId: form.doctorId } : {}),
                scheduledAt: new Date(form.scheduledAt).toISOString(),
                type: form.type,
              })}
              disabled={createMutation.isPending || !form.patientId || !form.departmentId || !form.scheduledAt}
            >
              {createMutation.isPending ? 'Creating...' : 'Create Appointment'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
