import { Router } from 'express';
import multer from 'multer';
import { z } from 'zod';
import { authorize } from '../../core/rbac/authorize';
import { handleAppError } from '../../core/errors/app-error';
import { uploadFile } from '../../core/storage/minio';
import {
  createMediaAsset, listMediaAssets, deleteMediaAsset,
  createPlaylist, listPlaylists, getPlaylist, updatePlaylist,
  addItemToPlaylist, removeItemFromPlaylist, reorderPlaylistItems, deletePlaylist,
  createSchedule, listSchedules, getActiveSchedule, deleteSchedule,
  createDisplay, listDisplays, assignPlaylistToDisplay, unassignPlaylistFromDisplay,
  recordDisplayHeartbeat, getDisplayPlayer, deleteDisplay,
} from './signage.service';

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 200 * 1024 * 1024 } });

const playlistCreateSchema = z.object({ name: z.string().min(1), branchId: z.string().uuid().optional() });
const playlistUpdateSchema = z.object({ name: z.string().min(1) });
const playlistItemSchema = z.object({ mediaId: z.string().min(1) });
const reorderSchema = z.object({ itemIds: z.array(z.string()) });
const scheduleCreateSchema = z.object({
  playlistId: z.string().uuid(),
  daypart: z.string().min(1),
  startsAt: z.string().datetime(),
  endsAt: z.string().datetime(),
  branchId: z.string().uuid().optional(),
});
const displayCreateSchema = z.object({ name: z.string().min(1), groupName: z.string().optional(), branchId: z.string().uuid().optional() });
const assignSchema = z.object({ playlistId: z.string().uuid() });

// ── Public router (no tenant/auth middleware) ──────────────────────────────────

export const signagePublicRouter = Router();

signagePublicRouter.post('/displays/:id/heartbeat', async (req, res) => {
  try {
    await recordDisplayHeartbeat(String(req.params.id));
    res.status(200).json({ ok: true });
  } catch (e) { handleAppError(e, res); }
});

signagePublicRouter.get('/displays/:id/player', async (req, res) => {
  try {
    res.status(200).json(await getDisplayPlayer(String(req.params.id)));
  } catch (e) { handleAppError(e, res); }
});

// ── Authenticated router ───────────────────────────────────────────────────────

export const signageRouter = Router();

// ── Media ─────────────────────────────────────────────────────────────────────

signageRouter.post('/media/upload', authorize('display:manage'), upload.single('file'), async (req, res) => {
  if (!req.tenantContext || !req.file) {
    res.status(400).json({ error: req.tenantContext ? 'No file uploaded' : 'Missing tenant context' });
    return;
  }
  try {
    const { tenantId, hospitalId, branchId } = req.tenantContext;
    const ext = req.file.originalname.split('.').pop() ?? 'bin';
    const objectName = `media/${tenantId}/${crypto.randomUUID()}.${ext}`;
    await uploadFile(req.file.buffer, objectName, req.file.mimetype);
    const asset = await createMediaAsset({
      tenantId,
      hospitalId,
      branchId,
      name: req.file.originalname,
      storagePath: objectName,
      contentType: req.file.mimetype,
    });
    res.status(201).json(asset);
  } catch (e) { handleAppError(e, res); }
});

signageRouter.get('/media', authorize('display:read'), async (req, res) => {
  if (!req.tenantContext) { res.status(400).json({ error: 'Missing tenant context' }); return; }
  try { res.status(200).json(await listMediaAssets(req.tenantContext.tenantId, req.tenantContext.hospitalId)); }
  catch (e) { handleAppError(e, res); }
});

signageRouter.delete('/media/:id', authorize('display:manage'), async (req, res) => {
  if (!req.tenantContext) { res.status(400).json({ error: 'Missing tenant context' }); return; }
  try { await deleteMediaAsset(String(req.params.id), req.tenantContext.tenantId); res.status(204).end(); }
  catch (e) { handleAppError(e, res); }
});

// ── Playlists ─────────────────────────────────────────────────────────────────

signageRouter.post('/playlists', authorize('display:manage'), async (req, res) => {
  const parsed = playlistCreateSchema.safeParse(req.body);
  if (!parsed.success || !req.tenantContext) { res.status(400).json({ error: parsed.success ? 'Missing tenant context' : parsed.error.flatten() }); return; }
  try {
    res.status(201).json(await createPlaylist({ tenantId: req.tenantContext.tenantId, hospitalId: req.tenantContext.hospitalId, ...parsed.data }));
  } catch (e) { handleAppError(e, res); }
});

signageRouter.get('/playlists', authorize('display:read'), async (req, res) => {
  if (!req.tenantContext) { res.status(400).json({ error: 'Missing tenant context' }); return; }
  try { res.status(200).json(await listPlaylists(req.tenantContext.tenantId, req.tenantContext.hospitalId)); }
  catch (e) { handleAppError(e, res); }
});

signageRouter.get('/playlists/:id', authorize('display:read'), async (req, res) => {
  if (!req.tenantContext) { res.status(400).json({ error: 'Missing tenant context' }); return; }
  try { res.status(200).json(await getPlaylist(String(req.params.id), req.tenantContext.tenantId)); }
  catch (e) { handleAppError(e, res); }
});

signageRouter.patch('/playlists/:id', authorize('display:manage'), async (req, res) => {
  const parsed = playlistUpdateSchema.safeParse(req.body);
  if (!parsed.success || !req.tenantContext) { res.status(400).json({ error: parsed.success ? 'Missing tenant context' : parsed.error.flatten() }); return; }
  try { res.status(200).json(await updatePlaylist(String(req.params.id), req.tenantContext.tenantId, parsed.data)); }
  catch (e) { handleAppError(e, res); }
});

