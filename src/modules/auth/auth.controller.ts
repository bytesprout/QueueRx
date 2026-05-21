import { Router } from 'express';
import { z } from 'zod';
import { signAccessToken, signRefreshToken, verifyRefreshToken } from '../../core/auth/jwt';
import { findUserByEmail, verifyPassword } from '../tenant/tenant.service';
import { handleAppError } from '../../core/errors/app-error';

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
  tenantId: z.string().uuid(),
});
const refreshSchema = z.object({
  refreshToken: z.string().min(1),
});

export const authRouter = Router();

authRouter.post('/login', async (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.flatten() });
    return;
  }

  try {
    const { email, password, tenantId } = parsed.data;
    const user = await findUserByEmail(email, tenantId);
    if (!user || !verifyPassword(password, user.passwordHash)) {
      res.status(401).json({ error: 'Invalid credentials' });
      return;
    }

    const payload = {
      userId: user.id,
      role: user.role,
      tenantId: user.tenantId,
      hospitalId: user.hospitalId,
      branchId: user.branchId ?? undefined,
    };

    const accessToken = signAccessToken(payload);
    const refreshToken = signRefreshToken(payload);

    res.status(200).json({ accessToken, refreshToken });
  } catch (e) {
    handleAppError(e, res);
  }
});

authRouter.post('/refresh', (req, res) => {
  const parsed = refreshSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.flatten() });
    return;
  }

  try {
    const payload = verifyRefreshToken(parsed.data.refreshToken);
    const accessToken = signAccessToken(payload);
    res.status(200).json({ accessToken });
  } catch {
    res.status(401).json({ error: 'Invalid refresh token' });
  }
});
