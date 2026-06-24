import { Router, Request, Response, NextFunction } from 'express';
import { authenticate, requireWorkspace } from '../middleware/auth';
import { validate, z } from '../middleware/validate';
import { sendSuccess, sendPaginated, sendCreated, getPagination } from '../utils/response';
import { automationService, ServiceContext } from '../services';
import { AutomationStatus } from '@prisma/client';

const router = Router();

router.use(authenticate);
router.use(requireWorkspace);

const triggerSchema = z.object({
  type: z.enum(['webhook', 'schedule', 'event', 'manual']),
  config: z.object({
    schedule: z.string().optional(),
    eventType: z.string().optional(),
    webhookPath: z.string().optional(),
  }),
});

const actionSchema = z.object({
  id: z.string(),
  type: z.string(),
  name: z.string(),
  config: z.object({}).passthrough(),
  order: z.number(),
});

const conditionSchema = z.object({
  field: z.string(),
  operator: z.enum(['equals', 'contains', 'gt', 'lt', 'exists']),
  value: z.unknown(),
});

const createAutomationSchema = {
  body: z.object({
    name: z.string().min(1, 'Name is required'),
    description: z.string().optional(),
    type: z.enum(['WORKFLOW', 'SCHEDULED_TASK', 'EVENT_DRIVEN', 'POLICY']),
    trigger: triggerSchema,
    actions: z.array(actionSchema).min(1, 'At least one action is required'),
    conditions: z.array(conditionSchema).optional(),
    config: z.object({}).optional(),
  }),
};

const updateAutomationSchema = {
  body: z.object({
    name: z.string().min(1).optional(),
    description: z.string().optional(),
    trigger: triggerSchema.optional(),
    actions: z.array(actionSchema).optional(),
    conditions: z.array(conditionSchema).optional(),
    config: z.object({}).optional(),
  }),
};

const executeAutomationSchema = {
  body: z.object({
    input: z.object({}).passthrough().optional(),
  }),
};

/**
 * @swagger
 * /automations:
 *   get:
 *     summary: List automations
 *     tags: [Automations]
 *     parameters:
 *       - $ref: '#/components/parameters/PageParam'
 *       - $ref: '#/components/parameters/LimitParam'
 *       - $ref: '#/components/parameters/WorkspaceHeader'
 *       - name: status
 *         in: query
 *         schema:
 *           type: string
 *           enum: [ACTIVE, PAUSED, ERROR]
 *       - name: type
 *         in: query
 *         schema:
 *           type: string
 *           enum: [WORKFLOW, SCHEDULED_TASK, EVENT_DRIVEN, POLICY]
 *       - name: search
 *         in: query
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: List of automations
 */
router.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const workspaceId = req.workspace!.id;
    const pagination = getPagination(req);

    const result = await automationService.list(workspaceId, pagination, {
      status: req.query.status as AutomationStatus,
      search: req.query.search as string,
    });

    sendPaginated(res, result.data, result.pagination);
  } catch (error) {
    next(error);
  }
});

/**
 * @swagger
 * /automations:
 *   post:
 *     summary: Create automation
 *     tags: [Automations]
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
 *               - trigger
 *               - actions
 *             properties:
 *               name:
 *                 type: string
 *               description:
 *                 type: string
 *               type:
 *                 type: string
 *                 enum: [WORKFLOW, SCHEDULED_TASK, EVENT_DRIVEN, POLICY]
 *               trigger:
 *                 type: object
 *               actions:
 *                 type: array
 *               conditions:
 *                 type: array
 *     responses:
 *       201:
 *         description: Automation created
 */
router.post('/', validate(createAutomationSchema), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const workspaceId = req.workspace!.id;
    const context: ServiceContext = {
      userId: req.user!.userId,
      workspaceId,
      organizationId: req.user!.organizationId,
    };

    const automation = await automationService.create(workspaceId, req.body, context);

    sendCreated(res, automation, 'Automation created successfully');
  } catch (error) {
    next(error);
  }
});

/**
 * @swagger
 * /automations/stats:
 *   get:
 *     summary: Get automation statistics
 *     tags: [Automations]
 *     parameters:
 *       - $ref: '#/components/parameters/WorkspaceHeader'
 *     responses:
 *       200:
 *         description: Automation statistics
 */
router.get('/stats', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const workspaceId = req.workspace!.id;

    const stats = await automationService.getStats(workspaceId);

    sendSuccess(res, stats);
  } catch (error) {
    next(error);
  }
});

/**
 * @swagger
 * /automations/{id}:
 *   get:
 *     summary: Get automation by ID
 *     tags: [Automations]
 *     parameters:
 *       - name: id
 *         in: path
 *         required: true
 *         schema:
 *           type: string
 *       - $ref: '#/components/parameters/WorkspaceHeader'
 *     responses:
 *       200:
 *         description: Automation details
 */
