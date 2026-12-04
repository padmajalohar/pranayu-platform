import { Router } from 'express';
import { requireAuth } from '../middleware/auth';
import { getSystemIntegrationHealth } from '../services/cloudAdapters';
import { iotSimulator } from '../services/iotSimulator';

const router = Router();

router.get('/status', requireAuth, async (_req, res) => {
  try {
    const health = await getSystemIntegrationHealth(iotSimulator.getStatus().running);
    res.json(health);
  } catch (err) {
    console.error('[Cloud Status]', err);
    res.status(500).json({ error: 'Failed to check cloud integration status.' });
  }
});

export default router;
