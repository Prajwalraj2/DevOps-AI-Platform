# Frontend Architecture - Part 4: AI Chat, Authentication & Best Practices

## 11. AI Chat Interface

### Chat Panel Component

```tsx
// src/components/ai/chat-panel.tsx

'use client';

import { useState, useRef, useEffect } from 'react';
import { useChat } from 'ai/react';
import { X, Send, Loader2, Sparkles, Maximize2, Minimize2 } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { ScrollArea } from '@/components/ui/scroll-area';
import { useUIStore } from '@/stores/ui-store';
import { useChatStore } from '@/stores/chat-store';
import { ChatMessage } from './chat-message';
import { ChatSuggestions } from './chat-suggestions';
import { ContextIndicator } from './context-indicator';
import { cn } from '@/lib/utils';

export function ChatPanel() {
  const chatPanelOpen = useUIStore((state) => state.chatPanelOpen);
  const setChatPanelOpen = useUIStore((state) => state.setChatPanelOpen);
  const chatContext = useChatStore((state) => state.chatContext);
  
  const [isExpanded, setIsExpanded] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const {
    messages,
    input,
    handleInputChange,
    handleSubmit,
    isLoading,
    setInput,
  } = useChat({
    api: '/api/ai/chat',
    body: {
      context: chatContext,
    },
    onFinish: () => {
      // Scroll to bottom when message completes
      scrollRef.current?.scrollIntoView({ behavior: 'smooth' });
    },
  });

  // Auto-scroll to bottom on new messages
  useEffect(() => {
    scrollRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // Focus input when panel opens
  useEffect(() => {
    if (chatPanelOpen) {
      setTimeout(() => inputRef.current?.focus(), 100);
    }
  }, [chatPanelOpen]);

  const handleSuggestionClick = (suggestion: string) => {
    setInput(suggestion);
    inputRef.current?.focus();
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit(e as unknown as React.FormEvent);
    }
  };

  return (
    <AnimatePresence>
      {chatPanelOpen && (
        <motion.div
          initial={{ x: '100%' }}
          animate={{ x: 0 }}
          exit={{ x: '100%' }}
          transition={{ type: 'spring', damping: 25, stiffness: 200 }}
          className={cn(
            'fixed right-0 top-0 h-full bg-white dark:bg-gray-950 border-l shadow-xl z-50 flex flex-col',
            isExpanded ? 'w-[600px]' : 'w-[400px]'
          )}
        >
          {/* Header */}
          <div className="flex items-center justify-between p-4 border-b">
            <div className="flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-primary" />
              <h2 className="font-semibold">DevOps AI Assistant</h2>
            </div>
            <div className="flex items-center gap-1">
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setIsExpanded(!isExpanded)}
              >
                {isExpanded ? (
                  <Minimize2 className="h-4 w-4" />
                ) : (
                  <Maximize2 className="h-4 w-4" />
                )}
              </Button>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setChatPanelOpen(false)}
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
          </div>

          {/* Context Indicator */}
          {(chatContext.serviceId || chatContext.incidentId) && (
            <ContextIndicator context={chatContext} />
          )}

          {/* Messages */}
          <ScrollArea className="flex-1 p-4">
            <div className="space-y-4">
              {messages.length === 0 ? (
                <div className="text-center py-8">
                  <Sparkles className="h-12 w-12 mx-auto text-gray-300 mb-4" />
                  <h3 className="font-medium text-lg mb-2">
                    How can I help you today?
                  </h3>
                  <p className="text-gray-500 text-sm mb-6">
                    Ask me about incidents, deployments, costs, or any DevOps questions.
                  </p>
                  <ChatSuggestions onSelect={handleSuggestionClick} />
                </div>
              ) : (
                messages.map((message) => (
                  <ChatMessage key={message.id} message={message} />
                ))
              )}
              
              {isLoading && (
                <div className="flex items-center gap-2 text-gray-500">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span className="text-sm">AI is thinking...</span>
                </div>
              )}
              
              <div ref={scrollRef} />
            </div>
          </ScrollArea>

          {/* Input */}
          <div className="p-4 border-t">
            <form onSubmit={handleSubmit} className="flex flex-col gap-2">
              <div className="relative">
                <Textarea
                  ref={inputRef}
                  value={input}
                  onChange={handleInputChange}
                  onKeyDown={handleKeyDown}
                  placeholder="Ask a question or type a command..."
                  className="min-h-[80px] pr-12 resize-none"
                  disabled={isLoading}
                />
                <Button
                  type="submit"
                  size="icon"
                  className="absolute bottom-2 right-2"
                  disabled={isLoading || !input.trim()}
                >
                  {isLoading ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Send className="h-4 w-4" />
                  )}
                </Button>
              </div>
              
              {/* Quick Commands */}
              <div className="flex gap-2 text-xs">
                <button
                  type="button"
                  className="text-gray-500 hover:text-gray-700 dark:hover:text-gray-300"
                  onClick={() => setInput('/investigate ')}
                >
                  /investigate
                </button>
                <button
                  type="button"
                  className="text-gray-500 hover:text-gray-700 dark:hover:text-gray-300"
                  onClick={() => setInput('/deploy ')}
                >
                  /deploy
                </button>
                <button
                  type="button"
                  className="text-gray-500 hover:text-gray-700 dark:hover:text-gray-300"
                  onClick={() => setInput('/cost ')}
                >
                  /cost
                </button>
                <button
                  type="button"
                  className="text-gray-500 hover:text-gray-700 dark:hover:text-gray-300"
                  onClick={() => setInput('/rollback ')}
                >
                  /rollback
                </button>
              </div>
            </form>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
```

