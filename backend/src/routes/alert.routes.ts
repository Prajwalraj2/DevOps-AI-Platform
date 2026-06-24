import { Router, Request, Response, NextFunction } from 'express';
import { authenticate, requireWorkspace } from '../middleware/auth';
import { validate, z } from '../middleware/validate';
import { sendSuccess, sendPaginated, sendCreated, getPagination } from '../utils/response';
import { alertService, ServiceContext } from '../services';
import { Severity, AlertStatus } from '@prisma/client';

const router = Router();

router.use(authenticate);
router.use(requireWorkspace);

const createAlertSchema = {
  body: z.object({
    name: z.string().min(1, 'Name is required'),
    description: z.string().optional(),
    severity: z.enum(['CRITICAL', 'HIGH', 'MEDIUM', 'LOW', 'INFO']),
    serviceId: z.string().uuid().optional(),
    source: z.string().min(1, 'Source is required'),
    metadata: z.object({}).optional(),
  }),
};

const silenceAlertSchema = {
  body: z.object({
    durationMinutes: z.number().int().min(1).max(10080), // Max 7 days
  }),
};

/**
 * @swagger
 * /alerts:
 *   get:
 *     summary: List alerts
 *     tags: [Alerts]
 *     parameters:
 *       - $ref: '#/components/parameters/PageParam'
 *       - $ref: '#/components/parameters/LimitParam'
 *       - $ref: '#/components/parameters/WorkspaceHeader'
 *       - name: status
 *         in: query
 *         schema:
 *           type: string
 *           enum: [FIRING, PENDING, ACKNOWLEDGED, RESOLVED, SILENCED]
 *       - name: severity
 *         in: query
 *         schema:
 *           type: string
 *           enum: [CRITICAL, HIGH, MEDIUM, LOW, INFO]
 *       - name: source
 *         in: query
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: List of alerts
 */
router.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const workspaceId = req.workspace!.id;
    const pagination = getPagination(req);

    const result = await alertService.list(workspaceId, pagination, {
      status: req.query.status as AlertStatus,
      severity: req.query.severity as Severity,
      serviceId: req.query.serviceId as string,
    });

    sendPaginated(res, result.data, result.pagination);
  } catch (error) {
    next(error);
  }
});

/**
 * @swagger
 * /alerts:
 *   post:
 *     summary: Create alert (typically from monitoring systems)
 *     tags: [Alerts]
 *     parameters:
 *       - $ref: '#/components/parameters/WorkspaceHeader'
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - name
 *               - severity
 *               - source
 *             properties:
 *               name:
 *                 type: string
 *               description:
 *                 type: string
 *               severity:
 *                 type: string
 *                 enum: [CRITICAL, HIGH, MEDIUM, LOW, INFO]
 *               serviceId:
 *                 type: string
 *               source:
 *                 type: string
 *               metadata:
 *                 type: object
 *     responses:
 *       201:
 *         description: Alert created
 */
router.post('/', validate(createAlertSchema), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const workspaceId = req.workspace!.id;

    const alert = await alertService.create(workspaceId, req.body);

    sendCreated(res, alert, 'Alert created successfully');
  } catch (error) {
    next(error);
  }
});

/**
 * @swagger
 * /alerts/stats:
 *   get:
 *     summary: Get alert statistics
 *     tags: [Alerts]
 *     parameters:
 *       - $ref: '#/components/parameters/WorkspaceHeader'
 *     responses:
 *       200:
 *         description: Alert statistics
 */
router.get('/stats', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const workspaceId = req.workspace!.id;

    const stats = await alertService.getStats(workspaceId);

    sendSuccess(res, stats);
  } catch (error) {
    next(error);
  }
});

/**
 * @swagger
 * /alerts/{id}:
 *   get:
 *     summary: Get alert by ID
 *     tags: [Alerts]
 *     parameters:
 *       - name: id
 *         in: path
 *         required: true
 *         schema:
 *           type: string
 *       - $ref: '#/components/parameters/WorkspaceHeader'
 *     responses:
 *       200:
 *         description: Alert details
 */
router.get('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const alertId = req.params.id as string;

    const alert = await alertService.getById(alertId);

    sendSuccess(res, alert);
  } catch (error) {
    next(error);
  }
});

/**
 * @swagger
 * /alerts/{id}/acknowledge:
 *   post:
 *     summary: Acknowledge alert
 *     tags: [Alerts]
 *     parameters:
 *       - name: id
 *         in: path
 *         required: true
 *         schema:
 *           type: string
 *       - $ref: '#/components/parameters/WorkspaceHeader'
 *     responses:
 *       200:
 *         description: Alert acknowledged
 */
router.post('/:id/acknowledge', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const alertId = req.params.id as string;
    const context: ServiceContext = {
      userId: req.user!.userId,
      workspaceId: req.workspace!.id,
      organizationId: req.user!.organizationId,
    };

    const alert = await alertService.acknowledge(alertId, context);

    sendSuccess(res, alert, 200, 'Alert acknowledged');
  } catch (error) {
    next(error);
  }
});

/**
 * @swagger
 * /alerts/{id}/resolve:
 *   post:
 *     summary: Resolve alert
 *     tags: [Alerts]
 *     parameters:
 *       - name: id
 *         in: path
 *         required: true
 *         schema:
 *           type: string
 *       - $ref: '#/components/parameters/WorkspaceHeader'
 *     responses:
 *       200:
 *         description: Alert resolved
 */
router.post('/:id/resolve', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const alertId = req.params.id as string;
    const context: ServiceContext = {
      userId: req.user!.userId,
      workspaceId: req.workspace!.id,
      organizationId: req.user!.organizationId,
    };

    const alert = await alertService.resolve(alertId, context);

    sendSuccess(res, alert, 200, 'Alert resolved');
  } catch (error) {
    next(error);
  }
});

/**
 * @swagger
 * /alerts/{id}/silence:
 *   post:
 *     summary: Silence alert for specified duration
 *     tags: [Alerts]
 *     parameters:
 *       - name: id
 *         in: path
 *         required: true
 *         schema:
 *           type: string
 *       - $ref: '#/components/parameters/WorkspaceHeader'
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - durationMinutes
 *             properties:
 *               durationMinutes:
 *                 type: integer
 *                 minimum: 1
 *                 maximum: 10080
 *     responses:
 *       200:
 *         description: Alert silenced
 */
router.post('/:id/silence', validate(silenceAlertSchema), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const alertId = req.params.id as string;
    const { durationMinutes } = req.body;
    const context: ServiceContext = {
      userId: req.user!.userId,
      workspaceId: req.workspace!.id,
      organizationId: req.user!.organizationId,
    };

    const alert = await alertService.silence(alertId, durationMinutes, context);

    sendSuccess(res, alert, 200, 'Alert silenced');
  } catch (error) {
    next(error);
  }
});

/**
 * @swagger
 * /alerts/{id}/create-incident:
 *   post:
 *     summary: Create incident from alert
 *     tags: [Alerts]
 *     parameters:
 *       - name: id
 *         in: path
 *         required: true
 *         schema:
 *           type: string
 *       - $ref: '#/components/parameters/WorkspaceHeader'
 *     responses:
 *       201:
 *         description: Incident created from alert
 */
router.post('/:id/create-incident', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const alertId = req.params.id as string;
    const context: ServiceContext = {
      userId: req.user!.userId,
      workspaceId: req.workspace!.id,
      organizationId: req.user!.organizationId,
    };

    const incident = await alertService.createIncidentFromAlert(alertId, context);

    sendCreated(res, incident, 'Incident created from alert');
  } catch (error) {
    next(error);
  }
});

export default router;
