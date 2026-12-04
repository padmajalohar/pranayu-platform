import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { logAudit } from '../lib/audit';
import { AuthRequest, requireAuth, signToken } from '../middleware/auth';

const router = Router();

const loginSchema = z.object({
  email: z.string().email('Valid email address is required'),
  password: z.string().min(4, 'Password is required'),
});

router.post('/login', async (req, res) => {
  try {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid credentials format' });
      return;
    }

    const { email, password } = parsed.data;
    const user = await prisma.user.findUnique({ where: { email: email.toLowerCase().trim() } });

    if (!user || !user.isActive) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    await prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
    });

    const token = signToken({
      id: user.id,
      email: user.email,
      fullName: user.fullName,
      role: user.role as 'ADMIN' | 'DOCTOR' | 'NURSE' | 'PATIENT',
      department: user.department,
      linkedPatientId: user.linkedPatientId,
    });

    await logAudit({
      userId: user.id,
      userEmail: user.email,
      userRole: user.role,
      action: 'USER_LOGIN',
      entityType: 'USER',
      entityId: user.id,
      details: `${user.fullName} (${user.role}) signed into PRANAYU.`,
      ipAddress: req.ip,
    });

    res.json({
      token,
      user: {
        id: user.id,
        email: user.email,
        fullName: user.fullName,
        role: user.role,
        department: user.department,
        specialization: user.specialization,
        availability: user.availability,
        phone: user.phone,
        doctorCode: user.doctorCode,
        linkedPatientId: user.linkedPatientId,
        avatarUrl: user.avatarUrl,
        isSynthetic: user.isSynthetic,
      },
    });
  } catch (err) {
    console.error('[Auth Login]', err);
    res.status(500).json({ error: 'Internal authentication error.' });
  }
});

router.get('/me', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user!.id },
      select: {
        id: true,
        email: true,
        fullName: true,
        role: true,
        department: true,
        specialization: true,
        availability: true,
        phone: true,
        doctorCode: true,
        linkedPatientId: true,
        avatarUrl: true,
        lastLoginAt: true,
        isSynthetic: true,
      },
    });
    if (!user) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }
    res.json({ user });
  } catch (err) {
    console.error('[Auth Me]', err);
    res.status(500).json({ error: 'Failed to fetch current user profile.' });
  }
});

router.put('/profile', requireAuth, async (req: AuthRequest, res) => {
  try {
    const schema = z.object({
      fullName: z.string().min(2).optional(),
      phone: z.string().optional(),
      availability: z.enum(['AVAILABLE', 'BUSY', 'ON_CALL', 'OFF_DUTY']).optional(),
      currentPassword: z.string().optional(),
      newPassword: z.string().min(6).optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid profile data' });
      return;
    }

    const data: Record<string, unknown> = {};
    if (parsed.data.fullName) data.fullName = parsed.data.fullName;
    if (parsed.data.phone !== undefined) data.phone = parsed.data.phone;
    if (parsed.data.availability) data.availability = parsed.data.availability;

    if (parsed.data.newPassword) {
      const existing = await prisma.user.findUnique({ where: { id: req.user!.id } });
      if (!existing) {
        res.status(404).json({ error: 'User not found.' });
        return;
      }
      if (parsed.data.currentPassword) {
        const match = await bcrypt.compare(parsed.data.currentPassword, existing.passwordHash);
        if (!match) {
          res.status(400).json({ error: 'Current password is incorrect.' });
          return;
        }
      }
      data.passwordHash = await bcrypt.hash(parsed.data.newPassword, 10);
    }

    const updated = await prisma.user.update({
      where: { id: req.user!.id },
      data,
      select: {
        id: true,
        email: true,
        fullName: true,
        role: true,
        department: true,
        specialization: true,
        availability: true,
        phone: true,
        doctorCode: true,
        linkedPatientId: true,
      },
    });

    await logAudit({
      userId: req.user!.id,
      userEmail: req.user!.email,
      userRole: req.user!.role,
      action: 'PROFILE_UPDATED',
      entityType: 'USER',
      entityId: req.user!.id,
      details: 'Updated account profile preferences.',
      ipAddress: req.ip,
    });

    res.json({ user: updated });
  } catch (err) {
    console.error('[Auth Profile]', err);
    res.status(500).json({ error: 'Failed to update profile.' });
  }
});

export default router;
