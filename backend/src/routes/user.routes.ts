import { Router, Request, Response, NextFunction } from 'express';
import { authenticate, requireRole } from '../middleware/auth';
import { validate, z } from '../middleware/validate';
import { sendSuccess, sendPaginated, getPagination } from '../utils/response';
import { userService, ServiceContext } from '../services';

const router = Router();

router.use(authenticate);

const updateUserSchema = {
  body: z.object({
    firstName: z.string().min(1).optional(),
    lastName: z.string().min(1).optional(),
    avatar: z.string().url().optional(),
    timezone: z.string().optional(),
  }),
};

const updateRoleSchema = {
  body: z.object({
    role: z.enum(['ADMIN', 'MEMBER', 'VIEWER']),
  }),
};

/**
 * @swagger
 * /users:
 *   get:
 *     summary: List users in organization
 *     tags: [Users]
 *     parameters:
 *       - $ref: '#/components/parameters/PageParam'
 *       - $ref: '#/components/parameters/LimitParam'
 *       - name: status
 *         in: query
 *         schema:
 *           type: string
 *           enum: [ACTIVE, INACTIVE, PENDING]
 *       - name: search
 *         in: query
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: List of users
 */
router.get('/', requireRole('ADMIN', 'OWNER'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const pagination = getPagination(req);
    const organizationId = req.user!.organizationId as string;

    const result = await userService.list(organizationId, pagination, {
      status: req.query.status as any,
      role: req.query.role as string,
      search: req.query.search as string,
    });

    sendPaginated(res, result.data, result.pagination);
  } catch (error) {
    next(error);
  }
});

/**
 * @swagger
 * /users/{id}:
 *   get:
 *     summary: Get user by ID
 *     tags: [Users]
 *     parameters:
 *       - name: id
 *         in: path
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     responses:
 *       200:
 *         description: User details
 *       404:
 *         description: User not found
 */
router.get('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = req.params.id as string;
    const context: ServiceContext = {
      userId: req.user!.userId,
      organizationId: req.user!.organizationId,
    };

    const user = await userService.getById(userId, context);

    sendSuccess(res, user);
  } catch (error) {
    next(error);
  }
});

/**
 * @swagger
 * /users/{id}:
 *   patch:
 *     summary: Update user
 *     tags: [Users]
 *     parameters:
 *       - name: id
 *         in: path
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     requestBody:
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               firstName:
 *                 type: string
 *               lastName:
 *                 type: string
 *               avatar:
 *                 type: string
 *               timezone:
 *                 type: string
 *     responses:
 *       200:
 *         description: User updated
 */
router.patch('/:id', validate(updateUserSchema), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = req.params.id as string;
    const context: ServiceContext = {
      userId: req.user!.userId,
      organizationId: req.user!.organizationId,
    };

    const user = await userService.update(userId, req.body, context);

    sendSuccess(res, user);
  } catch (error) {
    next(error);
  }
});

/**
 * @swagger
 * /users/{id}/role:
 *   patch:
 *     summary: Update user role
 *     tags: [Users]
 *     parameters:
 *       - name: id
 *         in: path
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     requestBody:
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - role
 *             properties:
 *               role:
 *                 type: string
 *                 enum: [ADMIN, MEMBER, VIEWER]
 *     responses:
 *       200:
 *         description: User role updated
 */
router.patch('/:id/role', requireRole('ADMIN', 'OWNER'), validate(updateRoleSchema), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = req.params.id as string;
    const { role } = req.body;
    const context: ServiceContext = {
      userId: req.user!.userId,
      organizationId: req.user!.organizationId,
    };

    const user = await userService.updateRole(userId, role, context);

    sendSuccess(res, user);
  } catch (error) {
    next(error);
  }
});

/**
 * @swagger
 * /users/{id}/deactivate:
 *   post:
 *     summary: Deactivate user
 *     tags: [Users]
 *     parameters:
 *       - name: id
 *         in: path
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     responses:
 *       200:
 *         description: User deactivated
 */
router.post('/:id/deactivate', requireRole('ADMIN', 'OWNER'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = req.params.id as string;
    const context: ServiceContext = {
      userId: req.user!.userId,
      organizationId: req.user!.organizationId,
    };

    await userService.deactivate(userId, context);

    sendSuccess(res, null, 200, 'User deactivated successfully');
  } catch (error) {
    next(error);
  }
});

/**
 * @swagger
 * /users/{id}/reactivate:
 *   post:
 *     summary: Reactivate user
 *     tags: [Users]
 *     parameters:
 *       - name: id
 *         in: path
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     responses:
 *       200:
 *         description: User reactivated
 */
router.post('/:id/reactivate', requireRole('ADMIN', 'OWNER'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = req.params.id as string;
    const context: ServiceContext = {
      userId: req.user!.userId,
      organizationId: req.user!.organizationId,
    };

    await userService.reactivate(userId, context);

    sendSuccess(res, null, 200, 'User reactivated successfully');
  } catch (error) {
    next(error);
  }
});

/**
 * @swagger
 * /users/{id}/workspaces:
 *   get:
 *     summary: Get user's workspaces
 *     tags: [Users]
 *     parameters:
 *       - name: id
 *         in: path
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     responses:
 *       200:
 *         description: User's workspaces
 */
router.get('/:id/workspaces', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = req.params.id as string;

    const workspaces = await userService.getWorkspaces(userId);

    sendSuccess(res, workspaces);
  } catch (error) {
    next(error);
  }
});

export default router;
