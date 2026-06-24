import { Router, Request, Response, NextFunction } from 'express';
import { authenticate, requireWorkspace } from '../middleware/auth';
import { validate, z } from '../middleware/validate';
import { sendSuccess, sendPaginated, sendCreated, getPagination } from '../utils/response';
import { integrationService, ServiceContext } from '../services';
import { IntegrationStatus } from '@prisma/client';

const router = Router();

router.use(authenticate);
router.use(requireWorkspace);

const createIntegrationSchema = {
  body: z.object({
    name: z.string().min(1, 'Name is required'),
    type: z.string().min(1, 'Type is required'),
    config: z.object({}).passthrough().optional(),
    credentials: z.record(z.string(), z.unknown()).optional(),
  }),
};

const updateIntegrationSchema = {
  body: z.object({
    name: z.string().min(1).optional(),
    config: z.object({}).passthrough().optional(),
    credentials: z.record(z.string(), z.unknown()).optional(),
  }),
};

/**
 * @swagger
 * /integrations:
 *   get:
 *     summary: List integrations
 *     tags: [Integrations]
 *     parameters:
 *       - $ref: '#/components/parameters/PageParam'
 *       - $ref: '#/components/parameters/LimitParam'
 *       - $ref: '#/components/parameters/WorkspaceHeader'
 *       - name: type
 *         in: query
 *         schema:
 *           type: string
 *           enum: [MONITORING, CI_CD, CLOUD, NOTIFICATION, SCM, SECURITY, ITSM, OTHER]
 *       - name: status
 *         in: query
 *         schema:
 *           type: string
 *           enum: [ACTIVE, PENDING, ERROR, DISABLED]
 *     responses:
 *       200:
 *         description: List of integrations
 */
router.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const workspaceId = req.workspace!.id;
    const pagination = getPagination(req);

    const result = await integrationService.list(workspaceId, pagination, {
      type: req.query.type as string,
      status: req.query.status as IntegrationStatus,
    });

    sendPaginated(res, result.data, result.pagination);
  } catch (error) {
    next(error);
  }
});

/**
 * @swagger
 * /integrations:
 *   post:
 *     summary: Create integration
 *     tags: [Integrations]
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
 *               - type
 *               - provider
 *               - credentials
 *             properties:
 *               name:
 *                 type: string
 *               type:
 *                 type: string
 *                 enum: [MONITORING, CI_CD, CLOUD, NOTIFICATION, SCM, SECURITY, ITSM, OTHER]
 *               provider:
 *                 type: string
 *               config:
 *                 type: object
 *               credentials:
 *                 type: object
 *     responses:
 *       201:
 *         description: Integration created
 */
router.post('/', validate(createIntegrationSchema), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const workspaceId = req.workspace!.id;
    const context: ServiceContext = {
      userId: req.user!.userId,
      workspaceId,
      organizationId: req.user!.organizationId,
    };

    const integration = await integrationService.create(workspaceId, req.body, context);

    sendCreated(res, integration, 'Integration created successfully');
  } catch (error) {
    next(error);
  }
});

/**
 * @swagger
 * /integrations/stats:
 *   get:
 *     summary: Get integration statistics
 *     tags: [Integrations]
 *     parameters:
 *       - $ref: '#/components/parameters/WorkspaceHeader'
 *     responses:
 *       200:
 *         description: Integration statistics
 */
router.get('/stats', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const workspaceId = req.workspace!.id;

    const stats = await integrationService.getStats(workspaceId);

    sendSuccess(res, stats);
  } catch (error) {
    next(error);
  }
});

/**
 * @swagger
 * /integrations/{id}:
 *   get:
 *     summary: Get integration by ID
 *     tags: [Integrations]
 *     parameters:
 *       - name: id
 *         in: path
 *         required: true
 *         schema:
 *           type: string
 *       - $ref: '#/components/parameters/WorkspaceHeader'
 *     responses:
 *       200:
 *         description: Integration details
 */
