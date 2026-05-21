import { getPrismaClient } from '../../core/db/prisma';
import { NotFoundError } from '../../core/errors/app-error';
import { deleteFile } from '../../core/storage/minio';
import { env } from '../../config/env';

function mediaUrl(storagePath: string): string {
  return `${env.MINIO_ENDPOINT}/${env.MINIO_BUCKET}/${storagePath}`;
}

const playlistItemsInclude = {
  orderBy: { position: 'asc' as const },
  include: {
    media: true,
  },
};

function enrichMediaAsset(m: { storagePath: string; [key: string]: unknown }) {
  return { ...m, url: mediaUrl(m.storagePath) };
}

function enrichPlaylist(p: { items?: Array<{ media: { storagePath: string; [key: string]: unknown }; [key: string]: unknown }>; [key: string]: unknown }) {
  return {
    ...p,
    items: (p.items ?? []).map((item) => ({
      ...item,
      media: enrichMediaAsset(item.media),
    })),
  };
}

// ── Media Assets ──────────────────────────────────────────────────────────────

export async function createMediaAsset(params: {
  tenantId: string;
  hospitalId: string;
  branchId?: string;
  name: string;
  storagePath: string;
  contentType: string;
  durationSeconds?: number;
}) {
  const db = getPrismaClient();
  const asset = await db.mediaAsset.create({ data: params });
  return enrichMediaAsset(asset);
}

export async function listMediaAssets(tenantId: string, hospitalId: string) {
  const db = getPrismaClient();
  const assets = await db.mediaAsset.findMany({
    where: { tenantId, hospitalId, deletedAt: null },
    orderBy: { createdAt: 'desc' },
  });
  return assets.map(enrichMediaAsset);
}

export async function getMediaAsset(id: string, tenantId: string) {
  const db = getPrismaClient();
  const asset = await db.mediaAsset.findFirst({ where: { id, tenantId, deletedAt: null } });
  if (!asset) throw new NotFoundError('Media asset not found');
  return enrichMediaAsset(asset);
}

export async function deleteMediaAsset(id: string, tenantId: string): Promise<void> {
  const asset = await getMediaAsset(id, tenantId);
  const db = getPrismaClient();
  await db.mediaAsset.update({ where: { id }, data: { deletedAt: new Date() } });
  await deleteFile(asset.storagePath).catch(() => {});
}

// ── Playlists ─────────────────────────────────────────────────────────────────

export async function createPlaylist(params: {
  tenantId: string;
  hospitalId: string;
  branchId?: string;
  name: string;
}) {
  const db = getPrismaClient();
  const playlist = await db.playlist.create({
    data: params,
    include: { items: playlistItemsInclude },
  });
  return enrichPlaylist(playlist);
}

export async function listPlaylists(tenantId: string, hospitalId: string) {
  const db = getPrismaClient();
  const playlists = await db.playlist.findMany({
    where: { tenantId, hospitalId, deletedAt: null },
    include: { items: playlistItemsInclude },
    orderBy: { createdAt: 'desc' },
  });
  return playlists.map(enrichPlaylist);
}

export async function getPlaylist(id: string, tenantId: string) {
  const db = getPrismaClient();
  const playlist = await db.playlist.findFirst({
    where: { id, tenantId, deletedAt: null },
    include: { items: playlistItemsInclude },
  });
  if (!playlist) throw new NotFoundError('Playlist not found');
  return enrichPlaylist(playlist);
}

export async function updatePlaylist(id: string, tenantId: string, params: { name: string }) {
  await getPlaylist(id, tenantId);
  const db = getPrismaClient();
  const playlist = await db.playlist.update({
    where: { id },
    data: { name: params.name },
    include: { items: playlistItemsInclude },
  });
  return enrichPlaylist(playlist);
}

export async function addItemToPlaylist(playlistId: string, tenantId: string, mediaId: string) {
  await getPlaylist(playlistId, tenantId);
  const db = getPrismaClient();
  const lastItem = await db.playlistItem.findFirst({
    where: { playlistId },
    orderBy: { position: 'desc' },
  });
  const position = lastItem ? lastItem.position + 1 : 0;
  return db.playlistItem.create({
    data: { playlistId, mediaId, position },
    include: { media: true },
  });
}

export async function removeItemFromPlaylist(playlistId: string, tenantId: string, itemId: string): Promise<void> {
  await getPlaylist(playlistId, tenantId);
  const db = getPrismaClient();
  await db.playlistItem.delete({ where: { id: itemId } });
}

export async function reorderPlaylistItems(playlistId: string, tenantId: string, itemIds: string[]): Promise<void> {
  await getPlaylist(playlistId, tenantId);
  const db = getPrismaClient();
  await db.$transaction(
    itemIds.map((id, index) =>
      db.playlistItem.update({ where: { id }, data: { position: index } }),
    ),
  );
}

export async function deletePlaylist(id: string, tenantId: string): Promise<void> {
  await getPlaylist(id, tenantId);
  const db = getPrismaClient();
  await db.playlist.update({ where: { id }, data: { deletedAt: new Date() } });
}

// ── Schedules ─────────────────────────────────────────────────────────────────

