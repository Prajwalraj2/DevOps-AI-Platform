import { Router, Request, Response, NextFunction } from 'express';
import { authenticate, requireWorkspace } from '../middleware/auth';
import { validate, z } from '../middleware/validate';
import { sendSuccess, sendPaginated, sendCreated, getPagination } from '../utils/response';
import { serviceCatalogService, ServiceContext } from '../services';
import { ServiceStatus, ServiceTier, ServiceType } from '@prisma/client';

const router = Router();

router.use(authenticate);
router.use(requireWorkspace);

const createServiceSchema = {
  body: z.object({
    name: z.string().min(1, 'Name is required'),
    description: z.string().optional(),
    repository: z.string().url().optional(),
    tier: z.enum(['CRITICAL', 'HIGH', 'MEDIUM', 'LOW']).optional(),
    metadata: z.object({}).optional(),
    tags: z.array(z.string()).optional(),
    ownerId: z.string().uuid().optional(),
  }),
};

const updateServiceSchema = {
  body: z.object({
    name: z.string().min(1).optional(),
    description: z.string().optional(),
    repository: z.string().url().optional(),
    tier: z.enum(['CRITICAL', 'HIGH', 'MEDIUM', 'LOW']).optional(),
    status: z.enum(['ACTIVE', 'DEGRADED', 'DOWN', 'MAINTENANCE']).optional(),
    metadata: z.object({}).optional(),
    tags: z.array(z.string()).optional(),
    ownerId: z.string().uuid().optional(),
  }),
};

/**
 * @swagger
 * /services:
 *   get:
 *     summary: List services
 *     tags: [Services]
 *     parameters:
 *       - $ref: '#/components/parameters/PageParam'
 *       - $ref: '#/components/parameters/LimitParam'
 *       - $ref: '#/components/parameters/WorkspaceHeader'
 *       - name: status
 *         in: query
 *         schema:
 *           type: string
 *           enum: [ACTIVE, DEGRADED, DOWN, MAINTENANCE]
 *       - name: tier
 *         in: query
 *         schema:
 *           type: string
 *           enum: [CRITICAL, HIGH, MEDIUM, LOW]
 *       - name: search
 *         in: query
 *         schema:
 *           type: string
 *       - name: tag
 *         in: query
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: List of services
 */
router.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const workspaceId = req.workspace!.id;
    const pagination = getPagination(req);

    const result = await serviceCatalogService.list(workspaceId, pagination, {
      status: req.query.status as ServiceStatus,
      tier: req.query.tier as ServiceTier,
      type: req.query.type as ServiceType,
      search: req.query.search as string,
    });

    sendPaginated(res, result.data, result.pagination);
  } catch (error) {
    next(error);
  }
});

/**
 * @swagger
 * /services:
 *   post:
 *     summary: Create service
 *     tags: [Services]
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
 *             properties:
 *               name:
 *                 type: string
 *               description:
 *                 type: string
 *               repository:
 *                 type: string
 *               tier:
 *                 type: string
 *                 enum: [CRITICAL, HIGH, MEDIUM, LOW]
 *               tags:
 *                 type: array
 *                 items:
 *                   type: string
 *               ownerId:
 *                 type: string
 *     responses:
 *       201:
 *         description: Service created
 */
router.post('/', validate(createServiceSchema), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const workspaceId = req.workspace!.id;
    const context: ServiceContext = {
      userId: req.user!.userId,
      workspaceId,
      organizationId: req.user!.organizationId,
    };

    const service = await serviceCatalogService.create(workspaceId, req.body, context);

    sendCreated(res, service, 'Service created successfully');
  } catch (error) {
    next(error);
  }
});

/**
 * @swagger
 * /services/{id}:
 *   get:
 *     summary: Get service by ID
 *     tags: [Services]
 *     parameters:
 *       - name: id
 *         in: path
 *         required: true
 *         schema:
 *           type: string
 *       - $ref: '#/components/parameters/WorkspaceHeader'
 *     responses:
 *       200:
 *         description: Service details
 */
