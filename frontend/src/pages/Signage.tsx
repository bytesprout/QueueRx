import { useState, useRef } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { format } from 'date-fns'
import {
  Upload, Trash2, Film, Image, Plus, ChevronUp, ChevronDown, Monitor, Clock, Link, ExternalLink,
} from 'lucide-react'
import {
  listMedia, uploadMedia, deleteMedia,
  listPlaylists, createPlaylist, deletePlaylist, updatePlaylist,
  addItemToPlaylist, removeItemFromPlaylist, reorderPlaylistItems,
  listSchedules, createSchedule, deleteSchedule, getActiveSchedule,
  listDisplays, createDisplay, assignPlaylist, unassignPlaylist, deleteDisplay,
} from '../lib/api/signage'
import type { MediaAsset, Playlist, PlaylistItem, Schedule, SignageDisplay } from '../lib/api/signage'
import { Button } from '../components/ui/button'
import { Input } from '../components/ui/input'
import { Label } from '../components/ui/label'
import { Select } from '../components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../components/ui/table'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '../components/ui/dialog'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '../components/ui/tabs'
import ErrorBanner from '../components/ErrorBanner'

export default function Signage() {
  const [tab, setTab] = useState('media')
  const [error, setError] = useState<string | null>(null)

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Signage</h1>
        <p className="text-sm text-gray-500">Manage digital signage displays, playlists, and schedules</p>
      </div>

      {error && <ErrorBanner message={error} onDismiss={() => setError(null)} />}

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList>
          <TabsTrigger value="media"><Film className="h-4 w-4 mr-1.5" />Media</TabsTrigger>
          <TabsTrigger value="playlists"><Clock className="h-4 w-4 mr-1.5" />Playlists</TabsTrigger>
          <TabsTrigger value="schedules"><Clock className="h-4 w-4 mr-1.5" />Schedules</TabsTrigger>
          <TabsTrigger value="displays"><Monitor className="h-4 w-4 mr-1.5" />Displays</TabsTrigger>
        </TabsList>
        <TabsContent value="media"><MediaTab setError={setError} /></TabsContent>
        <TabsContent value="playlists"><PlaylistsTab setError={setError} /></TabsContent>
        <TabsContent value="schedules"><SchedulesTab setError={setError} /></TabsContent>
        <TabsContent value="displays"><DisplaysTab setError={setError} /></TabsContent>
      </Tabs>
    </div>
  )
}

// ── Media Tab ─────────────────────────────────────────────────────────────────

