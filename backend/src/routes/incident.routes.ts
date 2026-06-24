import { Router, Request, Response, NextFunction } from 'express';
import { authenticate, requireWorkspace } from '../middleware/auth';
import { validate, z } from '../middleware/validate';
import { sendSuccess, sendPaginated, sendCreated, getPagination } from '../utils/response';
import { incidentService, ServiceContext } from '../services';
import { Severity, IncidentStatus } from '@prisma/client';

const router = Router();

router.use(authenticate);
router.use(requireWorkspace);

const createIncidentSchema = {
  body: z.object({
    title: z.string().min(1, 'Title is required'),
    description: z.string().optional(),
    severity: z.enum(['CRITICAL', 'HIGH', 'MEDIUM', 'LOW']),
    serviceId: z.string().uuid().optional(),
    assigneeId: z.string().uuid().optional(),
  }),
};

const updateIncidentSchema = {
  body: z.object({
    title: z.string().min(1).optional(),
    description: z.string().optional(),
    severity: z.enum(['CRITICAL', 'HIGH', 'MEDIUM', 'LOW']).optional(),
    status: z.enum(['OPEN', 'ACKNOWLEDGED', 'IN_PROGRESS', 'RESOLVED', 'CLOSED']).optional(),
    serviceId: z.string().uuid().optional(),
    assigneeId: z.string().uuid().optional(),
  }),
};

const resolveIncidentSchema = {
  body: z.object({
    resolution: z.string().min(1, 'Resolution is required'),
  }),
};

const addCommentSchema = {
  body: z.object({
    comment: z.string().min(1, 'Comment is required'),
  }),
};

/**
 * @swagger
 * /incidents:
 *   get:
 *     summary: List incidents
 *     tags: [Incidents]
 *     parameters:
 *       - $ref: '#/components/parameters/PageParam'
 *       - $ref: '#/components/parameters/LimitParam'
 *       - $ref: '#/components/parameters/WorkspaceHeader'
 *       - name: status
 *         in: query
 *         schema:
 *           type: string
 *           enum: [OPEN, ACKNOWLEDGED, IN_PROGRESS, RESOLVED, CLOSED]
 *       - name: severity
 *         in: query
 *         schema:
 *           type: string
 *           enum: [CRITICAL, HIGH, MEDIUM, LOW]
 *       - name: serviceId
 *         in: query
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: List of incidents
 */
router.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const workspaceId = req.workspace!.id;
    const pagination = getPagination(req);

    const result = await incidentService.list(workspaceId, pagination, {
      status: req.query.status as IncidentStatus,
      severity: req.query.severity as Severity,
      serviceId: req.query.serviceId as string,
      assigneeId: req.query.assigneeId as string,
    });

    sendPaginated(res, result.data, result.pagination);
  } catch (error) {
    next(error);
  }
});

/**
 * @swagger
 * /incidents:
 *   post:
 *     summary: Create incident
 *     tags: [Incidents]
 *     parameters:
 *       - $ref: '#/components/parameters/WorkspaceHeader'
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - title
 *               - severity
 *             properties:
 *               title:
 *                 type: string
 *               description:
 *                 type: string
 *               severity:
 *                 type: string
 *                 enum: [CRITICAL, HIGH, MEDIUM, LOW]
 *               serviceId:
 *                 type: string
 *               assigneeId:
 *                 type: string
 *     responses:
 *       201:
 *         description: Incident created
 */
router.post('/', validate(createIncidentSchema), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const workspaceId = req.workspace!.id;
    const context: ServiceContext = {
      userId: req.user!.userId,
      workspaceId,
      organizationId: req.user!.organizationId,
    };

    const incident = await incidentService.create(workspaceId, req.body, context);

    sendCreated(res, incident, 'Incident created successfully');
  } catch (error) {
    next(error);
  }
});

/**
 * @swagger
 * /incidents/stats:
 *   get:
 *     summary: Get incident statistics
 *     tags: [Incidents]
 *     parameters:
 *       - $ref: '#/components/parameters/WorkspaceHeader'
 *     responses:
 *       200:
 *         description: Incident statistics
 */
