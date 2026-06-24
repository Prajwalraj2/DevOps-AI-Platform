import { Router, Request, Response, NextFunction } from 'express';
import { authenticate, requireWorkspace } from '../middleware/auth';
import { validate, z } from '../middleware/validate';
import { sendSuccess, sendPaginated, getPagination } from '../utils/response';
import { aiService, ServiceContext } from '../services';

const router = Router();

router.use(authenticate);
router.use(requireWorkspace);

const chatSchema = {
  body: z.object({
    message: z.string().min(1, 'Message is required'),
    conversationId: z.string().uuid().optional(),
    context: z.object({
      serviceId: z.string().uuid().optional(),
      incidentId: z.string().uuid().optional(),
      alertId: z.string().uuid().optional(),
      deploymentId: z.string().uuid().optional(),
    }).optional(),
  }),
};

const analyzeSchema = {
  body: z.object({
    type: z.enum(['logs', 'metrics', 'incident', 'cost', 'security']),
    data: z.object({}).passthrough(),
    options: z.object({}).optional(),
  }),
};

const suggestSchema = {
  body: z.object({
    type: z.enum(['runbook', 'remediation', 'optimization', 'terraform', 'dockerfile']),
    context: z.object({}).passthrough(),
  }),
};

/**
 * @swagger
 * /ai/chat:
 *   post:
 *     summary: Chat with AI assistant
 *     tags: [AI]
 *     parameters:
 *       - $ref: '#/components/parameters/WorkspaceHeader'
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - message
 *             properties:
 *               message:
 *                 type: string
 *               conversationId:
 *                 type: string
 *               context:
 *                 type: object
 *                 properties:
 *                   serviceId:
 *                     type: string
 *                   incidentId:
 *                     type: string
 *                   alertId:
 *                     type: string
 *                   deploymentId:
 *                     type: string
 *     responses:
 *       200:
 *         description: AI response
 */
router.post('/chat', validate(chatSchema), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const workspaceId = req.workspace!.id;
    const { message, conversationId, context: chatContext } = req.body;
    const serviceContext: ServiceContext = {
      userId: req.user!.userId,
      workspaceId,
      organizationId: req.user!.organizationId,
    };

    const result = await aiService.chat(
      workspaceId,
      conversationId,
      { message, context: chatContext },
      serviceContext
    );

    sendSuccess(res, result);
  } catch (error) {
    next(error);
  }
});

/**
 * @swagger
 * /ai/conversations:
 *   get:
 *     summary: Get user's AI conversations
 *     tags: [AI]
 *     parameters:
 *       - $ref: '#/components/parameters/PageParam'
 *       - $ref: '#/components/parameters/LimitParam'
 *       - $ref: '#/components/parameters/WorkspaceHeader'
 *     responses:
 *       200:
 *         description: List of conversations
 */
router.get('/conversations', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = req.user!.userId;
    const pagination = getPagination(req);

    const result = await aiService.getConversations(userId, pagination);

    sendPaginated(res, result.data, result.pagination);
  } catch (error) {
    next(error);
  }
});

/**
 * @swagger
 * /ai/conversations/{id}:
 *   get:
 *     summary: Get conversation by ID
 *     tags: [AI]
 *     parameters:
 *       - name: id
 *         in: path
 *         required: true
 *         schema:
 *           type: string
 *       - $ref: '#/components/parameters/WorkspaceHeader'
 *     responses:
 *       200:
 *         description: Conversation details
 */
router.get('/conversations/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const conversationId = req.params.id as string;
    const context: ServiceContext = {
      userId: req.user!.userId,
      workspaceId: req.workspace!.id,
      organizationId: req.user!.organizationId,
    };

    const conversation = await aiService.getConversation(conversationId, context);

    sendSuccess(res, conversation);
  } catch (error) {
    next(error);
  }
});

/**
 * @swagger
 * /ai/conversations/{id}:
 *   delete:
 *     summary: Delete conversation
 *     tags: [AI]
 *     parameters:
 *       - name: id
 *         in: path
 *         required: true
 *         schema:
 *           type: string
 *       - $ref: '#/components/parameters/WorkspaceHeader'
 *     responses:
 *       200:
 *         description: Conversation deleted
 */