router.get('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const serviceId = req.params.id as string;

    const service = await serviceCatalogService.getById(serviceId);

    sendSuccess(res, service);
  } catch (error) {
    next(error);
  }
});

/**
 * @swagger
 * /services/{id}:
 *   patch:
 *     summary: Update service
 *     tags: [Services]
 *     parameters:
 *       - name: id
 *         in: path
 *         required: true
 *         schema:
 *           type: string
 *       - $ref: '#/components/parameters/WorkspaceHeader'
 *     responses:
 *       200:
 *         description: Service updated
 */
router.patch('/:id', validate(updateServiceSchema), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const serviceId = req.params.id as string;
    const context: ServiceContext = {
      userId: req.user!.userId,
      workspaceId: req.workspace!.id,
      organizationId: req.user!.organizationId,
    };

    const service = await serviceCatalogService.update(serviceId, req.body, context);

    sendSuccess(res, service);
  } catch (error) {
    next(error);
  }
});

/**
 * @swagger
 * /services/{id}:
 *   delete:
 *     summary: Delete service
 *     tags: [Services]
 *     parameters:
 *       - name: id
 *         in: path
 *         required: true
 *         schema:
 *           type: string
 *       - $ref: '#/components/parameters/WorkspaceHeader'
 *     responses:
 *       200:
 *         description: Service deleted
 */
router.delete('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const serviceId = req.params.id as string;
    const context: ServiceContext = {
      userId: req.user!.userId,
      workspaceId: req.workspace!.id,
      organizationId: req.user!.organizationId,
    };

    await serviceCatalogService.delete(serviceId, context);

    sendSuccess(res, null, 200, 'Service deleted successfully');
  } catch (error) {
    next(error);
  }
});

/**
 * @swagger
 * /services/{id}/health:
 *   get:
 *     summary: Get service health
 *     tags: [Services]
 *     parameters:
 *       - name: id
 *         in: path
 *         required: true
 *         schema:
 *           type: string
 *       - $ref: '#/components/parameters/WorkspaceHeader'
 *     responses:
 *       200:
 *         description: Service health information
 */
router.get('/:id/health', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const serviceId = req.params.id as string;

    const health = await serviceCatalogService.getHealth(serviceId);

    sendSuccess(res, health);
  } catch (error) {
    next(error);
  }
});

/**
 * @swagger
 * /services/{id}/metrics:
 *   get:
 *     summary: Get service metrics
 *     tags: [Services]
 *     parameters:
 *       - name: id
 *         in: path
 *         required: true
 *         schema:
 *           type: string
 *       - $ref: '#/components/parameters/WorkspaceHeader'
 *       - name: timeRange
 *         in: query
 *         schema:
 *           type: string
 *           default: 24h
 *     responses:
 *       200:
 *         description: Service metrics
 */
router.get('/:id/metrics', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const serviceId = req.params.id as string;
    const timeRange = (req.query.timeRange as string) || '24h';

    const metrics = await serviceCatalogService.getMetrics(serviceId, timeRange);

    sendSuccess(res, metrics);
  } catch (error) {
    next(error);
  }
});

/**
 * @swagger
 * /services/{id}/dependencies:
 *   get:
 *     summary: Get service dependencies
 *     tags: [Services]
 *     parameters:
 *       - name: id
 *         in: path
 *         required: true
 *         schema:
 *           type: string
 *       - $ref: '#/components/parameters/WorkspaceHeader'
 *     responses:
 *       200:
 *         description: Service dependencies
 */
router.get('/:id/dependencies', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const serviceId = req.params.id as string;

    const dependencies = await serviceCatalogService.getDependencies(serviceId);

    sendSuccess(res, dependencies);
  } catch (error) {
    next(error);
  }
});

export default router;
