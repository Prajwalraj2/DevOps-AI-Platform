import { Router, Request, Response, NextFunction } from 'express';
import { authenticate, requireWorkspace } from '../middleware/auth';
import { validate, z } from '../middleware/validate';
import { sendSuccess, sendPaginated, sendCreated, getPagination } from '../utils/response';
import { deploymentService, ServiceContext } from '../services';
import { DeploymentStatus, Environment } from '@prisma/client';

const router = Router();

router.use(authenticate);
router.use(requireWorkspace);

const createDeploymentSchema = {
  body: z.object({
    serviceId: z.string().uuid(),
    environment: z.enum(['DEVELOPMENT', 'STAGING', 'PRODUCTION']),
    version: z.string().min(1, 'Version is required'),
    commitSha: z.string().optional(),
    commitMessage: z.string().optional(),
    branch: z.string().optional(),
    config: z.object({}).optional(),
  }),
};

const rollbackSchema = {
  body: z.object({
    targetDeploymentId: z.string().uuid(),
  }),
};

/**
 * @swagger
 * /deployments:
 *   get:
 *     summary: List deployments
 *     tags: [Deployments]
 *     parameters:
 *       - $ref: '#/components/parameters/PageParam'
 *       - $ref: '#/components/parameters/LimitParam'
 *       - $ref: '#/components/parameters/WorkspaceHeader'
 *       - name: status
 *         in: query
 *         schema:
 *           type: string
 *           enum: [PENDING, IN_PROGRESS, COMPLETED, FAILED, CANCELLED, ROLLING_BACK]
 *       - name: environment
 *         in: query
 *         schema:
 *           type: string
 *           enum: [DEVELOPMENT, STAGING, PRODUCTION]
 *       - name: serviceId
 *         in: query
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: List of deployments
 */
router.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const workspaceId = req.workspace!.id;
    const pagination = getPagination(req);

    const result = await deploymentService.list(workspaceId, pagination, {
      status: req.query.status as DeploymentStatus,
      environment: req.query.environment as Environment,
      serviceId: req.query.serviceId as string,
    });

    sendPaginated(res, result.data, result.pagination);
  } catch (error) {
    next(error);
  }
});

/**
 * @swagger
 * /deployments:
 *   post:
 *     summary: Create deployment
 *     tags: [Deployments]
 *     parameters:
 *       - $ref: '#/components/parameters/WorkspaceHeader'
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - serviceId
 *               - environment
 *               - version
 *             properties:
 *               serviceId:
 *                 type: string
 *               environment:
 *                 type: string
 *                 enum: [DEVELOPMENT, STAGING, PRODUCTION]
 *               version:
 *                 type: string
 *               commitSha:
 *                 type: string
 *               commitMessage:
 *                 type: string
 *               branch:
 *                 type: string
 *     responses:
 *       201:
 *         description: Deployment created
 */
router.post('/', validate(createDeploymentSchema), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const workspaceId = req.workspace!.id;
    const context: ServiceContext = {
      userId: req.user!.userId,
      workspaceId,
      organizationId: req.user!.organizationId,
    };

    const deployment = await deploymentService.create(workspaceId, req.body, context);

    sendCreated(res, deployment, 'Deployment created successfully');
  } catch (error) {
    next(error);
  }
});

/**
 * @swagger
 * /deployments/stats:
 *   get:
 *     summary: Get deployment statistics
 *     tags: [Deployments]
 *     parameters:
 *       - $ref: '#/components/parameters/WorkspaceHeader'
 *       - name: hours
 *         in: query
 *         schema:
 *           type: integer
 *           default: 24
 *     responses:
 *       200:
 *         description: Deployment statistics
 */
router.get('/stats', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const workspaceId = req.workspace!.id;
    const hours = parseInt(req.query.hours as string, 10) || 24;

    const stats = await deploymentService.getStats(workspaceId, hours);

    sendSuccess(res, stats);
  } catch (error) {
    next(error);
  }
});

/**
 * @swagger
 * /deployments/{id}:
 *   get:
 *     summary: Get deployment by ID
 *     tags: [Deployments]
 *     parameters:
 *       - name: id
 *         in: path
 *         required: true
 *         schema:
 *           type: string
 *       - $ref: '#/components/parameters/WorkspaceHeader'
 *     responses:
 *       200:
 *         description: Deployment details
 */
router.get('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const deploymentId = req.params.id as string;

    const deployment = await deploymentService.getById(deploymentId);

    sendSuccess(res, deployment);
  } catch (error) {
    next(error);
  }
});

/**
 * @swagger
 * /deployments/{id}/cancel:
 *   post:
 *     summary: Cancel deployment
 *     tags: [Deployments]
 *     parameters:
 *       - name: id
 *         in: path
 *         required: true
 *         schema:
 *           type: string
 *       - $ref: '#/components/parameters/WorkspaceHeader'
 *     responses:
 *       200:
 *         description: Deployment cancelled
 */
router.post('/:id/cancel', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const deploymentId = req.params.id as string;
    const context: ServiceContext = {
      userId: req.user!.userId,
      workspaceId: req.workspace!.id,
      organizationId: req.user!.organizationId,
    };

    const deployment = await deploymentService.cancel(deploymentId, context);

    sendSuccess(res, deployment, 200, 'Deployment cancelled');
  } catch (error) {
    next(error);
  }
});

/**
 * @swagger
 * /deployments/{id}/rollback:
 *   post:
 *     summary: Rollback deployment to a previous version
 *     tags: [Deployments]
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
 *               - targetDeploymentId
 *             properties:
 *               targetDeploymentId:
 *                 type: string
 *                 description: ID of the deployment to rollback to
 *     responses:
 *       200:
 *         description: Rollback initiated
 */
router.post('/:id/rollback', validate(rollbackSchema), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const deploymentId = req.params.id as string;
    const { targetDeploymentId } = req.body;
    const context: ServiceContext = {
      userId: req.user!.userId,
      workspaceId: req.workspace!.id,
      organizationId: req.user!.organizationId,
    };

    const rollbackDeployment = await deploymentService.rollback(deploymentId, targetDeploymentId, context);

    sendSuccess(res, rollbackDeployment, 200, 'Rollback initiated');
  } catch (error) {
    next(error);
  }
});

/**
 * @swagger
 * /deployments/service/{serviceId}/history:
 *   get:
 *     summary: Get deployment history for a service
 *     tags: [Deployments]
 *     parameters:
 *       - name: serviceId
 *         in: path
 *         required: true
 *         schema:
 *           type: string
 *       - $ref: '#/components/parameters/WorkspaceHeader'
 *       - name: limit
 *         in: query
 *         schema:
 *           type: integer
 *           default: 10
 *     responses:
 *       200:
 *         description: Deployment history
 */
router.get('/service/:serviceId/history', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const serviceId = req.params.serviceId as string;
    const limit = parseInt(req.query.limit as string, 10) || 10;

    const history = await deploymentService.getHistory(serviceId, limit);

    sendSuccess(res, history);
  } catch (error) {
    next(error);
  }
});

export default router;