### Chat Message Component

```tsx
// src/components/ai/chat-message.tsx

import { Message } from 'ai';
import { User, Bot, Wrench, AlertCircle, CheckCircle } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

import { cn } from '@/lib/utils';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { CodeBlock } from '@/components/common/code-block';
import { ActionButtons } from './action-buttons';

interface ChatMessageProps {
  message: Message;
}

export function ChatMessage({ message }: ChatMessageProps) {
  const isUser = message.role === 'user';
  const isAssistant = message.role === 'assistant';

  // Parse tool calls from content
  const toolCalls = extractToolCalls(message.content);
  const cleanContent = removeToolCallMarkers(message.content);

  return (
    <div
      className={cn(
        'flex gap-3',
        isUser && 'flex-row-reverse'
      )}
    >
      {/* Avatar */}
      <Avatar className="h-8 w-8 flex-shrink-0">
        <AvatarFallback
          className={cn(
            isUser
              ? 'bg-primary text-primary-foreground'
              : 'bg-purple-100 text-purple-600 dark:bg-purple-900 dark:text-purple-300'
          )}
        >
          {isUser ? <User className="h-4 w-4" /> : <Bot className="h-4 w-4" />}
        </AvatarFallback>
      </Avatar>

      {/* Content */}
      <div
        className={cn(
          'flex-1 space-y-2',
          isUser && 'flex flex-col items-end'
        )}
      >
        {/* Tool Calls */}
        {toolCalls.length > 0 && (
          <div className="space-y-1">
            {toolCalls.map((tool, index) => (
              <div
                key={index}
                className="flex items-center gap-2 text-sm text-gray-500"
              >
                <Wrench className="h-4 w-4" />
                <span>Using {tool.name}...</span>
                {tool.status === 'complete' && (
                  <CheckCircle className="h-4 w-4 text-green-500" />
                )}
                {tool.status === 'error' && (
                  <AlertCircle className="h-4 w-4 text-red-500" />
                )}
              </div>
            ))}
          </div>
        )}

        {/* Message Content */}
        <Card
          className={cn(
            'px-4 py-3 max-w-[85%]',
            isUser
              ? 'bg-primary text-primary-foreground'
              : 'bg-gray-100 dark:bg-gray-800'
          )}
        >
          <div
            className={cn(
              'prose prose-sm max-w-none',
              isUser && 'prose-invert',
              !isUser && 'dark:prose-invert'
            )}
          >
            <ReactMarkdown
              remarkPlugins={[remarkGfm]}
              components={{
                code({ node, inline, className, children, ...props }) {
                  const match = /language-(\w+)/.exec(className || '');
                  return !inline && match ? (
                    <CodeBlock
                      language={match[1]}
                      value={String(children).replace(/\n$/, '')}
                    />
                  ) : (
                    <code className={className} {...props}>
                      {children}
                    </code>
                  );
                },
              }}
            >
              {cleanContent}
            </ReactMarkdown>
          </div>
        </Card>

        {/* Action Buttons (for AI responses) */}
        {isAssistant && <ActionButtons message={message} />}
      </div>
    </div>
  );
}

function extractToolCalls(content: string): { name: string; status: string }[] {
  const toolCallRegex = /🔧 Using (\w+)\.{3}(.*?)(?=🔧|$)/g;
  const tools: { name: string; status: string }[] = [];
  let match;
  
  while ((match = toolCallRegex.exec(content)) !== null) {
    tools.push({
      name: match[1],
      status: match[2].includes('✓') ? 'complete' : 'pending',
    });
  }
  
  return tools;
}

function removeToolCallMarkers(content: string): string {
  return content.replace(/🔧 Using \w+\.{3}/g, '').trim();
}
```

