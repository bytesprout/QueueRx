import { Router } from 'express';
import { z } from 'zod';
import { authorize } from '../../core/rbac/authorize';
import { handleAppError } from '../../core/errors/app-error';
import {
  createMediaAsset,
  listMediaAssets,
  deleteMediaAsset,
  createPlaylist,
  listPlaylists,
  updatePlaylist,
  addMediaToPlaylist,
  removeMediaFromPlaylist,
  deletePlaylist,
  createSchedule,
  listSchedules,
  getActiveSchedule,
  deleteSchedule,
  createDisplay,
  listDisplays,
  assignPlaylistToDisplay,
  recordDisplayHeartbeat,
  deleteDisplay,
} from './signage.service';

const mediaCreateSchema = z.object({
  name: z.string().min(1),
  storagePath: z.string().min(1),
  contentType: z.string().min(1),
  durationSeconds: z.number().int().positive().optional(),
  branchId: z.string().uuid().optional(),
});

const playlistCreateSchema = z.object({
  name: z.string().min(1),
  mediaIds: z.array(z.string()).optional(),
  branchId: z.string().uuid().optional(),
});

const playlistUpdateSchema = z.object({
  name: z.string().min(1).optional(),
  mediaIds: z.array(z.string()).optional(),
});

const scheduleCreateSchema = z.object({
  playlistId: z.string().uuid(),
  daypart: z.string().min(1),
  startsAt: z.string().datetime(),
  endsAt: z.string().datetime(),
  branchId: z.string().uuid().optional(),
});

const displayCreateSchema = z.object({
  name: z.string().min(1),
  groupName: z.string().optional(),
  branchId: z.string().uuid().optional(),
});

const assignSchema = z.object({ playlistId: z.string().uuid() });
const mediaIdSchema = z.object({ mediaId: z.string().min(1) });

export const signageRouter = Router();

// ── Media ─────────────────────────────────────────────────────────────────────

signageRouter.post('/media', authorize('display:manage'), (req, res) => {
  const parsed = mediaCreateSchema.safeParse(req.body);
  if (!parsed.success || !req.tenantContext) {
    res.status(400).json({ error: parsed.success ? 'Missing tenant context' : parsed.error.flatten() });
    return;
  }
  try {
    res.status(201).json(createMediaAsset({
      tenantId: req.tenantContext.tenantId,
      hospitalId: req.tenantContext.hospitalId,
      ...parsed.data,
    }));
  } catch (e) { handleAppError(e, res); }
});

signageRouter.get('/media', authorize('display:read'), (req, res) => {
  if (!req.tenantContext) { res.status(400).json({ error: 'Missing tenant context' }); return; }
  res.status(200).json(listMediaAssets(req.tenantContext.tenantId, req.tenantContext.hospitalId));
});

signageRouter.delete('/media/:id', authorize('display:manage'), (req, res) => {
  if (!req.tenantContext) { res.status(400).json({ error: 'Missing tenant context' }); return; }
  try { deleteMediaAsset(String(req.params.id), req.tenantContext.tenantId); res.status(204).end(); } catch (e) { handleAppError(e, res); }
});

// ── Playlists ─────────────────────────────────────────────────────────────────

signageRouter.post('/playlists', authorize('display:manage'), (req, res) => {
  const parsed = playlistCreateSchema.safeParse(req.body);
  if (!parsed.success || !req.tenantContext) {
    res.status(400).json({ error: parsed.success ? 'Missing tenant context' : parsed.error.flatten() });
    return;
  }
  try {
    res.status(201).json(createPlaylist({
      tenantId: req.tenantContext.tenantId,
      hospitalId: req.tenantContext.hospitalId,
      ...parsed.data,
    }));
  } catch (e) { handleAppError(e, res); }
});

signageRouter.get('/playlists', authorize('display:read'), (req, res) => {
  if (!req.tenantContext) { res.status(400).json({ error: 'Missing tenant context' }); return; }
  res.status(200).json(listPlaylists(req.tenantContext.tenantId, req.tenantContext.hospitalId));
});

signageRouter.patch('/playlists/:id', authorize('display:manage'), (req, res) => {
  const parsed = playlistUpdateSchema.safeParse(req.body);
  if (!parsed.success || !req.tenantContext) {
    res.status(400).json({ error: parsed.success ? 'Missing tenant context' : parsed.error.flatten() });
    return;
  }
  try {
    res.status(200).json(updatePlaylist(String(req.params.id), req.tenantContext.tenantId, parsed.data));
  } catch (e) { handleAppError(e, res); }
});

signageRouter.post('/playlists/:id/media', authorize('display:manage'), (req, res) => {
  const parsed = mediaIdSchema.safeParse(req.body);
  if (!parsed.success || !req.tenantContext) {
    res.status(400).json({ error: parsed.success ? 'Missing tenant context' : parsed.error.flatten() });
    return;
  }
  try {
    res.status(200).json(addMediaToPlaylist(String(req.params.id), req.tenantContext.tenantId, parsed.data.mediaId));
  } catch (e) { handleAppError(e, res); }
});

