'use client';

import { useState, useRef, useEffect } from 'react';
import { Send, Bot, User, Sparkles, Loader2, Trash2, Copy, Check } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';

interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
  isLoading?: boolean;
}

const suggestedPrompts = [
  'What services are currently degraded?',
  'Show me recent incidents and their status',
  'Deploy auth-service to staging',
  'Analyze the last 24 hours of alerts',
  'What deployments happened today?',
  'Help me troubleshoot high CPU usage',
];

export default function AIAssistantPage() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const scrollAreaRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Auto-scroll to bottom when new messages arrive
  useEffect(() => {
    if (scrollAreaRef.current) {
      scrollAreaRef.current.scrollTop = scrollAreaRef.current.scrollHeight;
    }
  }, [messages]);

  const handleSubmit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!input.trim() || isLoading) return;

    const userMessage: Message = {
      id: `user-${Date.now()}`,
      role: 'user',
      content: input.trim(),
      timestamp: new Date(),
    };

    setMessages((prev) => [...prev, userMessage]);
    setInput('');
    setIsLoading(true);

    // Add loading message
    const loadingMessage: Message = {
      id: `assistant-${Date.now()}`,
      role: 'assistant',
      content: '',
      timestamp: new Date(),
      isLoading: true,
    };
    setMessages((prev) => [...prev, loadingMessage]);

    // Simulate AI response (replace with actual API call)
    setTimeout(() => {
      const response = generateMockResponse(userMessage.content);
      setMessages((prev) =>
        prev.map((msg) =>
          msg.id === loadingMessage.id
            ? { ...msg, content: response, isLoading: false }
            : msg
        )
      );
      setIsLoading(false);
    }, 1500);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  const handleSuggestionClick = (prompt: string) => {
    setInput(prompt);
    textareaRef.current?.focus();
  };

  const handleCopy = async (content: string, id: string) => {
    await navigator.clipboard.writeText(content);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const clearChat = () => {
    setMessages([]);
  };

  return (
    <div className="flex flex-col h-[calc(100vh-8rem)]">
      {/* Header */}
      <div className="flex items-center justify-between mb-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2">
            <Sparkles className="h-8 w-8 text-primary" />
            AI Assistant
          </h1>
          <p className="text-muted-foreground">
            Your intelligent DevOps copilot for infrastructure management
          </p>
        </div>
        {messages.length > 0 && (
          <Button variant="outline" size="sm" onClick={clearChat}>
            <Trash2 className="h-4 w-4 mr-2" />
            Clear Chat
          </Button>
        )}
      </div>

      {/* Chat Area */}
      <Card className="flex-1 flex flex-col overflow-hidden">
        <ScrollArea className="flex-1 p-4" ref={scrollAreaRef}>
          {messages.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full text-center">
              <div className="rounded-full bg-primary/10 p-4 mb-4">
                <Bot className="h-12 w-12 text-primary" />
              </div>
              <h2 className="text-xl font-semibold mb-2">How can I help you today?</h2>
              <p className="text-muted-foreground mb-6 max-w-md">
                I can help you monitor services, manage incidents, deploy applications,
                analyze alerts, and troubleshoot issues.
              </p>
              <div className="flex flex-wrap gap-2 justify-center max-w-2xl">
                {suggestedPrompts.map((prompt) => (
                  <Button
                    key={prompt}
                    variant="outline"
                    size="sm"
                    className="text-xs"
                    onClick={() => handleSuggestionClick(prompt)}
                  >
                    {prompt}
                  </Button>
                ))}
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {messages.map((message) => (
                <div
                  key={message.id}
                  className={cn(
                    'flex gap-3',
                    message.role === 'user' ? 'justify-end' : 'justify-start'
                  )}
                >
                  {message.role === 'assistant' && (
                    <div className="flex-shrink-0 w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center">
                      <Bot className="h-5 w-5 text-primary" />
                    </div>
                  )}
                  <div
                    className={cn(
                      'max-w-[80%] rounded-lg px-4 py-3',
                      message.role === 'user'
                        ? 'bg-primary text-primary-foreground'
                        : 'bg-muted'
                    )}
                  >
                    {message.isLoading ? (
                      <div className="flex items-center gap-2">
                        <Loader2 className="h-4 w-4 animate-spin" />
                        <span className="text-sm">Thinking...</span>
                      </div>
                    ) : (
                      <>
                        <div className="text-sm whitespace-pre-wrap">{message.content}</div>
                        {message.role === 'assistant' && (
                          <div className="flex justify-end mt-2">
                            <Button
                              variant="ghost"
                              size="sm"
                              className="h-6 px-2"
                              onClick={() => handleCopy(message.content, message.id)}
                            >
                              {copiedId === message.id ? (
                                <Check className="h-3 w-3" />
                              ) : (
                                <Copy className="h-3 w-3" />
                              )}
                            </Button>
                          </div>
                        )}
                      </>
                    )}
                  </div>
                  {message.role === 'user' && (
                    <div className="flex-shrink-0 w-8 h-8 rounded-full bg-primary flex items-center justify-center">
                      <User className="h-5 w-5 text-primary-foreground" />
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </ScrollArea>

        {/* Input Area */}
        <div className="border-t p-4">
          <form onSubmit={handleSubmit} className="flex gap-2">
            <Textarea
              ref={textareaRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Ask me anything about your infrastructure..."
              className="min-h-[44px] max-h-32 resize-none"
              rows={1}
              disabled={isLoading}
            />
            <Button type="submit" size="icon" disabled={!input.trim() || isLoading}>
              {isLoading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Send className="h-4 w-4" />
              )}
            </Button>
          </form>
          <p className="text-xs text-muted-foreground mt-2 text-center">
            AI responses are generated based on your infrastructure data
          </p>
        </div>
      </Card>

      {/* Quick Actions */}
      <div className="mt-4 grid gap-4 md:grid-cols-3">
        <Card className="cursor-pointer hover:bg-muted/50 transition-colors" onClick={() => handleSuggestionClick('Show me all active incidents')}>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">Incident Summary</CardTitle>
          </CardHeader>
          <CardContent>
            <CardDescription>Get a quick overview of active incidents</CardDescription>
          </CardContent>
        </Card>
        <Card className="cursor-pointer hover:bg-muted/50 transition-colors" onClick={() => handleSuggestionClick('What services need attention?')}>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">Service Health</CardTitle>
          </CardHeader>
          <CardContent>
            <CardDescription>Check which services need attention</CardDescription>
          </CardContent>
        </Card>
        <Card className="cursor-pointer hover:bg-muted/50 transition-colors" onClick={() => handleSuggestionClick('Show deployment status for production')}>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">Deployment Status</CardTitle>
          </CardHeader>
          <CardContent>
            <CardDescription>View recent deployment activities</CardDescription>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

// Mock response generator (replace with actual AI API integration)
function generateMockResponse(query: string): string {
  const lowerQuery = query.toLowerCase();

  if (lowerQuery.includes('incident') || lowerQuery.includes('degraded')) {
    return `Based on my analysis of your infrastructure:

**Active Incidents:**
- 🔴 **API Gateway** - Degraded performance (P2, Investigating)
- 🟡 **Database Primary** - High connection count (P3, Monitoring)

**Recent Resolutions:**
- ✅ Payment Service timeout issues - Resolved 2 hours ago
- ✅ CDN cache invalidation failure - Resolved yesterday

**Recommendation:** The API Gateway issue appears to be related to increased traffic. Consider scaling up the gateway instances or implementing rate limiting.

Would you like me to:
1. Create an incident report?
2. Show detailed metrics for API Gateway?
3. Suggest mitigation steps?`;
  }

  if (lowerQuery.includes('deploy')) {
    return `I can help you with deployments. Here's the current status:

**Recent Deployments:**
| Service | Version | Environment | Status |
|---------|---------|-------------|--------|
| auth-service | v2.3.1 | Production | ✅ Completed |
| user-service | v1.5.0 | Staging | ✅ Completed |
| payment-service | v3.0.0 | UAT | 🔄 In Progress |

**Pending Approvals:**
- notification-service v2.1.0 → Production (awaiting review)

To deploy a service, I'll need:
1. Service name
2. Target environment
3. Version (optional, defaults to latest)

Example: "Deploy auth-service v2.4.0 to staging"`;
  }

  if (lowerQuery.includes('alert') || lowerQuery.includes('cpu') || lowerQuery.includes('memory')) {
    return `Here's an analysis of your recent alerts:

**Active Alerts (Last 24h):**
- 🔴 **Critical (2):** High CPU on prod-server-01, Memory exhaustion on cache-01
- 🟡 **Warning (5):** Disk usage, Connection pool, SSL expiry
- 🔵 **Info (12):** Deployment notifications, Scaling events

**CPU Analysis (prod-server-01):**
- Current: 92% (threshold: 80%)
- Trend: Increasing over last 2 hours
- Top processes: api-gateway (45%), postgres (25%), node (15%)

**Suggested Actions:**
1. Scale horizontally by adding more instances
2. Review recent code changes that might cause CPU spike
3. Check for any stuck processes or memory leaks

Should I help you investigate further or create an incident?`;
  }

  if (lowerQuery.includes('service') || lowerQuery.includes('health')) {
    return `**Service Health Overview:**

🟢 **Healthy (18 services)**
- auth-service, user-service, notification-service, etc.

🟡 **Degraded (2 services)**
- API Gateway - Response time 2.5s (SLA: 500ms)
- Search Service - Intermittent timeouts

🔴 **Critical (1 service)**
- Payment Gateway - 5% error rate

📊 **Overall System Health:** 87%

**Key Metrics:**
- Uptime (30d): 99.92%
- Avg Response Time: 245ms
- Error Rate: 0.15%

Would you like detailed metrics for any specific service?`;
  }

  return `I understand you're asking about: "${query}"

I can help you with:
- **Service Management** - Monitor health, view dependencies, track metrics
- **Incident Response** - Create, investigate, and resolve incidents
- **Deployments** - Deploy services, rollback, view history
- **Alert Analysis** - Analyze patterns, suggest actions, silence alerts
- **Troubleshooting** - Root cause analysis, log analysis, recommendations

Please provide more details about what you'd like to accomplish, or try one of the suggested prompts above.`;
}
