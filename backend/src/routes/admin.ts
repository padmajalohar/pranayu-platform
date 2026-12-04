import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { logAudit } from '../lib/audit';
import { AuthRequest, requireAuth, requireRoles } from '../middleware/auth';

const router = Router();

router.get('/users', requireAuth, requireRoles('ADMIN'), async (_req, res) => {
  try {
    const users = await prisma.user.findMany({
      select: {
        id: true,
        email: true,
        fullName: true,
        role: true,
        phone: true,
        department: true,
        specialization: true,
        availability: true,
        doctorCode: true,
        isActive: true,
        lastLoginAt: true,
        createdAt: true,
        _count: { select: { assignedPatients: true } },
      },
      orderBy: [{ role: 'asc' }, { fullName: 'asc' }],
    });
    res.json({ users });
  } catch (err) {
    console.error('[Admin Users]', err);
    res.status(500).json({ error: 'Failed to load users.' });
  }
});

router.post('/users', requireAuth, requireRoles('ADMIN'), async (req: AuthRequest, res) => {
  try {
    const schema = z.object({
      fullName: z.string().min(2),
      email: z.string().email(),
      password: z.string().min(6),
      role: z.enum(['ADMIN', 'DOCTOR', 'NURSE', 'PATIENT']),
      phone: z.string().optional(),
      department: z.string().optional(),
      specialization: z.string().optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid user data' });
      return;
    }

    const exists = await prisma.user.findUnique({ where: { email: parsed.data.email.toLowerCase() } });
    if (exists) {
      res.status(409).json({ error: 'An account with this email already exists.' });
      return;
    }

    const passwordHash = await bcrypt.hash(parsed.data.password, 10);
    let doctorCode: string | null = null;
    if (parsed.data.role === 'DOCTOR') {
      const docCount = await prisma.user.count({ where: { role: 'DOCTOR' } });
      doctorCode = `DOC-${1001 + docCount}`;
    }

    const user = await prisma.user.create({
      data: {
        email: parsed.data.email.toLowerCase(),
        passwordHash,
        fullName: parsed.data.fullName,
        role: parsed.data.role,
        phone: parsed.data.phone || '+91-98000-00000',
        department: parsed.data.department || 'General Medicine',
        specialization: parsed.data.specialization || (parsed.data.role === 'DOCTOR' ? 'Internal Medicine' : undefined),
        doctorCode,
        isSynthetic: true,
      },
      select: {
        id: true,
        email: true,
        fullName: true,
        role: true,
        department: true,
        specialization: true,
        doctorCode: true,
        isActive: true,
      },
    });

    await logAudit({
      userId: req.user!.id,
      userEmail: req.user!.email,
      userRole: req.user!.role,
      action: 'USER_CREATED',
      entityType: 'USER',
      entityId: user.id,
      details: `Registered ${user.role} account for ${user.fullName} (${user.email}).`,
      ipAddress: req.ip,
    });

    res.status(201).json({ user });
  } catch (err) {
    console.error('[Admin Create User]', err);
    res.status(500).json({ error: 'Failed to create user account.' });
  }
});

router.patch('/users/:id/status', requireAuth, requireRoles('ADMIN'), async (req: AuthRequest, res) => {
  try {
    const id = String(req.params.id);
    const isActive = Boolean(req.body.isActive);
    const updated = await prisma.user.update({
      where: { id },
      data: { isActive },
      select: { id: true, fullName: true, isActive: true },
    });

    await logAudit({
      userId: req.user!.id,
      userEmail: req.user!.email,
      userRole: req.user!.role,
      action: isActive ? 'USER_ACTIVATED' : 'USER_DEACTIVATED',
      entityType: 'USER',
      entityId: id,
      details: `${updated.fullName} account ${isActive ? 'activated' : 'deactivated'}.`,
      ipAddress: req.ip,
    });

    res.json({ user: updated });
  } catch (err) {
    console.error('[Toggle User Status]', err);
    res.status(500).json({ error: 'Failed to update user status.' });
  }
});

// Departments
router.get('/departments', requireAuth, async (_req, res) => {
  try {
    const [departments, patients] = await Promise.all([
      prisma.department.findMany({ orderBy: { name: 'asc' } }),
      prisma.patient.findMany({ select: { department: true, riskCategory: true } }),
    ]);

    const enriched = departments.map((dept) => {
      const deptPatients = patients.filter((p) => p.department === dept.name);
      return {
        ...dept,
        occupiedBeds: deptPatients.length,
        criticalCount: deptPatients.filter((p) => p.riskCategory === 'RED').length,
      };
    });

    res.json({ departments: enriched });
  } catch (err) {
    console.error('[Departments List]', err);
    res.status(500).json({ error: 'Failed to load departments.' });
  }
});

router.post('/departments', requireAuth, requireRoles('ADMIN'), async (req: AuthRequest, res) => {
  try {
    const schema = z.object({
      name: z.string().min(2),
      code: z.string().min(2).max(12),
      floor: z.string().min(1),
      headDoctor: z.string().optional(),
      bedCapacity: z.coerce.number().int().min(1).max(200).default(20),
      description: z.string().optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid department data' });
      return;
    }

    const department = await prisma.department.create({
      data: {
        ...parsed.data,
        code: parsed.data.code.toUpperCase(),
      },
    });

    await logAudit({
      userId: req.user!.id,
      userEmail: req.user!.email,
      userRole: req.user!.role,
      action: 'DEPARTMENT_CREATED',
      entityType: 'DEPARTMENT',
      entityId: department.id,
      details: `Created department ${department.name} (${department.code}).`,
      ipAddress: req.ip,
    });

    res.status(201).json({ department });
  } catch (err) {
    console.error('[Create Department]', err);
    res.status(500).json({ error: 'Failed to create department (name or code may already exist).' });
  }
});

// Audit Logs (Paginated)
router.get('/audit-logs', requireAuth, requireRoles('ADMIN', 'DOCTOR'), async (req, res) => {
  try {
    const page = Math.max(1, parseInt(String(req.query.page || '1'), 10));
    const limit = Math.min(100, Math.max(10, parseInt(String(req.query.limit || '25'), 10)));
    const entityType = String(req.query.entityType || 'ALL');

    const where = entityType !== 'ALL' ? { entityType } : {};
    const [logs, total] = await Promise.all([
      prisma.auditLog.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.auditLog.count({ where }),
    ]);

    res.json({ logs, total, page, totalPages: Math.max(1, Math.ceil(total / limit)) });
  } catch (err) {
    console.error('[Audit Logs]', err);
    res.status(500).json({ error: 'Failed to fetch audit logs.' });
  }
});

export default router;