router.get('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const automationId = req.params.id as string;

    const automation = await automationService.getById(automationId);

    sendSuccess(res, automation);
  } catch (error) {
    next(error);
  }
});

/**
 * @swagger
 * /automations/{id}:
 *   patch:
 *     summary: Update automation
 *     tags: [Automations]
 *     parameters:
 *       - name: id
 *         in: path
 *         required: true
 *         schema:
 *           type: string
 *       - $ref: '#/components/parameters/WorkspaceHeader'
 *     responses:
 *       200:
 *         description: Automation updated
 */
router.patch('/:id', validate(updateAutomationSchema), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const automationId = req.params.id as string;
    const context: ServiceContext = {
      userId: req.user!.userId,
      workspaceId: req.workspace!.id,
      organizationId: req.user!.organizationId,
    };

    const automation = await automationService.update(automationId, req.body, context);

    sendSuccess(res, automation);
  } catch (error) {
    next(error);
  }
});

/**
 * @swagger
 * /automations/{id}:
 *   delete:
 *     summary: Delete automation
 *     tags: [Automations]
 *     parameters:
 *       - name: id
 *         in: path
 *         required: true
 *         schema:
 *           type: string
 *       - $ref: '#/components/parameters/WorkspaceHeader'
 *     responses:
 *       200:
 *         description: Automation deleted
 */
router.delete('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const automationId = req.params.id as string;
    const context: ServiceContext = {
      userId: req.user!.userId,
      workspaceId: req.workspace!.id,
      organizationId: req.user!.organizationId,
    };

    await automationService.delete(automationId, context);

    sendSuccess(res, null, 200, 'Automation deleted successfully');
  } catch (error) {
    next(error);
  }
});

/**
 * @swagger
 * /automations/{id}/enable:
 *   post:
 *     summary: Enable automation
 *     tags: [Automations]
 *     parameters:
 *       - name: id
 *         in: path
 *         required: true
 *         schema:
 *           type: string
 *       - $ref: '#/components/parameters/WorkspaceHeader'
 *     responses:
 *       200:
 *         description: Automation enabled
 */
router.post('/:id/enable', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const automationId = req.params.id as string;
    const context: ServiceContext = {
      userId: req.user!.userId,
      workspaceId: req.workspace!.id,
      organizationId: req.user!.organizationId,
    };

    const automation = await automationService.enable(automationId, context);

    sendSuccess(res, automation, 200, 'Automation enabled');
  } catch (error) {
    next(error);
  }
});

/**
 * @swagger
 * /automations/{id}/disable:
 *   post:
 *     summary: Disable automation
 *     tags: [Automations]
 *     parameters:
 *       - name: id
 *         in: path
 *         required: true
 *         schema:
 *           type: string
 *       - $ref: '#/components/parameters/WorkspaceHeader'
 *     responses:
 *       200:
 *         description: Automation disabled
 */
router.post('/:id/disable', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const automationId = req.params.id as string;
    const context: ServiceContext = {
      userId: req.user!.userId,
      workspaceId: req.workspace!.id,
      organizationId: req.user!.organizationId,
    };

    const automation = await automationService.disable(automationId, context);

    sendSuccess(res, automation, 200, 'Automation disabled');
  } catch (error) {
    next(error);
  }
});

/**
 * @swagger
 * /automations/{id}/execute:
 *   post:
 *     summary: Execute automation manually
 *     tags: [Automations]
 *     parameters:
 *       - name: id
 *         in: path
 *         required: true
 *         schema:
 *           type: string
 *       - $ref: '#/components/parameters/WorkspaceHeader'
 *     requestBody:
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               input:
 *                 type: object
 *     responses:
 *       200:
 *         description: Execution result
 */
router.post('/:id/execute', validate(executeAutomationSchema), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const automationId = req.params.id as string;
    const { input } = req.body;
    const context: ServiceContext = {
      userId: req.user!.userId,
      workspaceId: req.workspace!.id,
      organizationId: req.user!.organizationId,
    };

    const result = await automationService.execute(automationId, input, context);

    sendSuccess(res, result, 200, 'Automation executed');
  } catch (error) {
    next(error);
  }
});

/**
 * @swagger
 * /automations/{id}/executions:
 *   get:
 *     summary: Get automation execution history
 *     tags: [Automations]
 *     parameters:
 *       - name: id
 *         in: path
 *         required: true
 *         schema:
 *           type: string
 *       - $ref: '#/components/parameters/PageParam'
 *       - $ref: '#/components/parameters/LimitParam'
 *       - $ref: '#/components/parameters/WorkspaceHeader'
 *     responses:
 *       200:
 *         description: Execution history
 */
router.get('/:id/executions', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const automationId = req.params.id as string;
    const pagination = getPagination(req);

    const result = await automationService.getExecutions(automationId, pagination);

    sendPaginated(res, result.data, result.pagination);
  } catch (error) {
    next(error);
  }
});

export default router;
