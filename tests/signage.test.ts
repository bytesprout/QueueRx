import {
  createMediaAsset,
  listMediaAssets,
  deleteMediaAsset,
  createPlaylist,
  listPlaylists,
  updatePlaylist,
  addMediaToPlaylist,
  removeMediaFromPlaylist,
  createSchedule,
  listSchedules,
  createDisplay,
  assignPlaylistToDisplay,
  recordDisplayHeartbeat,
  clearSignageStore,
} from '../src/modules/signage/signage.service';

const tenantId = '11111111-2222-3333-4444-555555555555';
const hospitalId = '66666666-7777-8888-9999-000000000000';

describe('signage CMS', () => {
  beforeEach(() => clearSignageStore());

  // ── Media ──────────────────────────────────────────────────────────────────

  it('registers a media asset', () => {
    const m = createMediaAsset({
      tenantId,
      hospitalId,
      name: 'Welcome Slide',
      storagePath: 'media/welcome.jpg',
      contentType: 'image/jpeg',
      durationSeconds: 10,
    });
    expect(m.id).toBeDefined();
    expect(m.name).toBe('Welcome Slide');
  });

  it('lists media assets for tenant/hospital', () => {
    createMediaAsset({ tenantId, hospitalId, name: 'A', storagePath: 'a.jpg', contentType: 'image/jpeg' });
    createMediaAsset({ tenantId, hospitalId, name: 'B', storagePath: 'b.mp4', contentType: 'video/mp4' });
    expect(listMediaAssets(tenantId, hospitalId)).toHaveLength(2);
  });

  it('soft-deletes a media asset', () => {
    const m = createMediaAsset({ tenantId, hospitalId, name: 'Del', storagePath: 'd.png', contentType: 'image/png' });
    deleteMediaAsset(m.id, tenantId);
    expect(listMediaAssets(tenantId, hospitalId)).toHaveLength(0);
  });

  // ── Playlists ──────────────────────────────────────────────────────────────

  it('creates an empty playlist', () => {
    const pl = createPlaylist({ tenantId, hospitalId, name: 'Morning Slides' });
    expect(pl.mediaIds).toEqual([]);
  });

  it('adds and removes media from playlist', () => {
    const m = createMediaAsset({ tenantId, hospitalId, name: 'X', storagePath: 'x.jpg', contentType: 'image/jpeg' });
    const pl = createPlaylist({ tenantId, hospitalId, name: 'PL' });
    addMediaToPlaylist(pl.id, tenantId, m.id);
    expect(listPlaylists(tenantId, hospitalId)[0].mediaIds).toContain(m.id);

    removeMediaFromPlaylist(pl.id, tenantId, m.id);
    expect(listPlaylists(tenantId, hospitalId)[0].mediaIds).toHaveLength(0);
  });

  it('does not add duplicate mediaId to playlist', () => {
    const m = createMediaAsset({ tenantId, hospitalId, name: 'Y', storagePath: 'y.jpg', contentType: 'image/jpeg' });
    const pl = createPlaylist({ tenantId, hospitalId, name: 'PL2' });
    addMediaToPlaylist(pl.id, tenantId, m.id);
    addMediaToPlaylist(pl.id, tenantId, m.id);
    expect(listPlaylists(tenantId, hospitalId)[0].mediaIds).toHaveLength(1);
  });

  it('updates playlist name and mediaIds', () => {
    const pl = createPlaylist({ tenantId, hospitalId, name: 'Old' });
    const updated = updatePlaylist(pl.id, tenantId, { name: 'New', mediaIds: ['m1', 'm2'] });
    expect(updated.name).toBe('New');
    expect(updated.mediaIds).toEqual(['m1', 'm2']);
  });

  // ── Schedules ─────────────────────────────────────────────────────────────

  it('creates a daypart schedule for a playlist', () => {
    const pl = createPlaylist({ tenantId, hospitalId, name: 'Sched PL' });
    const sched = createSchedule({
      tenantId,
      hospitalId,
      playlistId: pl.id,
      daypart: 'morning',
      startsAt: new Date('2026-01-01T06:00:00Z'),
      endsAt: new Date('2026-01-01T12:00:00Z'),
    });
    expect(sched.playlistId).toBe(pl.id);
    expect(sched.daypart).toBe('morning');
  });

  it('lists schedules sorted by startsAt', () => {
    const pl = createPlaylist({ tenantId, hospitalId, name: 'Multi PL' });
    createSchedule({
      tenantId, hospitalId, playlistId: pl.id, daypart: 'evening',
      startsAt: new Date('2026-01-01T18:00:00Z'), endsAt: new Date('2026-01-01T22:00:00Z'),
    });
    createSchedule({
      tenantId, hospitalId, playlistId: pl.id, daypart: 'morning',
      startsAt: new Date('2026-01-01T06:00:00Z'), endsAt: new Date('2026-01-01T12:00:00Z'),
    });
    const schedules = listSchedules(tenantId, hospitalId);
    expect(schedules[0].daypart).toBe('morning');
    expect(schedules[1].daypart).toBe('evening');
  });

  it('throws when creating schedule for non-existent playlist', () => {
    expect(() =>
      createSchedule({
        tenantId, hospitalId, playlistId: 'nonexistent', daypart: 'noon',
        startsAt: new Date(), endsAt: new Date(),
      }),
    ).toThrow('Playlist not found');
  });

  // ── Displays ─────────────────────────────────────────────────────────────

  it('registers a display device', () => {
    const d = createDisplay({ tenantId, hospitalId, name: 'Reception Screen', groupName: 'lobby' });
    expect(d.name).toBe('Reception Screen');
    expect(d.groupName).toBe('lobby');
    expect(d.currentPlaylistId).toBeUndefined();
  });

  it('assigns playlist to display', () => {
    const pl = createPlaylist({ tenantId, hospitalId, name: 'Display PL' });
    const d = createDisplay({ tenantId, hospitalId, name: 'Screen 1' });
    const updated = assignPlaylistToDisplay(d.id, tenantId, pl.id);
    expect(updated.currentPlaylistId).toBe(pl.id);
  });

  it('records display heartbeat', () => {
    const d = createDisplay({ tenantId, hospitalId, name: 'Screen 2' });
    expect(d.lastSeenAt).toBeUndefined();
    const updated = recordDisplayHeartbeat(d.id, tenantId);
    expect(updated.lastSeenAt).toBeInstanceOf(Date);
  });
});
