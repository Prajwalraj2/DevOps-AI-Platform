import { Router, Request, Response, NextFunction } from 'express';
import { authenticate, requireRole } from '../middleware/auth';
import { validate, z } from '../middleware/validate';
import { sendSuccess, sendPaginated, sendCreated, getPagination } from '../utils/response';
import { workspaceService, ServiceContext } from '../services';

const router = Router();

router.use(authenticate);

const createWorkspaceSchema = {
  body: z.object({
    name: z.string().min(1, 'Name is required'),
    description: z.string().optional(),
    settings: z.object({}).optional(),
  }),
};

const updateWorkspaceSchema = {
  body: z.object({
    name: z.string().min(1).optional(),
    description: z.string().optional(),
    settings: z.object({}).optional(),
  }),
};

const addMemberSchema = {
  body: z.object({
    userId: z.string().uuid(),
    roleId: z.string().uuid(),
  }),
};

/**
 * @swagger
 * /workspaces:
 *   get:
 *     summary: List workspaces
 *     tags: [Workspaces]
 *     parameters:
 *       - $ref: '#/components/parameters/PageParam'
 *       - $ref: '#/components/parameters/LimitParam'
 *     responses:
 *       200:
 *         description: List of workspaces
 */
router.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const organizationId = req.user!.organizationId;
    const userId = req.user!.userId;
    const pagination = getPagination(req);

    const result = await workspaceService.list(organizationId, userId, pagination);

    sendPaginated(res, result.data, result.pagination);
  } catch (error) {
    next(error);
  }
});

/**
 * @swagger
 * /workspaces:
 *   post:
 *     summary: Create workspace
 *     tags: [Workspaces]
 *     requestBody:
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
 *     responses:
 *       201:
 *         description: Workspace created
 */
router.post('/', requireRole('ADMIN', 'OWNER'), validate(createWorkspaceSchema), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const organizationId = req.user!.organizationId;
    const context: ServiceContext = {
      userId: req.user!.userId,
      organizationId,
    };

    const workspace = await workspaceService.create(organizationId, req.body, context);

    sendCreated(res, workspace, 'Workspace created successfully');
  } catch (error) {
    next(error);
  }
});

/**
 * @swagger
 * /workspaces/{id}:
 *   get:
 *     summary: Get workspace by ID
 *     tags: [Workspaces]
 *     parameters:
 *       - name: id
 *         in: path
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Workspace details
 */
router.get('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const workspaceId = req.params.id as string;
    const context: ServiceContext = {
      userId: req.user!.userId,
      organizationId: req.user!.organizationId,
    };

    const workspace = await workspaceService.getById(workspaceId, context);

    sendSuccess(res, workspace);
  } catch (error) {
    next(error);
  }
});

/**
 * @swagger
 * /workspaces/{id}:
 *   patch:
 *     summary: Update workspace
 *     tags: [Workspaces]
 *     parameters:
 *       - name: id
 *         in: path
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Workspace updated
 */
router.patch('/:id', validate(updateWorkspaceSchema), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const workspaceId = req.params.id as string;
    const context: ServiceContext = {
      userId: req.user!.userId,
      organizationId: req.user!.organizationId,
    };

    const workspace = await workspaceService.update(workspaceId, req.body, context);

    sendSuccess(res, workspace);
  } catch (error) {
    next(error);
  }
});

/**
 * @swagger
 * /workspaces/{id}:
 *   delete:
 *     summary: Delete workspace
 *     tags: [Workspaces]
 *     parameters:
 *       - name: id
 *         in: path
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Workspace deleted
 */
router.delete('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const workspaceId = req.params.id as string;
    const context: ServiceContext = {
      userId: req.user!.userId,
      organizationId: req.user!.organizationId,
    };

    await workspaceService.delete(workspaceId, context);

    sendSuccess(res, null, 200, 'Workspace deleted successfully');
  } catch (error) {
    next(error);
  }
});

/**
 * @swagger
 * /workspaces/{id}/members:
 *   get:
 *     summary: Get workspace members
 *     tags: [Workspaces]
 *     parameters:
 *       - name: id
 *         in: path
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: List of members
 */
router.get('/:id/members', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const workspaceId = req.params.id as string;
    const context: ServiceContext = {
      userId: req.user!.userId,
      organizationId: req.user!.organizationId,
    };

    const members = await workspaceService.getMembers(workspaceId, context);

    sendSuccess(res, members);
  } catch (error) {
    next(error);
  }
});

/**
 * @swagger
 * /workspaces/{id}/members:
 *   post:
 *     summary: Add member to workspace
 *     tags: [Workspaces]
 *     parameters:
 *       - name: id
 *         in: path
 *         required: true
 *         schema:
 *           type: string
 *     requestBody:
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - userId
 *               - roleId
 *             properties:
 *               userId:
 *                 type: string
 *               roleId:
 *                 type: string
 *     responses:
 *       201:
 *         description: Member added
 */
router.post('/:id/members', validate(addMemberSchema), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const workspaceId = req.params.id as string;
    const context: ServiceContext = {
      userId: req.user!.userId,
      organizationId: req.user!.organizationId,
    };

    const member = await workspaceService.addMember(workspaceId, req.body, context);

    sendCreated(res, member, 'Member added successfully');
  } catch (error) {
    next(error);
  }
});

/**
 * @swagger
 * /workspaces/{id}/members/{userId}:
 *   delete:
 *     summary: Remove member from workspace
 *     tags: [Workspaces]
 *     parameters:
 *       - name: id
 *         in: path
 *         required: true
 *         schema:
 *           type: string
 *       - name: userId
 *         in: path
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Member removed
 */
router.delete('/:id/members/:userId', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const workspaceId = req.params.id as string;
    const userId = req.params.userId as string;
    const context: ServiceContext = {
      userId: req.user!.userId,
      organizationId: req.user!.organizationId,
    };

    await workspaceService.removeMember(workspaceId, userId, context);

    sendSuccess(res, null, 200, 'Member removed successfully');
  } catch (error) {
    next(error);
  }
});

/**
 * @swagger
 * /workspaces/{id}/roles:
 *   get:
 *     summary: Get workspace roles
 *     tags: [Workspaces]
 *     parameters:
 *       - name: id
 *         in: path
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: List of roles
 */
router.get('/:id/roles', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const workspaceId = req.params.id as string;

    const roles = await workspaceService.getRoles(workspaceId);

    sendSuccess(res, roles);
  } catch (error) {
    next(error);
  }
});

export default router;
