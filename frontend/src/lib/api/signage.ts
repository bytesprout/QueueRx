import api from '../axios'
import { useAuthStore } from '../../store/auth'

export interface MediaAsset {
  id: string
  name: string
  storagePath: string
  contentType: string
  durationSeconds?: number
  url: string
  createdAt: string
}

export interface PlaylistItem {
  id: string
  position: number
  media: MediaAsset
}

export interface Playlist {
  id: string
  name: string
  items: PlaylistItem[]
}

export interface Schedule {
  id: string
  playlistId: string
  daypart: string
  startsAt: string
  endsAt: string
  playlist?: Playlist
}

export interface SignageDisplay {
  id: string
  name: string
  groupName?: string
  currentPlaylistId?: string
  currentPlaylist?: Playlist
  lastSeenAt?: string
}

export interface DisplayPlayerData {
  display: SignageDisplay
  currentPlaylist: Playlist | null
  activeSchedule: (Schedule & { playlist: Playlist }) | null
}

function tenantHeaders() {
  const user = useAuthStore.getState().user
  if (!user) return {}
  return {
    'x-tenant-id': user.tenantId,
    'x-hospital-id': user.hospitalId,
    ...(user.branchId ? { 'x-branch-id': user.branchId } : {}),
  }
}

// ── Media ─────────────────────────────────────────────────────────────────────

export async function uploadMedia(file: File): Promise<MediaAsset> {
  const form = new FormData()
  form.append('file', file)
  const { data } = await api.post<MediaAsset>('/signage/media/upload', form, {
    headers: { ...tenantHeaders(), 'Content-Type': 'multipart/form-data' },
  })
  return data
}

export async function listMedia(): Promise<MediaAsset[]> {
  const { data } = await api.get<MediaAsset[]>('/signage/media', { headers: tenantHeaders() })
  return data
}

export async function deleteMedia(id: string): Promise<void> {
  await api.delete(`/signage/media/${id}`, { headers: tenantHeaders() })
}

// ── Playlists ─────────────────────────────────────────────────────────────────

export async function listPlaylists(): Promise<Playlist[]> {
  const { data } = await api.get<Playlist[]>('/signage/playlists', { headers: tenantHeaders() })
  return data
}

export async function getPlaylist(id: string): Promise<Playlist> {
  const { data } = await api.get<Playlist>(`/signage/playlists/${id}`, { headers: tenantHeaders() })
  return data
}

export async function createPlaylist(name: string): Promise<Playlist> {
  const { data } = await api.post<Playlist>('/signage/playlists', { name }, { headers: tenantHeaders() })
  return data
}

export async function updatePlaylist(id: string, name: string): Promise<Playlist> {
  const { data } = await api.patch<Playlist>(`/signage/playlists/${id}`, { name }, { headers: tenantHeaders() })
  return data
}

export async function deletePlaylist(id: string): Promise<void> {
  await api.delete(`/signage/playlists/${id}`, { headers: tenantHeaders() })
}

export async function addItemToPlaylist(playlistId: string, mediaId: string): Promise<PlaylistItem> {
  const { data } = await api.post<PlaylistItem>(
    `/signage/playlists/${playlistId}/items`,
    { mediaId },
    { headers: tenantHeaders() },
  )
  return data
}

export async function removeItemFromPlaylist(playlistId: string, itemId: string): Promise<void> {
  await api.delete(`/signage/playlists/${playlistId}/items/${itemId}`, { headers: tenantHeaders() })
}

export async function reorderPlaylistItems(playlistId: string, itemIds: string[]): Promise<void> {
  await api.put(`/signage/playlists/${playlistId}/items/reorder`, { itemIds }, { headers: tenantHeaders() })
}

// ── Schedules ─────────────────────────────────────────────────────────────────

export async function listSchedules(): Promise<Schedule[]> {
  const { data } = await api.get<Schedule[]>('/signage/schedules', { headers: tenantHeaders() })
  return data
}

export async function getActiveSchedule(): Promise<Schedule | null> {
  const { data } = await api.get<Schedule | null>('/signage/schedules/active', { headers: tenantHeaders() })
  return data
}

export async function createSchedule(payload: {
  playlistId: string
  daypart: string
  startsAt: string
  endsAt: string
}): Promise<Schedule> {
  const { data } = await api.post<Schedule>('/signage/schedules', payload, { headers: tenantHeaders() })
  return data
}

export async function deleteSchedule(id: string): Promise<void> {
  await api.delete(`/signage/schedules/${id}`, { headers: tenantHeaders() })
}

// ── Displays ──────────────────────────────────────────────────────────────────

export async function listDisplays(): Promise<SignageDisplay[]> {
  const { data } = await api.get<SignageDisplay[]>('/signage/displays', { headers: tenantHeaders() })
  return data
}

export async function createDisplay(name: string, groupName?: string): Promise<SignageDisplay> {
  const { data } = await api.post<SignageDisplay>(
    '/signage/displays',
    { name, groupName },
    { headers: tenantHeaders() },
  )
  return data
}

export async function assignPlaylist(displayId: string, playlistId: string): Promise<SignageDisplay> {
  const { data } = await api.patch<SignageDisplay>(
    `/signage/displays/${displayId}/assign`,
    { playlistId },
    { headers: tenantHeaders() },
  )
  return data
}

export async function unassignPlaylist(displayId: string): Promise<SignageDisplay> {
  const { data } = await api.delete<SignageDisplay>(
    `/signage/displays/${displayId}/assign`,
    { headers: tenantHeaders() },
  )
  return data
}

export async function deleteDisplay(id: string): Promise<void> {
  await api.delete(`/signage/displays/${id}`, { headers: tenantHeaders() })
}

export async function getDisplayPlayer(displayId: string): Promise<DisplayPlayerData> {
  const { data } = await api.get<DisplayPlayerData>(`/signage/displays/${displayId}/player`)
  return data
}