router.delete('/conversations/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const conversationId = req.params.id as string;
    const context: ServiceContext = {
      userId: req.user!.userId,
      workspaceId: req.workspace!.id,
      organizationId: req.user!.organizationId,
    };

    await aiService.deleteConversation(conversationId, context);

    sendSuccess(res, null, 200, 'Conversation deleted');
  } catch (error) {
    next(error);
  }
});

/**
 * @swagger
 * /ai/analyze:
 *   post:
 *     summary: Perform AI analysis
 *     tags: [AI]
 *     parameters:
 *       - $ref: '#/components/parameters/WorkspaceHeader'
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - type
 *               - data
 *             properties:
 *               type:
 *                 type: string
 *                 enum: [logs, metrics, incident, cost, security]
 *               data:
 *                 type: object
 *               options:
 *                 type: object
 *     responses:
 *       200:
 *         description: Analysis result
 */
router.post('/analyze', validate(analyzeSchema), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const workspaceId = req.workspace!.id;
    const context: ServiceContext = {
      userId: req.user!.userId,
      workspaceId,
      organizationId: req.user!.organizationId,
    };

    const result = await aiService.analyze(workspaceId, req.body, context);

    sendSuccess(res, result);
  } catch (error) {
    next(error);
  }
});

/**
 * @swagger
 * /ai/suggest:
 *   post:
 *     summary: Get AI suggestions
 *     tags: [AI]
 *     parameters:
 *       - $ref: '#/components/parameters/WorkspaceHeader'
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - type
 *               - context
 *             properties:
 *               type:
 *                 type: string
 *                 enum: [runbook, remediation, optimization, terraform, dockerfile]
 *               context:
 *                 type: object
 *     responses:
 *       200:
 *         description: Suggestions
 */
router.post('/suggest', validate(suggestSchema), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const workspaceId = req.workspace!.id;
    const context: ServiceContext = {
      userId: req.user!.userId,
      workspaceId,
      organizationId: req.user!.organizationId,
    };

    const result = await aiService.suggest(workspaceId, req.body, context);

    sendSuccess(res, result);
  } catch (error) {
    next(error);
  }
});

/**
 * @swagger
 * /ai/incidents/{incidentId}/runbook:
 *   post:
 *     summary: Generate runbook for incident
 *     tags: [AI]
 *     parameters:
 *       - name: incidentId
 *         in: path
 *         required: true
 *         schema:
 *           type: string
 *       - $ref: '#/components/parameters/WorkspaceHeader'
 *     responses:
 *       200:
 *         description: Generated runbook
 */
router.post('/incidents/:incidentId/runbook', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const workspaceId = req.workspace!.id;
    const incidentId = req.params.incidentId as string;
    const context: ServiceContext = {
      userId: req.user!.userId,
      workspaceId,
      organizationId: req.user!.organizationId,
    };

    const runbook = await aiService.generateRunbook(workspaceId, incidentId, context);

    sendSuccess(res, runbook);
  } catch (error) {
    next(error);
  }
});

/**
 * @swagger
 * /ai/incidents/{incidentId}/summary:
 *   get:
 *     summary: Get AI summary of incident
 *     tags: [AI]
 *     parameters:
 *       - name: incidentId
 *         in: path
 *         required: true
 *         schema:
 *           type: string
 *       - $ref: '#/components/parameters/WorkspaceHeader'
 *     responses:
 *       200:
 *         description: Incident summary
 */
router.get('/incidents/:incidentId/summary', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const incidentId = req.params.incidentId as string;
    const context: ServiceContext = {
      userId: req.user!.userId,
      workspaceId: req.workspace!.id,
      organizationId: req.user!.organizationId,
    };

    const summary = await aiService.summarizeIncident(incidentId, context);

    sendSuccess(res, summary);
  } catch (error) {
    next(error);
  }
});

export default router;