function MediaTab({ setError }: { setError: (e: string | null) => void }) {
  const qc = useQueryClient()
  const [uploading, setUploading] = useState(false)
  const [progress, setProgress] = useState(0)
  const [preview, setPreview] = useState<MediaAsset | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  const { data: media = [], isLoading } = useQuery({ queryKey: ['signage-media'], queryFn: listMedia })

  const deleteMut = useMutation({
    mutationFn: deleteMedia,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['signage-media'] }),
    onError: (e: unknown) => setError(errMsg(e)),
  })

  async function handleFiles(files: FileList | null) {
    if (!files?.length) return
    setUploading(true)
    setProgress(0)
    for (let i = 0; i < files.length; i++) {
      try {
        await uploadMedia(files[i])
        setProgress(Math.round(((i + 1) / files.length) * 100))
      } catch (e) {
        setError(errMsg(e))
      }
    }
    await qc.invalidateQueries({ queryKey: ['signage-media'] })
    setUploading(false)
    setProgress(0)
  }

  function handleDrop(e: React.DragEvent) {
    e.preventDefault()
    handleFiles(e.dataTransfer.files)
  }

  const isVideo = (ct: string) => ct.startsWith('video/')

  return (
    <div className="space-y-4">
      <div
        className="border-2 border-dashed border-gray-300 rounded-lg p-8 text-center cursor-pointer hover:border-blue-400 transition-colors"
        onClick={() => inputRef.current?.click()}
        onDrop={handleDrop}
        onDragOver={(e) => e.preventDefault()}
      >
        <Upload className="h-8 w-8 text-gray-400 mx-auto mb-2" />
        <p className="text-sm text-gray-600">Drag & drop or click to upload</p>
        <p className="text-xs text-gray-400 mt-1">Video or image files, up to 200MB each</p>
        <input ref={inputRef} type="file" accept="video/*,image/*" multiple className="hidden" onChange={(e) => handleFiles(e.target.files)} />
      </div>

      {uploading && (
        <div className="space-y-1">
          <p className="text-sm text-gray-600">Uploading… {progress}%</p>
          <div className="w-full bg-gray-200 rounded-full h-2">
            <div className="bg-blue-600 h-2 rounded-full transition-all" style={{ width: `${progress}%` }} />
          </div>
        </div>
      )}

      {isLoading ? (
        <p className="text-sm text-gray-500">Loading…</p>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
          {media.map((asset) => (
            <div key={asset.id} className="border rounded-lg overflow-hidden bg-white shadow-sm">
              <div
                className="h-32 bg-gray-100 flex items-center justify-center cursor-pointer"
                onClick={() => isVideo(asset.contentType) && setPreview(asset)}
              >
                {isVideo(asset.contentType) ? (
                  <Film className="h-10 w-10 text-gray-400" />
                ) : (
                  <img src={asset.url} alt={asset.name} className="h-full w-full object-cover" />
                )}
              </div>
              <div className="p-2">
                <p className="text-xs font-medium truncate" title={asset.name}>{asset.name}</p>
                <div className="flex items-center justify-between mt-1">
                  <span className={`text-[10px] px-1.5 py-0.5 rounded font-medium ${isVideo(asset.contentType) ? 'bg-blue-100 text-blue-700' : 'bg-green-100 text-green-700'}`}>
                    {isVideo(asset.contentType) ? 'VIDEO' : 'IMAGE'}
                  </span>
                  {asset.durationSeconds && <span className="text-[10px] text-gray-400">{asset.durationSeconds}s</span>}
                  <button onClick={() => { if (confirm('Delete media?')) deleteMut.mutate(asset.id) }} className="text-red-500 hover:text-red-700">
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {preview && (
        <Dialog open onOpenChange={() => setPreview(null)}>
          <DialogContent>
            <DialogHeader><DialogTitle>{preview.name}</DialogTitle></DialogHeader>
            <video src={preview.url} controls autoPlay className="w-full rounded" />
          </DialogContent>
        </Dialog>
      )}
    </div>
  )
}

// ── Playlists Tab ─────────────────────────────────────────────────────────────

function PlaylistsTab({ setError }: { setError: (e: string | null) => void }) {
  const qc = useQueryClient()
  const [expanded, setExpanded] = useState<string | null>(null)
  const [newName, setNewName] = useState('')
  const [creating, setCreating] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editName, setEditName] = useState('')

  const { data: playlists = [], isLoading } = useQuery({ queryKey: ['signage-playlists'], queryFn: listPlaylists })
  const { data: media = [] } = useQuery({ queryKey: ['signage-media'], queryFn: listMedia })

  const createMut = useMutation({
    mutationFn: (name: string) => createPlaylist(name),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['signage-playlists'] }); setNewName(''); setCreating(false) },
    onError: (e: unknown) => setError(errMsg(e)),
  })

  const updateMut = useMutation({
    mutationFn: ({ id, name }: { id: string; name: string }) => updatePlaylist(id, name),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['signage-playlists'] }); setEditingId(null) },
    onError: (e: unknown) => setError(errMsg(e)),
  })

  const deleteMut = useMutation({
    mutationFn: deletePlaylist,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['signage-playlists'] }),
    onError: (e: unknown) => setError(errMsg(e)),
  })

  const addItemMut = useMutation({
    mutationFn: ({ playlistId, mediaId }: { playlistId: string; mediaId: string }) => addItemToPlaylist(playlistId, mediaId),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['signage-playlists'] }),
    onError: (e: unknown) => setError(errMsg(e)),
  })

  const removeItemMut = useMutation({
    mutationFn: ({ playlistId, itemId }: { playlistId: string; itemId: string }) => removeItemFromPlaylist(playlistId, itemId),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['signage-playlists'] }),
    onError: (e: unknown) => setError(errMsg(e)),
  })

  async function moveItem(playlist: Playlist, item: PlaylistItem, direction: 'up' | 'down') {
    const sorted = [...playlist.items].sort((a, b) => a.position - b.position)
    const idx = sorted.findIndex((i) => i.id === item.id)
    const newIdx = direction === 'up' ? idx - 1 : idx + 1
    if (newIdx < 0 || newIdx >= sorted.length) return
    const newOrder = [...sorted]
    ;[newOrder[idx], newOrder[newIdx]] = [newOrder[newIdx], newOrder[idx]]
    try {
      await reorderPlaylistItems(playlist.id, newOrder.map((i) => i.id))
      qc.invalidateQueries({ queryKey: ['signage-playlists'] })
    } catch (e) { setError(errMsg(e)) }
  }

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button onClick={() => setCreating(true)} size="sm"><Plus className="h-4 w-4 mr-1" />New Playlist</Button>
      </div>

      {creating && (
        <div className="flex gap-2 items-end border rounded-lg p-3 bg-gray-50">
          <div className="flex-1">
            <Label>Playlist Name</Label>
            <Input value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="Morning Lobby" />
          </div>
          <Button onClick={() => createMut.mutate(newName)} disabled={!newName.trim()}>Create</Button>
          <Button variant="ghost" onClick={() => setCreating(false)}>Cancel</Button>
        </div>
      )}

      {isLoading ? (
        <p className="text-sm text-gray-500">Loading…</p>
      ) : (
        <div className="space-y-2">
          {playlists.map((pl) => (
            <div key={pl.id} className="border rounded-lg bg-white">
              <div className="flex items-center justify-between px-4 py-3 cursor-pointer" onClick={() => setExpanded(expanded === pl.id ? null : pl.id)}>
                <div className="flex items-center gap-2">
                  <span className="font-medium text-sm">{editingId === pl.id ? (
                    <span onClick={(e) => e.stopPropagation()}>
                      <Input value={editName} onChange={(e) => setEditName(e.target.value)} className="h-6 py-0 text-sm" />
                    </span>
                  ) : pl.name}</span>
                  <span className="text-xs text-gray-400">{pl.items.length} item{pl.items.length !== 1 ? 's' : ''}</span>
                </div>
                <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                  {editingId === pl.id ? (
                    <>
                      <Button size="sm" onClick={() => updateMut.mutate({ id: pl.id, name: editName })}>Save</Button>
                      <Button size="sm" variant="ghost" onClick={() => setEditingId(null)}>Cancel</Button>
                    </>
                  ) : (
                    <Button size="sm" variant="ghost" onClick={() => { setEditingId(pl.id); setEditName(pl.name) }}>Rename</Button>
                  )}
                  <Button size="sm" variant="ghost" className="text-red-500" onClick={() => { if (confirm('Delete playlist?')) deleteMut.mutate(pl.id) }}>
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>

              {expanded === pl.id && (
                <div className="border-t px-4 py-3 space-y-3">
                  <AddMediaToPlaylist playlist={pl} media={media} onAdd={(mediaId) => addItemMut.mutate({ playlistId: pl.id, mediaId })} />
                  {pl.items.length === 0 ? (
                    <p className="text-sm text-gray-400">No items. Add media above.</p>
                  ) : (
                    <div className="space-y-1">
                      {[...pl.items].sort((a, b) => a.position - b.position).map((item, idx, arr) => (
                        <div key={item.id} className="flex items-center gap-2 p-2 bg-gray-50 rounded text-sm">
                          <span className="text-gray-400 w-5 text-center">{idx + 1}</span>
                          <span className="flex-1 truncate">{item.media.name}</span>
                          {item.media.durationSeconds && <span className="text-gray-400 text-xs">{item.media.durationSeconds}s</span>}
                          <button onClick={() => moveItem(pl, item, 'up')} disabled={idx === 0} className="p-0.5 disabled:opacity-30">
                            <ChevronUp className="h-4 w-4" />
                          </button>
                          <button onClick={() => moveItem(pl, item, 'down')} disabled={idx === arr.length - 1} className="p-0.5 disabled:opacity-30">
                            <ChevronDown className="h-4 w-4" />
                          </button>
                          <button onClick={() => removeItemMut.mutate({ playlistId: pl.id, itemId: item.id })} className="text-red-500 hover:text-red-700">
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

function AddMediaToPlaylist({ playlist, media, onAdd }: { playlist: Playlist; media: MediaAsset[]; onAdd: (id: string) => void }) {
  const [selected, setSelected] = useState('')
  return (
    <div className="flex gap-2 items-end">
      <div className="flex-1">
        <Label className="text-xs">Add Media</Label>
        <Select value={selected} onChange={(e) => setSelected(e.target.value)}>
          <option value="">Select media…</option>
          {media.map((m) => (
            <option key={m.id} value={m.id}>{m.name}</option>
          ))}
        </Select>
      </div>
      <Button size="sm" disabled={!selected} onClick={() => { onAdd(selected); setSelected('') }}>
        <Plus className="h-3.5 w-3.5 mr-1" />Add
      </Button>
    </div>
  )
}

// ── Schedules Tab ─────────────────────────────────────────────────────────────

function SchedulesTab({ setError }: { setError: (e: string | null) => void }) {
  const qc = useQueryClient()
  const [open, setOpen] = useState(false)
  const [form, setForm] = useState({ playlistId: '', daypart: '', startsAt: '', endsAt: '' })

  const { data: schedules = [], isLoading } = useQuery({ queryKey: ['signage-schedules'], queryFn: listSchedules })
  const { data: active } = useQuery({ queryKey: ['signage-schedule-active'], queryFn: getActiveSchedule })
  const { data: playlists = [] } = useQuery({ queryKey: ['signage-playlists'], queryFn: listPlaylists })

  const createMut = useMutation({
    mutationFn: createSchedule,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['signage-schedules'] })
      qc.invalidateQueries({ queryKey: ['signage-schedule-active'] })
      setOpen(false)
      setForm({ playlistId: '', daypart: '', startsAt: '', endsAt: '' })
    },
    onError: (e: unknown) => setError(errMsg(e)),
  })

  const deleteMut = useMutation({
    mutationFn: deleteSchedule,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['signage-schedules'] })
      qc.invalidateQueries({ queryKey: ['signage-schedule-active'] })
    },
    onError: (e: unknown) => setError(errMsg(e)),
  })

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button onClick={() => setOpen(true)} size="sm"><Plus className="h-4 w-4 mr-1" />New Schedule</Button>
      </div>

      {isLoading ? <p className="text-sm text-gray-500">Loading…</p> : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Daypart</TableHead>
              <TableHead>Playlist</TableHead>
              <TableHead>Starts</TableHead>
              <TableHead>Ends</TableHead>
              <TableHead>Status</TableHead>
              <TableHead></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {schedules.map((s) => (
              <TableRow key={s.id} className={active?.id === s.id ? 'bg-green-50' : ''}>
                <TableCell className="font-medium">{s.daypart}</TableCell>
                <TableCell>{(s as Schedule & { playlist?: { name: string } }).playlist?.name ?? s.playlistId.slice(0, 8)}</TableCell>
                <TableCell>{format(new Date(s.startsAt), 'MMM d, yyyy HH:mm')}</TableCell>
                <TableCell>{format(new Date(s.endsAt), 'MMM d, yyyy HH:mm')}</TableCell>
                <TableCell>{active?.id === s.id ? <span className="text-xs font-medium text-green-700 bg-green-100 px-2 py-0.5 rounded">ACTIVE</span> : '—'}</TableCell>
                <TableCell>
                  <Button size="sm" variant="ghost" className="text-red-500" onClick={() => { if (confirm('Delete schedule?')) deleteMut.mutate(s.id) }}>
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>New Schedule</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div>
              <Label>Playlist</Label>
              <Select value={form.playlistId} onChange={(e) => setForm({ ...form, playlistId: e.target.value })}>
                <option value="">Select playlist…</option>
                {playlists.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </Select>
            </div>
            <div>
              <Label>Daypart Name</Label>
              <Input value={form.daypart} onChange={(e) => setForm({ ...form, daypart: e.target.value })} placeholder="Morning" />
            </div>
            <div>
              <Label>Starts At</Label>
              <Input type="datetime-local" value={form.startsAt} onChange={(e) => setForm({ ...form, startsAt: e.target.value })} />
            </div>
            <div>
              <Label>Ends At</Label>
              <Input type="datetime-local" value={form.endsAt} onChange={(e) => setForm({ ...form, endsAt: e.target.value })} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
            <Button
              disabled={!form.playlistId || !form.daypart || !form.startsAt || !form.endsAt}
              onClick={() => createMut.mutate({ ...form, startsAt: new Date(form.startsAt).toISOString(), endsAt: new Date(form.endsAt).toISOString() })}
            >Create</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

// ── Displays Tab ──────────────────────────────────────────────────────────────

function DisplaysTab({ setError }: { setError: (e: string | null) => void }) {
  const qc = useQueryClient()
  const [open, setOpen] = useState(false)
  const [form, setForm] = useState({ name: '', groupName: '' })

  const { data: displays = [], isLoading } = useQuery({ queryKey: ['signage-displays'], queryFn: listDisplays })
  const { data: playlists = [] } = useQuery({ queryKey: ['signage-playlists'], queryFn: listPlaylists })

  const createMut = useMutation({
    mutationFn: () => createDisplay(form.name, form.groupName || undefined),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['signage-displays'] }); setOpen(false); setForm({ name: '', groupName: '' }) },
    onError: (e: unknown) => setError(errMsg(e)),
  })

  const assignMut = useMutation({
    mutationFn: ({ displayId, playlistId }: { displayId: string; playlistId: string }) => assignPlaylist(displayId, playlistId),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['signage-displays'] }),
    onError: (e: unknown) => setError(errMsg(e)),
  })

  const unassignMut = useMutation({
    mutationFn: (displayId: string) => unassignPlaylist(displayId),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['signage-displays'] }),
    onError: (e: unknown) => setError(errMsg(e)),
  })

  const deleteMut = useMutation({
    mutationFn: deleteDisplay,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['signage-displays'] }),
    onError: (e: unknown) => setError(errMsg(e)),
  })

  const playerUrl = (id: string) => `${window.location.origin}/display/${id}`

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button onClick={() => setOpen(true)} size="sm"><Plus className="h-4 w-4 mr-1" />Register Display</Button>
      </div>

      {isLoading ? <p className="text-sm text-gray-500">Loading…</p> : (
        <div className="space-y-3">
          {displays.map((d) => (
            <DisplayCard
              key={d.id}
              display={d}
              playlists={playlists}
              playerUrl={playerUrl(d.id)}
              onAssign={(playlistId) => assignMut.mutate({ displayId: d.id, playlistId })}
              onUnassign={() => unassignMut.mutate(d.id)}
              onDelete={() => { if (confirm('Delete display?')) deleteMut.mutate(d.id) }}
            />
          ))}
        </div>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Register Display</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div>
              <Label>Display Name</Label>
              <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Lobby Screen 1" />
            </div>
            <div>
              <Label>Group (optional)</Label>
              <Input value={form.groupName} onChange={(e) => setForm({ ...form, groupName: e.target.value })} placeholder="Lobby" />
            </div>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
            <Button disabled={!form.name.trim()} onClick={() => createMut.mutate()}>Register</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

function DisplayCard({
  display, playlists, playerUrl, onAssign, onUnassign, onDelete,
}: {
  display: SignageDisplay
  playlists: Playlist[]
  playerUrl: string
  onAssign: (playlistId: string) => void
  onUnassign: () => void
  onDelete: () => void
}) {
  const [selectedPlaylist, setSelectedPlaylist] = useState(display.currentPlaylistId ?? '')

  return (
    <div className="border rounded-lg bg-white p-4 space-y-3">
      <div className="flex items-start justify-between">
        <div>
          <p className="font-medium text-sm">{display.name}</p>
          {display.groupName && <p className="text-xs text-gray-500">Group: {display.groupName}</p>}
          {display.lastSeenAt && (
            <p className="text-xs text-gray-400">Last seen: {format(new Date(display.lastSeenAt), 'MMM d, HH:mm')}</p>
          )}
        </div>
        <Button size="sm" variant="ghost" className="text-red-500" onClick={onDelete}>
          <Trash2 className="h-3.5 w-3.5" />
        </Button>
      </div>

      <div className="flex items-end gap-2">
        <div className="flex-1">
          <Label className="text-xs">Current Playlist</Label>
          <Select value={selectedPlaylist} onChange={(e) => setSelectedPlaylist(e.target.value)}>
            <option value="">No playlist</option>
            {playlists.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </Select>
        </div>
        <Button size="sm" onClick={() => selectedPlaylist ? onAssign(selectedPlaylist) : onUnassign()}>
          {selectedPlaylist ? 'Assign' : 'Unassign'}
        </Button>
      </div>

      <div className="flex gap-2">
        <Button
          size="sm"
          variant="ghost"
          className="text-xs"
          onClick={() => { navigator.clipboard.writeText(playerUrl); }}
        >
          <Link className="h-3.5 w-3.5 mr-1" />Copy URL
        </Button>
        <Button size="sm" variant="ghost" className="text-xs">
          <a href={playerUrl} target="_blank" rel="noopener noreferrer" className="flex items-center">
            <ExternalLink className="h-3.5 w-3.5 mr-1" />Open Player
          </a>
        </Button>
      </div>
    </div>
  )
}

function errMsg(e: unknown): string {
  return (e as { response?: { data?: { error?: string; message?: string } } })?.response?.data?.error
    ?? (e as { response?: { data?: { message?: string } } })?.response?.data?.message
    ?? 'An error occurred'
}
