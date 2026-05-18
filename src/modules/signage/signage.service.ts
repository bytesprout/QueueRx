import { NotFoundError } from '../../core/errors/app-error';

export type MediaAsset = {
  id: string;
  tenantId: string;
  hospitalId: string;
  branchId?: string;
  name: string;
  storagePath: string;
  contentType: string;
  durationSeconds?: number;
  createdAt: Date;
  updatedAt: Date;
  deletedAt?: Date;
};

export type Playlist = {
  id: string;
  tenantId: string;
  hospitalId: string;
  branchId?: string;
  name: string;
  mediaIds: string[];
  createdAt: Date;
  updatedAt: Date;
  deletedAt?: Date;
};

export type Schedule = {
  id: string;
  tenantId: string;
  hospitalId: string;
  branchId?: string;
  playlistId: string;
  daypart: string;
  startsAt: Date;
  endsAt: Date;
  createdAt: Date;
  updatedAt: Date;
  deletedAt?: Date;
};

export type Display = {
  id: string;
  tenantId: string;
  hospitalId: string;
  branchId?: string;
  name: string;
  groupName?: string;
  currentPlaylistId?: string;
  lastSeenAt?: Date;
  createdAt: Date;
  updatedAt: Date;
  deletedAt?: Date;
};

const mediaStore = new Map<string, MediaAsset>();
const playlistStore = new Map<string, Playlist>();
const scheduleStore = new Map<string, Schedule>();
const displayStore = new Map<string, Display>();

// ── Media Assets ──────────────────────────────────────────────────────────────

export function createMediaAsset(params: {
  tenantId: string;
  hospitalId: string;
  branchId?: string;
  name: string;
  storagePath: string;
  contentType: string;
  durationSeconds?: number;
}): MediaAsset {
  const asset: MediaAsset = {
    id: crypto.randomUUID(),
    ...params,
    createdAt: new Date(),
    updatedAt: new Date(),
  };
  mediaStore.set(asset.id, asset);
  return asset;
}

export function listMediaAssets(tenantId: string, hospitalId: string): MediaAsset[] {
  return Array.from(mediaStore.values()).filter(
    (m) => m.tenantId === tenantId && m.hospitalId === hospitalId && !m.deletedAt,
  );
}

export function getMediaAsset(id: string, tenantId: string): MediaAsset {
  const m = mediaStore.get(id);
  if (!m || m.deletedAt || m.tenantId !== tenantId) throw new NotFoundError('Media asset not found');
  return m;
}

export function deleteMediaAsset(id: string, tenantId: string): void {
  const m = getMediaAsset(id, tenantId);
  m.deletedAt = new Date();
}

// ── Playlists ─────────────────────────────────────────────────────────────────

export function createPlaylist(params: {
  tenantId: string;
  hospitalId: string;
  branchId?: string;
  name: string;
  mediaIds?: string[];
}): Playlist {
  const playlist: Playlist = {
    id: crypto.randomUUID(),
    tenantId: params.tenantId,
    hospitalId: params.hospitalId,
    branchId: params.branchId,
    name: params.name,
    mediaIds: params.mediaIds ?? [],
    createdAt: new Date(),
    updatedAt: new Date(),
  };
  playlistStore.set(playlist.id, playlist);
  return playlist;
}

export function listPlaylists(tenantId: string, hospitalId: string): Playlist[] {
  return Array.from(playlistStore.values()).filter(
    (p) => p.tenantId === tenantId && p.hospitalId === hospitalId && !p.deletedAt,
  );
}

export function getPlaylist(id: string, tenantId: string): Playlist {
  const p = playlistStore.get(id);
  if (!p || p.deletedAt || p.tenantId !== tenantId) throw new NotFoundError('Playlist not found');
  return p;
}

export function updatePlaylist(
  id: string,
  tenantId: string,
  params: { name?: string; mediaIds?: string[] },
): Playlist {
  const playlist = getPlaylist(id, tenantId);
  if (params.name !== undefined) playlist.name = params.name;
  if (params.mediaIds !== undefined) playlist.mediaIds = params.mediaIds;
  playlist.updatedAt = new Date();
  return playlist;
}

