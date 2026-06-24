import { Router, Request, Response, NextFunction } from 'express';
import { authenticate, requireRole } from '../middleware/auth';
import { validate, z } from '../middleware/validate';
import { sendSuccess, sendPaginated, getPagination } from '../utils/response';
import { organizationService, ServiceContext } from '../services';

const router = Router();

router.use(authenticate);

const updateOrgSchema = {
  body: z.object({
    name: z.string().min(1).optional(),
    logo: z.string().url().optional(),
    settings: z.object({}).optional(),
  }),
};

const inviteMemberSchema = {
  body: z.object({
    email: z.string().email(),
    role: z.enum(['ADMIN', 'MEMBER', 'VIEWER']),
  }),
};

/**
 * @swagger
 * /organizations/current:
 *   get:
 *     summary: Get current organization
 *     tags: [Organizations]
 *     responses:
 *       200:
 *         description: Organization details
 */
router.get('/current', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const organizationId = req.user!.organizationId;

    const organization = await organizationService.getById(organizationId);

    sendSuccess(res, organization);
  } catch (error) {
    next(error);
  }
});

/**
 * @swagger
 * /organizations/current:
 *   patch:
 *     summary: Update current organization
 *     tags: [Organizations]
 *     requestBody:
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               name:
 *                 type: string
 *               logo:
 *                 type: string
 *               settings:
 *                 type: object
 *     responses:
 *       200:
 *         description: Organization updated
 */
router.patch('/current', requireRole('ADMIN', 'OWNER'), validate(updateOrgSchema), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const organizationId = req.user!.organizationId;
    const context: ServiceContext = {
      userId: req.user!.userId,
      organizationId,
    };

    const organization = await organizationService.update(organizationId, req.body, context);

    sendSuccess(res, organization);
  } catch (error) {
    next(error);
  }
});

/**
 * @swagger
 * /organizations/current/members:
 *   get:
 *     summary: Get organization members
 *     tags: [Organizations]
 *     parameters:
 *       - $ref: '#/components/parameters/PageParam'
 *       - $ref: '#/components/parameters/LimitParam'
 *     responses:
 *       200:
 *         description: List of members
 */
router.get('/current/members', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const organizationId = req.user!.organizationId;
    const pagination = getPagination(req);

    const result = await organizationService.getMembers(organizationId, pagination);

    sendPaginated(res, result.data, result.pagination);
  } catch (error) {
    next(error);
  }
});

/**
 * @swagger
 * /organizations/current/invite:
 *   post:
 *     summary: Invite member to organization
 *     tags: [Organizations]
 *     requestBody:
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - email
 *               - role
 *             properties:
 *               email:
 *                 type: string
 *                 format: email
 *               role:
 *                 type: string
 *                 enum: [ADMIN, MEMBER, VIEWER]
 *     responses:
 *       201:
 *         description: Invitation sent
 */
router.post('/current/invite', requireRole('ADMIN', 'OWNER'), validate(inviteMemberSchema), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const organizationId = req.user!.organizationId;
    const context: ServiceContext = {
      userId: req.user!.userId,
      organizationId,
    };

    const invitation = await organizationService.inviteMember(organizationId, req.body, context);

    sendSuccess(res, invitation, 201, 'Invitation sent successfully');
  } catch (error) {
    next(error);
  }
});

/**
 * @swagger
 * /organizations/current/members/{userId}:
 *   delete:
 *     summary: Remove member from organization
 *     tags: [Organizations]
 *     parameters:
 *       - name: userId
 *         in: path
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Member removed
 */
router.delete('/current/members/:userId', requireRole('ADMIN', 'OWNER'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const organizationId = req.user!.organizationId;
    const userId = req.params.userId as string;
    const context: ServiceContext = {
      userId: req.user!.userId,
      organizationId,
    };

    await organizationService.removeMember(organizationId, userId, context);

    sendSuccess(res, null, 200, 'Member removed successfully');
  } catch (error) {
    next(error);
  }
});

/**
 * @swagger
 * /organizations/current/stats:
 *   get:
 *     summary: Get organization statistics
 *     tags: [Organizations]
 *     responses:
 *       200:
 *         description: Organization statistics
 */
router.get('/current/stats', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const organizationId = req.user!.organizationId;

    const stats = await organizationService.getStats(organizationId);

    sendSuccess(res, stats);
  } catch (error) {
    next(error);
  }
});

export default router;