signageRouter.delete('/playlists/:id/media/:mediaId', authorize('display:manage'), (req, res) => {
  if (!req.tenantContext) { res.status(400).json({ error: 'Missing tenant context' }); return; }
  try {
    res.status(200).json(removeMediaFromPlaylist(String(req.params.id), req.tenantContext.tenantId, String(req.params.mediaId)));
  } catch (e) { handleAppError(e, res); }
});

signageRouter.delete('/playlists/:id', authorize('display:manage'), (req, res) => {
  if (!req.tenantContext) { res.status(400).json({ error: 'Missing tenant context' }); return; }
  try { deletePlaylist(String(req.params.id), req.tenantContext.tenantId); res.status(204).end(); } catch (e) { handleAppError(e, res); }
});

// ── Schedules ─────────────────────────────────────────────────────────────────

signageRouter.post('/schedules', authorize('display:manage'), (req, res) => {
  const parsed = scheduleCreateSchema.safeParse(req.body);
  if (!parsed.success || !req.tenantContext) {
    res.status(400).json({ error: parsed.success ? 'Missing tenant context' : parsed.error.flatten() });
    return;
  }
  try {
    res.status(201).json(createSchedule({
      tenantId: req.tenantContext.tenantId,
      hospitalId: req.tenantContext.hospitalId,
      ...parsed.data,
      startsAt: new Date(parsed.data.startsAt),
      endsAt: new Date(parsed.data.endsAt),
    }));
  } catch (e) { handleAppError(e, res); }
});

signageRouter.get('/schedules', authorize('display:read'), (req, res) => {
  if (!req.tenantContext) { res.status(400).json({ error: 'Missing tenant context' }); return; }
  res.status(200).json(listSchedules(req.tenantContext.tenantId, req.tenantContext.hospitalId));
});

signageRouter.get('/schedules/active', authorize('display:read'), (req, res) => {
  if (!req.tenantContext) { res.status(400).json({ error: 'Missing tenant context' }); return; }
  const active = getActiveSchedule(req.tenantContext.tenantId, req.tenantContext.hospitalId);
  res.status(200).json(active ?? null);
});

signageRouter.delete('/schedules/:id', authorize('display:manage'), (req, res) => {
  if (!req.tenantContext) { res.status(400).json({ error: 'Missing tenant context' }); return; }
  try { deleteSchedule(String(req.params.id), req.tenantContext.tenantId); res.status(204).end(); } catch (e) { handleAppError(e, res); }
});

// ── Displays ──────────────────────────────────────────────────────────────────

signageRouter.post('/displays', authorize('display:manage'), (req, res) => {
  const parsed = displayCreateSchema.safeParse(req.body);
  if (!parsed.success || !req.tenantContext) {
    res.status(400).json({ error: parsed.success ? 'Missing tenant context' : parsed.error.flatten() });
    return;
  }
  try {
    res.status(201).json(createDisplay({
      tenantId: req.tenantContext.tenantId,
      hospitalId: req.tenantContext.hospitalId,
      ...parsed.data,
    }));
  } catch (e) { handleAppError(e, res); }
});

signageRouter.get('/displays', authorize('display:read'), (req, res) => {
  if (!req.tenantContext) { res.status(400).json({ error: 'Missing tenant context' }); return; }
  res.status(200).json(listDisplays(req.tenantContext.tenantId, req.tenantContext.hospitalId));
});

signageRouter.patch('/displays/:id/assign', authorize('display:manage'), (req, res) => {
  const parsed = assignSchema.safeParse(req.body);
  if (!parsed.success || !req.tenantContext) {
    res.status(400).json({ error: parsed.success ? 'Missing tenant context' : parsed.error.flatten() });
    return;
  }
  try {
    res.status(200).json(assignPlaylistToDisplay(String(req.params.id), req.tenantContext.tenantId, parsed.data.playlistId));
  } catch (e) { handleAppError(e, res); }
});

signageRouter.post('/displays/:id/heartbeat', authorize('display:read'), (req, res) => {
  if (!req.tenantContext) { res.status(400).json({ error: 'Missing tenant context' }); return; }
  try {
    res.status(200).json(recordDisplayHeartbeat(String(req.params.id), req.tenantContext.tenantId));
  } catch (e) { handleAppError(e, res); }
});

signageRouter.delete('/displays/:id', authorize('display:manage'), (req, res) => {
  if (!req.tenantContext) { res.status(400).json({ error: 'Missing tenant context' }); return; }
  try { deleteDisplay(String(req.params.id), req.tenantContext.tenantId); res.status(204).end(); } catch (e) { handleAppError(e, res); }
});