signageRouter.post('/playlists/:id/items', authorize('display:manage'), async (req, res) => {
  const parsed = playlistItemSchema.safeParse(req.body);
  if (!parsed.success || !req.tenantContext) { res.status(400).json({ error: parsed.success ? 'Missing tenant context' : parsed.error.flatten() }); return; }
  try { res.status(201).json(await addItemToPlaylist(String(req.params.id), req.tenantContext.tenantId, parsed.data.mediaId)); }
  catch (e) { handleAppError(e, res); }
});

signageRouter.delete('/playlists/:id/items/:itemId', authorize('display:manage'), async (req, res) => {
  if (!req.tenantContext) { res.status(400).json({ error: 'Missing tenant context' }); return; }
  try { await removeItemFromPlaylist(String(req.params.id), req.tenantContext.tenantId, String(req.params.itemId)); res.status(204).end(); }
  catch (e) { handleAppError(e, res); }
});

signageRouter.put('/playlists/:id/items/reorder', authorize('display:manage'), async (req, res) => {
  const parsed = reorderSchema.safeParse(req.body);
  if (!parsed.success || !req.tenantContext) { res.status(400).json({ error: parsed.success ? 'Missing tenant context' : parsed.error.flatten() }); return; }
  try { await reorderPlaylistItems(String(req.params.id), req.tenantContext.tenantId, parsed.data.itemIds); res.status(204).end(); }
  catch (e) { handleAppError(e, res); }
});

signageRouter.delete('/playlists/:id', authorize('display:manage'), async (req, res) => {
  if (!req.tenantContext) { res.status(400).json({ error: 'Missing tenant context' }); return; }
  try { await deletePlaylist(String(req.params.id), req.tenantContext.tenantId); res.status(204).end(); }
  catch (e) { handleAppError(e, res); }
});

// ── Schedules ─────────────────────────────────────────────────────────────────

signageRouter.post('/schedules', authorize('display:manage'), async (req, res) => {
  const parsed = scheduleCreateSchema.safeParse(req.body);
  if (!parsed.success || !req.tenantContext) { res.status(400).json({ error: parsed.success ? 'Missing tenant context' : parsed.error.flatten() }); return; }
  try {
    res.status(201).json(await createSchedule({
      tenantId: req.tenantContext.tenantId,
      hospitalId: req.tenantContext.hospitalId,
      ...parsed.data,
      startsAt: new Date(parsed.data.startsAt),
      endsAt: new Date(parsed.data.endsAt),
    }));
  } catch (e) { handleAppError(e, res); }
});

signageRouter.get('/schedules/active', authorize('display:read'), async (req, res) => {
  if (!req.tenantContext) { res.status(400).json({ error: 'Missing tenant context' }); return; }
  try { res.status(200).json(await getActiveSchedule(req.tenantContext.tenantId, req.tenantContext.hospitalId) ?? null); }
  catch (e) { handleAppError(e, res); }
});

signageRouter.get('/schedules', authorize('display:read'), async (req, res) => {
  if (!req.tenantContext) { res.status(400).json({ error: 'Missing tenant context' }); return; }
  try { res.status(200).json(await listSchedules(req.tenantContext.tenantId, req.tenantContext.hospitalId)); }
  catch (e) { handleAppError(e, res); }
});

signageRouter.delete('/schedules/:id', authorize('display:manage'), async (req, res) => {
  if (!req.tenantContext) { res.status(400).json({ error: 'Missing tenant context' }); return; }
  try { await deleteSchedule(String(req.params.id), req.tenantContext.tenantId); res.status(204).end(); }
  catch (e) { handleAppError(e, res); }
});

// ── Displays ──────────────────────────────────────────────────────────────────

signageRouter.post('/displays', authorize('display:manage'), async (req, res) => {
  const parsed = displayCreateSchema.safeParse(req.body);
  if (!parsed.success || !req.tenantContext) { res.status(400).json({ error: parsed.success ? 'Missing tenant context' : parsed.error.flatten() }); return; }
  try { res.status(201).json(await createDisplay({ tenantId: req.tenantContext.tenantId, hospitalId: req.tenantContext.hospitalId, ...parsed.data })); }
  catch (e) { handleAppError(e, res); }
});

signageRouter.get('/displays', authorize('display:read'), async (req, res) => {
  if (!req.tenantContext) { res.status(400).json({ error: 'Missing tenant context' }); return; }
  try { res.status(200).json(await listDisplays(req.tenantContext.tenantId, req.tenantContext.hospitalId)); }
  catch (e) { handleAppError(e, res); }
});

signageRouter.patch('/displays/:id/assign', authorize('display:manage'), async (req, res) => {
  const parsed = assignSchema.safeParse(req.body);
  if (!parsed.success || !req.tenantContext) { res.status(400).json({ error: parsed.success ? 'Missing tenant context' : parsed.error.flatten() }); return; }
  try { res.status(200).json(await assignPlaylistToDisplay(String(req.params.id), req.tenantContext.tenantId, parsed.data.playlistId)); }
  catch (e) { handleAppError(e, res); }
});

signageRouter.delete('/displays/:id/assign', authorize('display:manage'), async (req, res) => {
  if (!req.tenantContext) { res.status(400).json({ error: 'Missing tenant context' }); return; }
  try { res.status(200).json(await unassignPlaylistFromDisplay(String(req.params.id), req.tenantContext.tenantId)); }
  catch (e) { handleAppError(e, res); }
});

signageRouter.delete('/displays/:id', authorize('display:manage'), async (req, res) => {
  if (!req.tenantContext) { res.status(400).json({ error: 'Missing tenant context' }); return; }
  try { await deleteDisplay(String(req.params.id), req.tenantContext.tenantId); res.status(204).end(); }
  catch (e) { handleAppError(e, res); }
});