### AI Action Buttons

```tsx
// src/components/ai/action-buttons.tsx

import { useState } from 'react';
import { Message } from 'ai';
import { 
  RotateCcw, 
  GitBranch, 
  AlertTriangle, 
  Database,
  Scale,
  FileCode,
  ExternalLink,
  Loader2,
} from 'lucide-react';

import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { toast } from 'sonner';

interface ActionButtonsProps {
  message: Message;
}

interface DetectedAction {
  type: string;
  label: string;
  icon: React.ReactNode;
  data?: Record<string, unknown>;
  requiresConfirmation: boolean;
}

export function ActionButtons({ message }: ActionButtonsProps) {
  const [confirmDialog, setConfirmDialog] = useState<DetectedAction | null>(null);
  const [isExecuting, setIsExecuting] = useState(false);

  const actions = detectActions(message.content);

  if (actions.length === 0) {
    return null;
  }

  const handleAction = async (action: DetectedAction) => {
    if (action.requiresConfirmation) {
      setConfirmDialog(action);
      return;
    }

    await executeAction(action);
  };

  const executeAction = async (action: DetectedAction) => {
    setIsExecuting(true);
    try {
      switch (action.type) {
        case 'rollback':
          await fetch('/api/deployments/rollback', {
            method: 'POST',
            body: JSON.stringify(action.data),
          });
          toast.success('Rollback initiated');
          break;
        case 'scale':
          await fetch('/api/infrastructure/scale', {
            method: 'POST',
            body: JSON.stringify(action.data),
          });
          toast.success('Scaling initiated');
          break;
        case 'create_incident':
          window.location.href = '/incidents/new?prefill=' + encodeURIComponent(JSON.stringify(action.data));
          break;
        case 'create_index':
          toast.info('Index creation PR opened');
          break;
        default:
          console.log('Unknown action:', action.type);
      }
    } catch (error) {
      toast.error('Action failed');
    } finally {
      setIsExecuting(false);
      setConfirmDialog(null);
    }
  };

  return (
    <>
      <div className="flex flex-wrap gap-2 mt-2">
        {actions.map((action, index) => (
          <Button
            key={index}
            variant="outline"
            size="sm"
            onClick={() => handleAction(action)}
            disabled={isExecuting}
          >
            {action.icon}
            <span className="ml-2">{action.label}</span>
          </Button>
        ))}
      </div>

      {/* Confirmation Dialog */}
      <Dialog open={!!confirmDialog} onOpenChange={() => setConfirmDialog(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Confirm Action</DialogTitle>
            <DialogDescription>
              Are you sure you want to {confirmDialog?.label.toLowerCase()}?
              This action may affect production systems.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmDialog(null)}>
              Cancel
            </Button>
            <Button
              onClick={() => confirmDialog && executeAction(confirmDialog)}
              disabled={isExecuting}
            >
              {isExecuting && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              Confirm
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

function detectActions(content: string): DetectedAction[] {
  const actions: DetectedAction[] = [];

  // Detect rollback suggestions
  if (content.toLowerCase().includes('rollback')) {
    const versionMatch = content.match(/rollback to (v[\d.]+)/i);
    actions.push({
      type: 'rollback',
      label: versionMatch ? `Rollback to ${versionMatch[1]}` : 'Rollback',
      icon: <RotateCcw className="h-4 w-4" />,
      data: { version: versionMatch?.[1] },
      requiresConfirmation: true,
    });
  }

  // Detect scale suggestions
  if (content.toLowerCase().includes('scale up') || content.toLowerCase().includes('add replicas')) {
    actions.push({
      type: 'scale',
      label: 'Scale Up',
      icon: <Scale className="h-4 w-4" />,
      requiresConfirmation: true,
    });
  }

  // Detect index suggestions
  if (content.toLowerCase().includes('add index') || content.toLowerCase().includes('create index')) {
    actions.push({
      type: 'create_index',
      label: 'Create Index Migration',
      icon: <Database className="h-4 w-4" />,
      requiresConfirmation: false,
    });
  }

  // Detect incident creation
  if (content.toLowerCase().includes('create incident') || content.toLowerCase().includes('open incident')) {
    actions.push({
      type: 'create_incident',
      label: 'Create Incident',
      icon: <AlertTriangle className="h-4 w-4" />,
      requiresConfirmation: false,
    });
  }

  return actions;
}
```