router.get('/stats', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const workspaceId = req.workspace!.id;

    const stats = await incidentService.getStats(workspaceId);

    sendSuccess(res, stats);
  } catch (error) {
    next(error);
  }
});

/**
 * @swagger
 * /incidents/{id}:
 *   get:
 *     summary: Get incident by ID
 *     tags: [Incidents]
 *     parameters:
 *       - name: id
 *         in: path
 *         required: true
 *         schema:
 *           type: string
 *       - $ref: '#/components/parameters/WorkspaceHeader'
 *     responses:
 *       200:
 *         description: Incident details
 */
router.get('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const incidentId = req.params.id as string;

    const incident = await incidentService.getById(incidentId);

    sendSuccess(res, incident);
  } catch (error) {
    next(error);
  }
});

/**
 * @swagger
 * /incidents/{id}:
 *   patch:
 *     summary: Update incident
 *     tags: [Incidents]
 *     parameters:
 *       - name: id
 *         in: path
 *         required: true
 *         schema:
 *           type: string
 *       - $ref: '#/components/parameters/WorkspaceHeader'
 *     responses:
 *       200:
 *         description: Incident updated
 */
router.patch('/:id', validate(updateIncidentSchema), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const incidentId = req.params.id as string;
    const context: ServiceContext = {
      userId: req.user!.userId,
      workspaceId: req.workspace!.id,
      organizationId: req.user!.organizationId,
    };

    const incident = await incidentService.update(incidentId, req.body, context);

    sendSuccess(res, incident);
  } catch (error) {
    next(error);
  }
});

/**
 * @swagger
 * /incidents/{id}/acknowledge:
 *   post:
 *     summary: Acknowledge incident
 *     tags: [Incidents]
 *     parameters:
 *       - name: id
 *         in: path
 *         required: true
 *         schema:
 *           type: string
 *       - $ref: '#/components/parameters/WorkspaceHeader'
 *     responses:
 *       200:
 *         description: Incident acknowledged
 */
router.post('/:id/acknowledge', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const incidentId = req.params.id as string;
    const context: ServiceContext = {
      userId: req.user!.userId,
      workspaceId: req.workspace!.id,
      organizationId: req.user!.organizationId,
    };

    const incident = await incidentService.acknowledge(incidentId, context);

    sendSuccess(res, incident, 200, 'Incident acknowledged');
  } catch (error) {
    next(error);
  }
});

/**
 * @swagger
 * /incidents/{id}/resolve:
 *   post:
 *     summary: Resolve incident
 *     tags: [Incidents]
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
 *               - resolution
 *             properties:
 *               resolution:
 *                 type: string
 *     responses:
 *       200:
 *         description: Incident resolved
 */
router.post('/:id/resolve', validate(resolveIncidentSchema), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const incidentId = req.params.id as string;
    const { resolution } = req.body;
    const context: ServiceContext = {
      userId: req.user!.userId,
      workspaceId: req.workspace!.id,
      organizationId: req.user!.organizationId,
    };

    const incident = await incidentService.resolve(incidentId, resolution, context);

    sendSuccess(res, incident, 200, 'Incident resolved');
  } catch (error) {
    next(error);
  }
});

/**
 * @swagger
 * /incidents/{id}/comments:
 *   post:
 *     summary: Add comment to incident
 *     tags: [Incidents]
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
 *               - comment
 *             properties:
 *               comment:
 *                 type: string
 *     responses:
 *       200:
 *         description: Comment added
 */
router.post('/:id/comments', validate(addCommentSchema), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const incidentId = req.params.id as string;
    const { comment } = req.body;
    const context: ServiceContext = {
      userId: req.user!.userId,
      workspaceId: req.workspace!.id,
      organizationId: req.user!.organizationId,
    };

    await incidentService.addComment(incidentId, comment, context);

    sendSuccess(res, null, 200, 'Comment added');
  } catch (error) {
    next(error);
  }
});

export default router;
