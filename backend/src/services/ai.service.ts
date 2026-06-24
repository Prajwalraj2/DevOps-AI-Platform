import { Prisma } from '@prisma/client';
import { BaseService, PaginationParams, ServiceContext } from './base.service';
import { AppError } from '../utils/errors';
import { cacheGet, cacheSet } from '../config/redis';

export interface ChatMessage {
  role: 'user' | 'assistant' | 'system';
  content: string;
  timestamp?: Date;
}

export interface ChatInput {
  message: string;
  context?: {
    serviceId?: string;
    incidentId?: string;
    alertId?: string;
    deploymentId?: string;
  };
}

export interface AnalysisInput {
  type: 'logs' | 'metrics' | 'incident' | 'cost' | 'security';
  data: Record<string, unknown>;
  options?: Record<string, unknown>;
}

export interface SuggestionInput {
  type: 'runbook' | 'remediation' | 'optimization' | 'terraform' | 'dockerfile';
  context: Record<string, unknown>;
}

export class AIService extends BaseService {
  private static instance: AIService;

  private constructor() {
    super('AIService');
  }

  static getInstance(): AIService {
    if (!AIService.instance) {
      AIService.instance = new AIService();
    }
    return AIService.instance;
  }

  async chat(
    workspaceId: string,
    conversationId: string | undefined,
    input: ChatInput,
    context: ServiceContext
  ) {
    try {
      let conversation;

      if (conversationId) {
        conversation = await this.prisma.aiConversation.findUnique({
          where: { id: conversationId },
          include: {
            messages: {
              orderBy: { createdAt: 'asc' },
            },
          },
        });

        if (!conversation) {
          throw AppError.notFound('Conversation');
        }
      }

      if (!conversation) {
        conversation = await this.prisma.aiConversation.create({
          data: {
            workspaceId,
            userId: context.userId!,
            title: input.message.substring(0, 100),
            context: input.context as Prisma.InputJsonValue,
          },
          include: {
            messages: true,
          },
        });
      }

      await this.prisma.aiMessage.create({
        data: {
          conversationId: conversation.id,
          role: 'user',
          content: input.message,
        },
      });

      const messages = conversation.messages.map((m) => ({
        role: m.role as 'user' | 'assistant' | 'system',
        content: m.content,
      }));
      messages.push({ role: 'user', content: input.message });

      const aiResponse = await this.generateAIResponse(
        messages,
        input.context,
        workspaceId
      );

      await this.prisma.aiMessage.create({
        data: {
          conversationId: conversation.id,
          role: 'assistant',
          content: aiResponse.content,
        },
      });

      this.logger.info(
        { conversationId: conversation.id, userId: context.userId },
        'AI chat message processed'
      );

      return {
        conversationId: conversation.id,
        response: aiResponse.content,
        suggestedActions: aiResponse.suggestedActions,
      };
    } catch (error) {
      this.handleError(error, 'chat');
    }
  }

  async getConversations(userId: string, pagination: PaginationParams) {
    try {
      const [conversations, total] = await Promise.all([
        this.prisma.aiConversation.findMany({
          where: { userId },
          skip: pagination.skip,
          take: pagination.limit,
          select: {
            id: true,
            title: true,
            createdAt: true,
            updatedAt: true,
          },
          orderBy: { updatedAt: 'desc' },
        }),
        this.prisma.aiConversation.count({ where: { userId } }),
      ]);

      return this.paginate(conversations, total, pagination);
    } catch (error) {
      this.handleError(error, 'getConversations');
    }
  }

  async getConversation(conversationId: string, context: ServiceContext) {
    try {
      const conversation = await this.prisma.aiConversation.findUnique({
        where: { id: conversationId },
        include: {
          messages: {
            orderBy: { createdAt: 'asc' },
          },
        },
      });

      if (!conversation) {
        throw AppError.notFound('Conversation');
      }

      if (conversation.userId !== context.userId) {
        throw AppError.forbidden('Access denied');
      }

      return conversation;
    } catch (error) {
      this.handleError(error, 'getConversation');
    }
  }

  async deleteConversation(conversationId: string, context: ServiceContext) {
    try {
      const conversation = await this.prisma.aiConversation.findUnique({
        where: { id: conversationId },
        select: { userId: true },
      });

      if (!conversation) {
        throw AppError.notFound('Conversation');
      }

      if (conversation.userId !== context.userId) {
        throw AppError.forbidden('Access denied');
      }

      await this.prisma.aiConversation.delete({
        where: { id: conversationId },
      });

      this.logger.info({ conversationId, deletedBy: context.userId }, 'Conversation deleted');
    } catch (error) {
      this.handleError(error, 'deleteConversation');
    }
  }