export function addMediaToPlaylist(id: string, tenantId: string, mediaId: string): Playlist {
  const playlist = getPlaylist(id, tenantId);
  if (!playlist.mediaIds.includes(mediaId)) {
    playlist.mediaIds.push(mediaId);
    playlist.updatedAt = new Date();
  }
  return playlist;
}

export function removeMediaFromPlaylist(id: string, tenantId: string, mediaId: string): Playlist {
  const playlist = getPlaylist(id, tenantId);
  playlist.mediaIds = playlist.mediaIds.filter((m) => m !== mediaId);
  playlist.updatedAt = new Date();
  return playlist;
}

export function deletePlaylist(id: string, tenantId: string): void {
  const playlist = getPlaylist(id, tenantId);
  playlist.deletedAt = new Date();
}

// ── Schedules ─────────────────────────────────────────────────────────────────

export function createSchedule(params: {
  tenantId: string;
  hospitalId: string;
  branchId?: string;
  playlistId: string;
  daypart: string;
  startsAt: Date;
  endsAt: Date;
}): Schedule {
  getPlaylist(params.playlistId, params.tenantId); // validate playlist exists

  const schedule: Schedule = {
    id: crypto.randomUUID(),
    ...params,
    createdAt: new Date(),
    updatedAt: new Date(),
  };
  scheduleStore.set(schedule.id, schedule);
  return schedule;
}

export function listSchedules(tenantId: string, hospitalId: string): Schedule[] {
  return Array.from(scheduleStore.values())
    .filter((s) => s.tenantId === tenantId && s.hospitalId === hospitalId && !s.deletedAt)
    .sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime());
}

export function deleteSchedule(id: string, tenantId: string): void {
  const schedule = scheduleStore.get(id);
  if (!schedule || schedule.deletedAt || schedule.tenantId !== tenantId) {
    throw new NotFoundError('Schedule not found');
  }
  schedule.deletedAt = new Date();
}

/** Returns the currently active schedule for a hospital based on current time. */
export function getActiveSchedule(
  tenantId: string,
  hospitalId: string,
): Schedule | undefined {
  const now = new Date();
  return Array.from(scheduleStore.values()).find(
    (s) =>
      s.tenantId === tenantId &&
      s.hospitalId === hospitalId &&
      !s.deletedAt &&
      s.startsAt <= now &&
      s.endsAt >= now,
  );
}

// ── Displays ──────────────────────────────────────────────────────────────────

export function createDisplay(params: {
  tenantId: string;
  hospitalId: string;
  branchId?: string;
  name: string;
  groupName?: string;
}): Display {
  const display: Display = {
    id: crypto.randomUUID(),
    ...params,
    createdAt: new Date(),
    updatedAt: new Date(),
  };
  displayStore.set(display.id, display);
  return display;
}

export function listDisplays(tenantId: string, hospitalId: string): Display[] {
  return Array.from(displayStore.values()).filter(
    (d) => d.tenantId === tenantId && d.hospitalId === hospitalId && !d.deletedAt,
  );
}

export function getDisplay(id: string, tenantId: string): Display {
  const d = displayStore.get(id);
  if (!d || d.deletedAt || d.tenantId !== tenantId) throw new NotFoundError('Display not found');
  return d;
}

export function assignPlaylistToDisplay(
  id: string,
  tenantId: string,
  playlistId: string,
): Display {
  const display = getDisplay(id, tenantId);
  getPlaylist(playlistId, tenantId); // validate playlist exists
  display.currentPlaylistId = playlistId;
  display.updatedAt = new Date();
  return display;
}

export function recordDisplayHeartbeat(id: string, tenantId: string): Display {
  const display = getDisplay(id, tenantId);
  display.lastSeenAt = new Date();
  display.updatedAt = new Date();
  return display;
}

export function deleteDisplay(id: string, tenantId: string): void {
  const display = getDisplay(id, tenantId);
  display.deletedAt = new Date();
}

/** Test teardown. */
export function clearSignageStore(): void {
  mediaStore.clear();
  playlistStore.clear();
  scheduleStore.clear();
  displayStore.clear();
}