---

## 12. Authentication Flow

### NextAuth Configuration

```tsx
// src/lib/auth/auth-options.ts

import { NextAuthOptions } from 'next-auth';
import CredentialsProvider from 'next-auth/providers/credentials';
import GoogleProvider from 'next-auth/providers/google';
import { JWT } from 'next-auth/jwt';

export const authOptions: NextAuthOptions = {
  providers: [
    // Email/Password
    CredentialsProvider({
      name: 'credentials',
      credentials: {
        email: { label: 'Email', type: 'email' },
        password: { label: 'Password', type: 'password' },
      },
      async authorize(credentials) {
        if (!credentials?.email || !credentials?.password) {
          throw new Error('Invalid credentials');
        }

        // Call backend API to validate credentials
        const response = await fetch(`${process.env.BACKEND_URL}/api/v1/auth/login`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            email: credentials.email,
            password: credentials.password,
          }),
        });

        if (!response.ok) {
          const error = await response.json();
          throw new Error(error.message || 'Invalid credentials');
        }

        const data = await response.json();
        return {
          id: data.data.user.id,
          email: data.data.user.email,
          name: data.data.user.name,
          image: data.data.user.avatar,
          accessToken: data.data.accessToken,
          refreshToken: data.data.refreshToken,
        };
      },
    }),

    // Google SSO
    GoogleProvider({
      clientId: process.env.GOOGLE_CLIENT_ID!,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
    }),
  ],

  session: {
    strategy: 'jwt',
    maxAge: 30 * 24 * 60 * 60, // 30 days
  },

  callbacks: {
    async jwt({ token, user, account }) {
      // Initial sign in
      if (user) {
        token.accessToken = user.accessToken;
        token.refreshToken = user.refreshToken;
        token.userId = user.id;
      }

      // SSO sign in
      if (account?.provider === 'google') {
        // Exchange Google token for our backend token
        const response = await fetch(`${process.env.BACKEND_URL}/api/v1/auth/sso/google`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ token: account.id_token }),
        });

        if (response.ok) {
          const data = await response.json();
          token.accessToken = data.data.accessToken;
          token.refreshToken = data.data.refreshToken;
          token.userId = data.data.user.id;
        }
      }

      // Token refresh logic
      if (shouldRefreshToken(token)) {
        try {
          const refreshedToken = await refreshAccessToken(token);
          return refreshedToken;
        } catch (error) {
          return { ...token, error: 'RefreshAccessTokenError' };
        }
      }

      return token;
    },

    async session({ session, token }) {
      session.accessToken = token.accessToken as string;
      session.user.id = token.userId as string;
      session.error = token.error as string | undefined;
      return session;
    },
  },

  pages: {
    signIn: '/login',
    error: '/login',
  },

  events: {
    async signOut({ token }) {
      // Invalidate token on backend
      await fetch(`${process.env.BACKEND_URL}/api/v1/auth/logout`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token.accessToken}`,
        },
      });
    },
  },
};

function shouldRefreshToken(token: JWT): boolean {
  // Check if token expires in the next 5 minutes
  if (!token.accessTokenExpires) return false;
  return Date.now() > (token.accessTokenExpires as number) - 5 * 60 * 1000;
}

async function refreshAccessToken(token: JWT): Promise<JWT> {
  const response = await fetch(`${process.env.BACKEND_URL}/api/v1/auth/refresh`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ refreshToken: token.refreshToken }),
  });

  if (!response.ok) {
    throw new Error('Failed to refresh token');
  }

  const data = await response.json();
  return {
    ...token,
    accessToken: data.data.accessToken,
    refreshToken: data.data.refreshToken ?? token.refreshToken,
    accessTokenExpires: Date.now() + data.data.expiresIn * 1000,
  };
}
```

### Auth Middleware

```tsx
// src/middleware.ts

import { withAuth } from 'next-auth/middleware';
import { NextResponse } from 'next/server';