  async analyze(
    workspaceId: string,
    input: AnalysisInput,
    context: ServiceContext
  ) {
    try {
      this.logger.info(
        { workspaceId, analysisType: input.type, userId: context.userId },
        'AI analysis requested'
      );

      const cacheKey = `analysis:${workspaceId}:${input.type}:${JSON.stringify(input.data).substring(0, 100)}`;
      const cached = await cacheGet<unknown>(cacheKey);

      if (cached) {
        this.logger.info({ cacheKey }, 'Returning cached analysis');
        return cached;
      }

      const analysis = await this.performAnalysis(input.type, input.data, input.options);

      await cacheSet(cacheKey, analysis, 300);

      return analysis;
    } catch (error) {
      this.handleError(error, 'analyze');
    }
  }

  async suggest(
    workspaceId: string,
    input: SuggestionInput,
    context: ServiceContext
  ) {
    try {
      this.logger.info(
        { workspaceId, suggestionType: input.type, userId: context.userId },
        'AI suggestion requested'
      );

      const suggestion = await this.generateSuggestion(input.type, input.context);

      return suggestion;
    } catch (error) {
      this.handleError(error, 'suggest');
    }
  }

  async generateRunbook(
    workspaceId: string,
    incidentId: string,
    context: ServiceContext
  ) {
    try {
      const incident = await this.prisma.incident.findUnique({
        where: { id: incidentId },
        include: {
          service: true,
        },
      });

      if (!incident) {
        throw AppError.notFound('Incident');
      }

      this.logger.info(
        { workspaceId, incidentId, userId: context.userId },
        'Runbook generation requested'
      );

      const runbook = {
        title: `Runbook for ${incident.title}`,
        severity: incident.severity,
        service: incident.service?.name || 'Unknown',
        steps: [
          { order: 1, action: 'Verify the issue', description: 'Check monitoring dashboards' },
          { order: 2, action: 'Identify root cause', description: 'Review logs and metrics' },
          { order: 3, action: 'Apply fix', description: 'Based on root cause analysis' },
          { order: 4, action: 'Verify resolution', description: 'Confirm service is healthy' },
          { order: 5, action: 'Document findings', description: 'Update incident with resolution details' },
        ],
        estimatedTime: '30 minutes',
        generatedAt: new Date(),
      };

      return runbook;
    } catch (error) {
      this.handleError(error, 'generateRunbook');
    }
  }

  async summarizeIncident(incidentId: string, context: ServiceContext) {
    try {
      const incident = await this.prisma.incident.findUnique({
        where: { id: incidentId },
        include: {
          service: true,
          assignee: true,
        },
      });

      if (!incident) {
        throw AppError.notFound('Incident');
      }

      this.logger.info(
        { incidentId, userId: context.userId },
        'Incident summary requested'
      );

      const summary = {
        incidentId: incident.id,
        title: incident.title,
        summary: `${incident.severity} severity incident affecting ${incident.service?.name || 'service'}. Current status: ${incident.status}.`,
        keyEvents: [],
        recommendations: [],
        generatedAt: new Date(),
      };

      return summary;
    } catch (error) {
      this.handleError(error, 'summarizeIncident');
    }
  }

  private async generateAIResponse(
    messages: ChatMessage[],
    _context: Record<string, unknown> | undefined,
    _workspaceId: string
  ): Promise<{ content: string; suggestedActions?: string[] }> {
    const lastMessage = messages[messages.length - 1];
    return {
      content: `I understand you're asking about: "${lastMessage?.content}". Let me help you with that. (AI integration pending)`,
      suggestedActions: [
        'View related services',
        'Check recent deployments',
        'Review incident history',
      ],
    };
  }

  private async performAnalysis(
    type: string,
    _data: Record<string, unknown>,
    _options?: Record<string, unknown>
  ) {
    return {
      type,
      status: 'completed',
      findings: [],
      recommendations: [],
      confidence: 0.85,
      analyzedAt: new Date(),
    };
  }

  private async generateSuggestion(
    type: string,
    _context: Record<string, unknown>
  ) {
    return {
      type,
      suggestions: [],
      confidence: 0.80,
      generatedAt: new Date(),
    };
  }
}

export const aiService = AIService.getInstance();