router.get('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const integrationId = req.params.id as string;

    const integration = await integrationService.getById(integrationId);

    sendSuccess(res, integration);
  } catch (error) {
    next(error);
  }
});

/**
 * @swagger
 * /integrations/{id}:
 *   patch:
 *     summary: Update integration
 *     tags: [Integrations]
 *     parameters:
 *       - name: id
 *         in: path
 *         required: true
 *         schema:
 *           type: string
 *       - $ref: '#/components/parameters/WorkspaceHeader'
 *     responses:
 *       200:
 *         description: Integration updated
 */
router.patch('/:id', validate(updateIntegrationSchema), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const integrationId = req.params.id as string;
    const context: ServiceContext = {
      userId: req.user!.userId,
      workspaceId: req.workspace!.id,
      organizationId: req.user!.organizationId,
    };

    const integration = await integrationService.update(integrationId, req.body, context);

    sendSuccess(res, integration);
  } catch (error) {
    next(error);
  }
});

/**
 * @swagger
 * /integrations/{id}:
 *   delete:
 *     summary: Delete integration
 *     tags: [Integrations]
 *     parameters:
 *       - name: id
 *         in: path
 *         required: true
 *         schema:
 *           type: string
 *       - $ref: '#/components/parameters/WorkspaceHeader'
 *     responses:
 *       200:
 *         description: Integration deleted
 */
router.delete('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const integrationId = req.params.id as string;
    const context: ServiceContext = {
      userId: req.user!.userId,
      workspaceId: req.workspace!.id,
      organizationId: req.user!.organizationId,
    };

    await integrationService.delete(integrationId, context);

    sendSuccess(res, null, 200, 'Integration deleted successfully');
  } catch (error) {
    next(error);
  }
});

/**
 * @swagger
 * /integrations/{id}/test:
 *   post:
 *     summary: Test integration connection
 *     tags: [Integrations]
 *     parameters:
 *       - name: id
 *         in: path
 *         required: true
 *         schema:
 *           type: string
 *       - $ref: '#/components/parameters/WorkspaceHeader'
 *     responses:
 *       200:
 *         description: Connection test result
 */
router.post('/:id/test', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const integrationId = req.params.id as string;
    const context: ServiceContext = {
      userId: req.user!.userId,
      workspaceId: req.workspace!.id,
      organizationId: req.user!.organizationId,
    };

    const result = await integrationService.testConnection(integrationId, context);

    sendSuccess(res, result);
  } catch (error) {
    next(error);
  }
});

/**
 * @swagger
 * /integrations/{id}/sync:
 *   post:
 *     summary: Sync integration data
 *     tags: [Integrations]
 *     parameters:
 *       - name: id
 *         in: path
 *         required: true
 *         schema:
 *           type: string
 *       - $ref: '#/components/parameters/WorkspaceHeader'
 *     responses:
 *       200:
 *         description: Sync initiated
 */
router.post('/:id/sync', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const integrationId = req.params.id as string;
    const context: ServiceContext = {
      userId: req.user!.userId,
      workspaceId: req.workspace!.id,
      organizationId: req.user!.organizationId,
    };

    const result = await integrationService.sync(integrationId, context);

    sendSuccess(res, result, 200, 'Sync completed');
  } catch (error) {
    next(error);
  }
});

/**
 * @swagger
 * /integrations/{id}/webhook-url:
 *   get:
 *     summary: Get webhook URL for integration
 *     tags: [Integrations]
 *     parameters:
 *       - name: id
 *         in: path
 *         required: true
 *         schema:
 *           type: string
 *       - $ref: '#/components/parameters/WorkspaceHeader'
 *     responses:
 *       200:
 *         description: Webhook URL
 */
router.get('/:id/webhook-url', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const integrationId = req.params.id as string;

    const webhookUrl = await integrationService.getWebhookUrl(integrationId);

    sendSuccess(res, { webhookUrl });
  } catch (error) {
    next(error);
  }
});

export default router;