export default withAuth(
  function middleware(req) {
    const { pathname } = req.nextUrl;
    const token = req.nextauth.token;

    // Check for token errors
    if (token?.error === 'RefreshAccessTokenError') {
      return NextResponse.redirect(new URL('/login?error=session_expired', req.url));
    }

    // Protected routes that require specific permissions
    const adminRoutes = ['/settings/organization', '/settings/billing', '/settings/team'];
    if (adminRoutes.some((route) => pathname.startsWith(route))) {
      // Check admin permission - this would be checked against token claims
      // For now, allow all authenticated users
    }

    return NextResponse.next();
  },
  {
    callbacks: {
      authorized: ({ token }) => !!token,
    },
  }
);

export const config = {
  matcher: [
    // Match all routes except auth pages and static files
    '/((?!api/auth|login|signup|forgot-password|reset-password|verify-email|_next/static|_next/image|favicon.ico).*)',
  ],
};
```

### Login Page

```tsx
// src/app/(auth)/login/page.tsx

'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { signIn } from 'next-auth/react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Loader2 } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Separator } from '@/components/ui/separator';

const loginSchema = z.object({
  email: z.string().email('Invalid email address'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
});

type LoginForm = z.infer<typeof loginSchema>;

export default function LoginPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const callbackUrl = searchParams.get('callbackUrl') || '/';
  const error = searchParams.get('error');
  
  const [isLoading, setIsLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginForm>({
    resolver: zodResolver(loginSchema),
  });

  const onSubmit = async (data: LoginForm) => {
    setIsLoading(true);
    setAuthError(null);

    try {
      const result = await signIn('credentials', {
        email: data.email,
        password: data.password,
        redirect: false,
      });

      if (result?.error) {
        setAuthError(result.error);
      } else {
        router.push(callbackUrl);
      }
    } catch (error) {
      setAuthError('An unexpected error occurred');
    } finally {
      setIsLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setIsLoading(true);
    await signIn('google', { callbackUrl });
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 dark:bg-gray-900 px-4">
      <Card className="w-full max-w-md">
        <CardHeader className="space-y-1 text-center">
          <div className="flex justify-center mb-4">
            <div className="h-12 w-12 rounded-xl bg-primary flex items-center justify-center">
              <span className="text-white font-bold text-xl">D</span>
            </div>
          </div>
          <CardTitle className="text-2xl">Welcome back</CardTitle>
          <CardDescription>
            Sign in to your DevOps AI Platform account
          </CardDescription>
        </CardHeader>
        <CardContent>
          {/* Error Messages */}
          {(error || authError) && (
            <Alert variant="destructive" className="mb-4">
              <AlertDescription>
                {error === 'session_expired'
                  ? 'Your session has expired. Please sign in again.'
                  : authError || 'An error occurred during sign in'}
              </AlertDescription>
            </Alert>
          )}

          {/* Google SSO */}
          <Button
            variant="outline"
            className="w-full"
            onClick={handleGoogleSignIn}
            disabled={isLoading}
          >
            <svg className="mr-2 h-4 w-4" viewBox="0 0 24 24">
              <path
                d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                fill="#4285F4"
              />
              <path
                d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                fill="#34A853"
              />
              <path
                d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                fill="#FBBC05"
              />
              <path
                d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                fill="#EA4335"
              />
            </svg>
            Continue with Google
          </Button>

          <div className="relative my-6">
            <Separator />
            <span className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 bg-white dark:bg-gray-950 px-2 text-xs text-gray-500">
              or
            </span>
          </div>

          {/* Email/Password Form */}
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                placeholder="john@company.com"
                {...register('email')}
                disabled={isLoading}
              />
              {errors.email && (
                <p className="text-sm text-red-500">{errors.email.message}</p>
              )}
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label htmlFor="password">Password</Label>
                <Link
                  href="/forgot-password"
                  className="text-sm text-primary hover:underline"
                >
                  Forgot password?
                </Link>
              </div>
              <Input
                id="password"
                type="password"
                {...register('password')}
                disabled={isLoading}
              />
              {errors.password && (
                <p className="text-sm text-red-500">{errors.password.message}</p>
              )}
            </div>

            <Button type="submit" className="w-full" disabled={isLoading}>
              {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Sign in
            </Button>
          </form>

          <p className="mt-6 text-center text-sm text-gray-500">
            Don't have an account?{' '}
            <Link href="/signup" className="text-primary hover:underline">
              Sign up
            </Link>
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
```

---

## 13. Testing Strategy

### Testing Pyramid

```
┌─────────────────────────────────────────────────────────────────────────────────────────┐
│                                TESTING STRATEGY                                          │
├─────────────────────────────────────────────────────────────────────────────────────────┤
│                                                                                         │
│                            /\                                                           │
│                           /  \                                                          │
│                          / E2E\                                                         │
│                         /──────\     ~10% - Critical user journeys                      │
│                        /        \    (Login, Create Incident, Deploy)                   │
│                       /Integration\                                                     │
│                      /────────────\  ~20% - Component integration                       │
│                     /              \ (API hooks, Store updates)                         │
│                    /     Unit       \                                                   │
│                   /──────────────────\  ~70% - Component logic, Utils                   │
│                  /                    \ (Pure functions, Hooks, Components)             │
│                 /______________________\                                                │
│                                                                                         │
└─────────────────────────────────────────────────────────────────────────────────────────┘
```

### Unit Test Example

```tsx
// tests/unit/components/metric-card.test.tsx

import { render, screen } from '@testing-library/react';
import { MetricCard } from '@/components/common/metric-card';

describe('MetricCard', () => {
  it('renders title and value', () => {
    render(<MetricCard title="Total Users" value={1234} />);
    
    expect(screen.getByText('Total Users')).toBeInTheDocument();
    expect(screen.getByText('1234')).toBeInTheDocument();
  });

  it('shows positive trend indicator when trend is up and positive', () => {
    render(
      <MetricCard
        title="Revenue"
        value="$10,000"
        change={15}
        trend="up"
        trendPositive={true}
      />
    );
    
    expect(screen.getByText('+15%')).toBeInTheDocument();
    expect(screen.getByText('+15%')).toHaveClass('text-green-600');
  });

  it('shows negative trend indicator when trend is up but negative context', () => {
    render(
      <MetricCard
        title="Error Rate"
        value="2.5%"
        change={50}
        trend="up"
        trendPositive={false}
      />
    );
    
    expect(screen.getByText('+50%')).toHaveClass('text-red-600');
  });
});
```

### Hook Test Example

```tsx
// tests/unit/hooks/use-debounce.test.ts

import { renderHook, act } from '@testing-library/react';
import { useDebounce } from '@/hooks/use-debounce';

describe('useDebounce', () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('returns initial value immediately', () => {
    const { result } = renderHook(() => useDebounce('initial', 500));
    expect(result.current).toBe('initial');
  });

  it('updates value after delay', () => {
    const { result, rerender } = renderHook(
      ({ value }) => useDebounce(value, 500),
      { initialProps: { value: 'initial' } }
    );

    rerender({ value: 'updated' });
    
    // Value shouldn't change immediately
    expect(result.current).toBe('initial');

    // Fast forward time
    act(() => {
      jest.advanceTimersByTime(500);
    });

    // Value should now be updated
    expect(result.current).toBe('updated');
  });

  it('cancels previous timeout on rapid changes', () => {
    const { result, rerender } = renderHook(
      ({ value }) => useDebounce(value, 500),
      { initialProps: { value: 'initial' } }
    );

    rerender({ value: 'second' });
    
    act(() => {
      jest.advanceTimersByTime(200);
    });

    rerender({ value: 'third' });
    
    act(() => {
      jest.advanceTimersByTime(500);
    });

    // Should skip 'second' and go directly to 'third'
    expect(result.current).toBe('third');
  });
});
```

### E2E Test Example (Playwright)

```tsx
// tests/e2e/incidents.spec.ts

import { test, expect } from '@playwright/test';

test.describe('Incident Management', () => {
  test.beforeEach(async ({ page }) => {
    // Login before each test
    await page.goto('/login');
    await page.fill('input[type="email"]', 'test@example.com');
    await page.fill('input[type="password"]', 'password123');
    await page.click('button[type="submit"]');
    await page.waitForURL('/');
  });

  test('should create a new incident', async ({ page }) => {
    await page.goto('/incidents');
    
    // Click create button
    await page.click('text=New Incident');
    
    // Fill in incident form
    await page.fill('input[name="title"]', 'Database connectivity issue');
    await page.selectOption('select[name="severity"]', 'P1');
    await page.selectOption('select[name="service"]', 'user-service');
    await page.fill('textarea[name="description"]', 'Users unable to connect to database');
    
    // Submit
    await page.click('button:has-text("Create Incident")');
    
    // Verify redirect to incident detail
    await expect(page).toHaveURL(/\/incidents\/INC-\d+/);
    await expect(page.locator('h1')).toContainText('Database connectivity issue');
  });

  test('should update incident status', async ({ page }) => {
    await page.goto('/incidents/INC-001');
    
    // Change status
    await page.click('button:has-text("Investigating")');
    await page.click('text=Mitigating');
    
    // Verify status updated
    await expect(page.locator('[data-testid="incident-status"]')).toContainText('Mitigating');
  });

  test('should add timeline update', async ({ page }) => {
    await page.goto('/incidents/INC-001');
    
    // Add update
    await page.fill('input[placeholder="Add update..."]', 'Identified root cause - database connection pool exhausted');
    await page.click('button:has-text("Post")');
    
    // Verify update appears in timeline
    await expect(page.locator('[data-testid="timeline"]')).toContainText('database connection pool exhausted');
  });
});
```

---

## 14. Best Practices & Patterns

### Code Organization

```
┌─────────────────────────────────────────────────────────────────────────────────────────┐
│                              CODE ORGANIZATION PRINCIPLES                                │
├─────────────────────────────────────────────────────────────────────────────────────────┤
│                                                                                         │
│   1. FEATURE-FIRST STRUCTURE                                                            │
│   ┌─────────────────────────────────────────────────────────────────────────────────┐  │
│   │ • Group by feature, not by type                                                 │  │
│   │ • Keep related code together                                                    │  │
│   │ • Shared code in common folders                                                 │  │
│   └─────────────────────────────────────────────────────────────────────────────────┘  │
│                                                                                         │
│   2. IMPORT CONVENTIONS                                                                 │
│   ┌─────────────────────────────────────────────────────────────────────────────────┐  │
│   │ 1. React/Next imports                                                           │  │
│   │ 2. Third-party imports                                                          │  │
│   │ 3. Internal components (@/components)                                           │  │
│   │ 4. Internal utilities (@/lib)                                                   │  │
│   │ 5. Types                                                                        │  │
│   │ 6. Styles                                                                       │  │
│   └─────────────────────────────────────────────────────────────────────────────────┘  │
│                                                                                         │
│   3. NAMING CONVENTIONS                                                                 │
│   ┌─────────────────────────────────────────────────────────────────────────────────┐  │
│   │ • Components: PascalCase (ServiceCard.tsx)                                      │  │
│   │ • Hooks: camelCase with use prefix (useServices.ts)                            │  │
│   │ • Utils: camelCase (formatDate.ts)                                             │  │
│   │ • Types: PascalCase (Service.ts)                                               │  │
│   │ • Constants: SCREAMING_SNAKE_CASE                                              │  │
│   └─────────────────────────────────────────────────────────────────────────────────┘  │
│                                                                                         │
└─────────────────────────────────────────────────────────────────────────────────────────┘
```

### Performance Optimization

```tsx
// Performance patterns used throughout the codebase

// 1. Code Splitting - Dynamic imports for heavy components
const AutomationBuilder = dynamic(
  () => import('@/components/automation/workflow-canvas'),
  { loading: () => <Skeleton className="h-[600px]" /> }
);

// 2. Memoization - Prevent unnecessary re-renders
const ServiceCard = memo(function ServiceCard({ service }: ServiceCardProps) {
  // Component implementation
});

// 3. Virtual Lists - For long lists
import { useVirtualizer } from '@tanstack/react-virtual';

function LogViewer({ logs }: { logs: LogEntry[] }) {
  const parentRef = useRef<HTMLDivElement>(null);
  
  const virtualizer = useVirtualizer({
    count: logs.length,
    getScrollElement: () => parentRef.current,
    estimateSize: () => 40,
    overscan: 5,
  });

  return (
    <div ref={parentRef} className="h-[600px] overflow-auto">
      <div style={{ height: `${virtualizer.getTotalSize()}px`, position: 'relative' }}>
        {virtualizer.getVirtualItems().map((virtualItem) => (
          <LogEntry
            key={virtualItem.key}
            log={logs[virtualItem.index]}
            style={{
              position: 'absolute',
              top: 0,
              transform: `translateY(${virtualItem.start}px)`,
            }}
          />
        ))}
      </div>
    </div>
  );
}

// 4. Prefetching - Preload data for likely navigation
function ServiceCard({ service }: ServiceCardProps) {
  const queryClient = useQueryClient();

  const handleMouseEnter = () => {
    queryClient.prefetchQuery({
      queryKey: ['services', 'detail', service.id],
      queryFn: () => serviceService.getService(service.id),
    });
  };

  return (
    <Link href={`/services/${service.id}`} onMouseEnter={handleMouseEnter}>
      {/* Card content */}
    </Link>
  );
}

// 5. Debounced Search - Prevent excessive API calls
function SearchInput() {
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 300);

  const { data } = useQuery({
    queryKey: ['search', debouncedSearch],
    queryFn: () => searchService.search(debouncedSearch),
    enabled: debouncedSearch.length > 2,
  });

  return <Input value={search} onChange={(e) => setSearch(e.target.value)} />;
}
```

### Error Handling Pattern

```tsx
// src/components/common/error-boundary.tsx

'use client';

import { Component, ErrorInfo, ReactNode } from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

interface Props {
  children: ReactNode;
  fallback?: ReactNode;
}

interface State {
  hasError: boolean;
  error?: Error;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
  };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Error caught by boundary:', error, errorInfo);
    
    // Report to error tracking service
    // errorService.report(error, errorInfo);
  }

  private handleRetry = () => {
    this.setState({ hasError: false, error: undefined });
  };

  public render() {
    if (this.state.hasError) {
      if (this.props.fallback) {
        return this.props.fallback;
      }

      return (
        <Card className="max-w-md mx-auto mt-8">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-red-600">
              <AlertTriangle className="h-5 w-5" />
              Something went wrong
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-gray-600">
              {this.state.error?.message || 'An unexpected error occurred'}
            </p>
            <Button onClick={this.handleRetry}>
              <RefreshCw className="h-4 w-4 mr-2" />
              Try again
            </Button>
          </CardContent>
        </Card>
      );
    }

    return this.props.children;
  }
}
```

---

## 15. Summary

### Frontend Architecture Overview

```
┌─────────────────────────────────────────────────────────────────────────────────────────┐
│                           FRONTEND ARCHITECTURE SUMMARY                                  │
├─────────────────────────────────────────────────────────────────────────────────────────┤
│                                                                                         │
│   TECHNOLOGY STACK                                                                      │
│   ┌─────────────────────────────────────────────────────────────────────────────────┐  │
│   │ Framework: Next.js 14 (App Router)                                              │  │
│   │ Language: TypeScript 5.x                                                        │  │
│   │ Styling: Tailwind CSS + shadcn/ui                                               │  │
│   │ State: Zustand (client) + TanStack Query (server)                              │  │
│   │ Forms: React Hook Form + Zod                                                    │  │
│   │ Real-time: Socket.io                                                            │  │
│   │ AI: Vercel AI SDK                                                               │  │
│   └─────────────────────────────────────────────────────────────────────────────────┘  │
│                                                                                         │
│   KEY FEATURES                                                                          │
│   ┌─────────────────────────────────────────────────────────────────────────────────┐  │
│   │ • 50+ pages covering all DevOps domains                                         │  │
│   │ • Real-time updates via WebSocket                                               │  │
│   │ • AI chat panel with context awareness                                          │  │
│   │ • Visual workflow builder for automations                                       │  │
│   │ • Interactive charts and metrics                                                │  │
│   │ • Dark/light theme support                                                      │  │
│   │ • Responsive design (desktop-first)                                             │  │
│   │ • Keyboard shortcuts and accessibility                                          │  │
│   └─────────────────────────────────────────────────────────────────────────────────┘  │
│                                                                                         │
│   COMPONENT COUNT (Estimated)                                                           │
│   ┌─────────────────────────────────────────────────────────────────────────────────┐  │
│   │ UI Components (shadcn): ~30                                                     │  │
│   │ Layout Components: ~10                                                          │  │
│   │ Common Components: ~25                                                          │  │
│   │ Feature Components: ~80                                                         │  │
│   │ Page Components: ~50                                                            │  │
│   │ Total: ~200 components                                                          │  │
│   └─────────────────────────────────────────────────────────────────────────────────┘  │
│                                                                                         │
│   API INTEGRATION                                                                       │
│   ┌─────────────────────────────────────────────────────────────────────────────────┐  │
│   │ • REST API via Next.js API routes (BFF pattern)                                │  │
│   │ • WebSocket for real-time updates                                               │  │
│   │ • Server-Sent Events for AI streaming                                           │  │
│   │ • Automatic token refresh                                                       │  │
│   │ • Request/response interceptors                                                 │  │
│   └─────────────────────────────────────────────────────────────────────────────────┘  │
│                                                                                         │
└─────────────────────────────────────────────────────────────────────────────────────────┘
```

### Next Steps

1. **Integration Layer** - Connector SDK, Kubernetes Agent
2. **Deployment Architecture** - Docker, Kubernetes, CI/CD
3. **Mobile Considerations** - Responsive improvements, PWA
4. **Performance Monitoring** - Web vitals, error tracking

---

*Document Version: 1.0*
*Last Updated: June 2026*