export async function createSchedule(params: {
  tenantId: string;
  hospitalId: string;
  branchId?: string;
  playlistId: string;
  daypart: string;
  startsAt: Date;
  endsAt: Date;
}) {
  await getPlaylist(params.playlistId, params.tenantId);
  const db = getPrismaClient();
  return db.schedule.create({
    data: params,
    include: { playlist: { select: { id: true, name: true } } },
  });
}

export async function listSchedules(tenantId: string, hospitalId: string) {
  const db = getPrismaClient();
  return db.schedule.findMany({
    where: { tenantId, hospitalId, deletedAt: null },
    include: { playlist: { select: { id: true, name: true } } },
    orderBy: { startsAt: 'asc' },
  });
}

export async function getActiveSchedule(tenantId: string, hospitalId: string) {
  const now = new Date();
  const db = getPrismaClient();
  return db.schedule.findFirst({
    where: {
      tenantId,
      hospitalId,
      deletedAt: null,
      startsAt: { lte: now },
      endsAt: { gte: now },
    },
    include: {
      playlist: {
        include: { items: playlistItemsInclude },
      },
    },
  });
}

export async function deleteSchedule(id: string, tenantId: string): Promise<void> {
  const db = getPrismaClient();
  const schedule = await db.schedule.findFirst({ where: { id, tenantId, deletedAt: null } });
  if (!schedule) throw new NotFoundError('Schedule not found');
  await db.schedule.update({ where: { id }, data: { deletedAt: new Date() } });
}

// ── Displays ──────────────────────────────────────────────────────────────────

export async function createDisplay(params: {
  tenantId: string;
  hospitalId: string;
  branchId?: string;
  name: string;
  groupName?: string;
}) {
  const db = getPrismaClient();
  return db.display.create({ data: params });
}

export async function listDisplays(tenantId: string, hospitalId: string) {
  const db = getPrismaClient();
  return db.display.findMany({
    where: { tenantId, hospitalId, deletedAt: null },
    include: { currentPlaylist: { select: { id: true, name: true } } },
    orderBy: { createdAt: 'desc' },
  });
}

export async function getDisplay(id: string, tenantId: string) {
  const db = getPrismaClient();
  const display = await db.display.findFirst({ where: { id, tenantId, deletedAt: null } });
  if (!display) throw new NotFoundError('Display not found');
  return display;
}

export async function assignPlaylistToDisplay(id: string, tenantId: string, playlistId: string) {
  await getDisplay(id, tenantId);
  await getPlaylist(playlistId, tenantId);
  const db = getPrismaClient();
  return db.display.update({
    where: { id },
    data: { currentPlaylistId: playlistId },
    include: { currentPlaylist: { select: { id: true, name: true } } },
  });
}

export async function unassignPlaylistFromDisplay(id: string, tenantId: string) {
  await getDisplay(id, tenantId);
  const db = getPrismaClient();
  return db.display.update({
    where: { id },
    data: { currentPlaylistId: null },
  });
}

export async function recordDisplayHeartbeat(id: string, tenantId?: string) {
  const db = getPrismaClient();
  const where = tenantId ? { id, tenantId, deletedAt: null } : { id, deletedAt: null };
  const display = await db.display.findFirst({ where });
  if (!display) throw new NotFoundError('Display not found');
  return db.display.update({ where: { id }, data: { lastSeenAt: new Date() } });
}

export async function getDisplayPlayer(id: string) {
  const db = getPrismaClient();
  const display = await db.display.findFirst({
    where: { id, deletedAt: null },
    include: {
      currentPlaylist: {
        include: { items: playlistItemsInclude },
      },
    },
  });
  if (!display) throw new NotFoundError('Display not found');

  const now = new Date();
  const activeScheduleRaw = await db.schedule.findFirst({
    where: {
      tenantId: display.tenantId,
      hospitalId: display.hospitalId,
      deletedAt: null,
      startsAt: { lte: now },
      endsAt: { gte: now },
    },
    include: {
      playlist: { include: { items: playlistItemsInclude } },
    },
  });

  const enrichItems = (items: Array<{ media: { storagePath: string; [key: string]: unknown }; [key: string]: unknown }>) =>
    items.map((item) => ({ ...item, media: enrichMediaAsset(item.media) }));

  return {
    display: {
      id: display.id,
      name: display.name,
      groupName: display.groupName,
      hospitalId: display.hospitalId,
      tenantId: display.tenantId,
    },
    currentPlaylist: display.currentPlaylist
      ? { ...display.currentPlaylist, items: enrichItems(display.currentPlaylist.items) }
      : null,
    activeSchedule: activeScheduleRaw
      ? {
          ...activeScheduleRaw,
          playlist: {
            ...activeScheduleRaw.playlist,
            items: enrichItems(activeScheduleRaw.playlist.items),
          },
        }
      : null,
  };
}

export async function deleteDisplay(id: string, tenantId: string): Promise<void> {
  await getDisplay(id, tenantId);
  const db = getPrismaClient();
  await db.display.update({ where: { id }, data: { deletedAt: new Date() } });
}

/** Test teardown - kept for compatibility. */
export function clearSignageStore(): void {
  // No-op when using Prisma; tests should use database transactions
}
