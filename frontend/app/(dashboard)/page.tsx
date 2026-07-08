'use client';

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Server,
  AlertTriangle,
  Rocket,
  Bell,
  Activity,
  ArrowUpRight,
  ArrowDownRight,
  CheckCircle2,
  Clock,
  XCircle,
} from 'lucide-react';
import { useAuthStore } from '@/stores/auth-store';
import Link from 'next/link';

interface StatCardProps {
  title: string;
  value: string | number;
  change?: string;
  trend?: 'up' | 'down' | 'neutral';
  icon: React.ComponentType<{ className?: string }>;
  description?: string;
}

function StatCard({ title, value, change, trend, icon: Icon, description }: StatCardProps) {
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between pb-2">
        <CardTitle className="text-sm font-medium text-muted-foreground">
          {title}
        </CardTitle>
        <Icon className="h-4 w-4 text-muted-foreground" />
      </CardHeader>
      <CardContent>
        <div className="text-2xl font-bold">{value}</div>
        {(change || description) && (
          <p className="text-xs text-muted-foreground flex items-center gap-1 mt-1">
            {change && (
              <>
                {trend === 'up' && <ArrowUpRight className="h-3 w-3 text-green-500" />}
                {trend === 'down' && <ArrowDownRight className="h-3 w-3 text-red-500" />}
                <span className={trend === 'up' ? 'text-green-500' : trend === 'down' ? 'text-red-500' : ''}>
                  {change}
                </span>
              </>
            )}
            {description && <span>{description}</span>}
          </p>
        )}
      </CardContent>
    </Card>
  );
}

interface RecentItem {
  id: string;
  title: string;
  status: string;
  time: string;
  type: 'incident' | 'deployment' | 'alert';
}

const recentActivity: RecentItem[] = [
  { id: '1', title: 'API Gateway degraded performance', status: 'investigating', time: '5 min ago', type: 'incident' },
  { id: '2', title: 'auth-service v2.3.1', status: 'completed', time: '15 min ago', type: 'deployment' },
  { id: '3', title: 'High CPU usage on prod-server-01', status: 'firing', time: '20 min ago', type: 'alert' },
  { id: '4', title: 'payment-service v1.2.0', status: 'in_progress', time: '30 min ago', type: 'deployment' },
  { id: '5', title: 'Database connection pool exhausted', status: 'resolved', time: '1 hour ago', type: 'incident' },
];

function getStatusIcon(status: string) {
  switch (status) {
    case 'completed':
    case 'resolved':
      return <CheckCircle2 className="h-4 w-4 text-green-500" />;
    case 'in_progress':
    case 'investigating':
      return <Clock className="h-4 w-4 text-yellow-500" />;
    case 'firing':
    case 'failed':
      return <XCircle className="h-4 w-4 text-red-500" />;
    default:
      return <Activity className="h-4 w-4 text-muted-foreground" />;
  }
}

function getStatusBadge(status: string) {
  const variants: Record<string, 'default' | 'secondary' | 'destructive' | 'outline'> = {
    completed: 'default',
    resolved: 'default',
    in_progress: 'secondary',
    investigating: 'secondary',
    firing: 'destructive',
    failed: 'destructive',
  };
  
  return (
    <Badge variant={variants[status] || 'outline'} className="capitalize">
      {status.replace('_', ' ')}
    </Badge>
  );
}

export default function DashboardPage() {
  const { user, organization } = useAuthStore();

  return (
    <div className="space-y-6">
      {/* Welcome header */}
      <div>
        <h1 className="text-3xl font-bold tracking-tight">
          Welcome back, {user?.firstName || 'User'}
        </h1>
        <p className="text-muted-foreground">
          Here's what's happening with {organization?.name || 'your organization'} today.
        </p>
      </div>

      {/* Stats Grid */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="Total Services"
          value={24}
          change="+2 from last week"
          trend="up"
          icon={Server}
        />
        <StatCard
          title="Active Incidents"
          value={3}
          change="-2 from yesterday"
          trend="down"
          icon={AlertTriangle}
        />
        <StatCard
          title="Deployments Today"
          value={12}
          change="+5 from yesterday"
          trend="up"
          icon={Rocket}
        />
        <StatCard
          title="Active Alerts"
          value={7}
          description="5 critical, 2 warning"
          icon={Bell}
        />
      </div>

      {/* Main content grid */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Recent Activity */}
        <Card className="lg:col-span-1">
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle>Recent Activity</CardTitle>
              <CardDescription>Latest incidents, deployments, and alerts</CardDescription>
            </div>
            <Button variant="outline" size="sm" asChild>
              <Link href="/incidents">View all</Link>
            </Button>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {recentActivity.map((item) => (
                <div key={item.id} className="flex items-center gap-4">
                  {getStatusIcon(item.status)}
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate">{item.title}</p>
                    <p className="text-xs text-muted-foreground">{item.time}</p>
                  </div>
                  {getStatusBadge(item.status)}
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Service Health */}
        <Card className="lg:col-span-1">
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle>Service Health</CardTitle>
              <CardDescription>Current status of your services</CardDescription>
            </div>
            <Button variant="outline" size="sm" asChild>
              <Link href="/services">View all</Link>
            </Button>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {[
                { name: 'API Gateway', status: 'Degraded', uptime: '99.2%' },
                { name: 'Auth Service', status: 'Operational', uptime: '99.99%' },
                { name: 'Payment Service', status: 'Operational', uptime: '99.95%' },
                { name: 'User Service', status: 'Operational', uptime: '99.98%' },
                { name: 'Notification Service', status: 'Maintenance', uptime: '98.5%' },
              ].map((service) => (
                <div key={service.name} className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div
                      className={`h-2 w-2 rounded-full ${
                        service.status === 'Operational'
                          ? 'bg-green-500'
                          : service.status === 'Degraded'
                          ? 'bg-yellow-500'
                          : 'bg-blue-500'
                      }`}
                    />
                    <span className="text-sm font-medium">{service.name}</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-xs text-muted-foreground">{service.uptime}</span>
                    <Badge
                      variant={
                        service.status === 'Operational'
                          ? 'default'
                          : service.status === 'Degraded'
                          ? 'secondary'
                          : 'outline'
                      }
                      className="text-xs"
                    >
                      {service.status}
                    </Badge>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Quick Actions */}
      <Card>
        <CardHeader>
          <CardTitle>Quick Actions</CardTitle>
          <CardDescription>Common tasks you can perform</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" asChild>
              <Link href="/incidents/new">
                <AlertTriangle className="mr-2 h-4 w-4" />
                Create Incident
              </Link>
            </Button>
            <Button variant="outline" asChild>
              <Link href="/deployments/new">
                <Rocket className="mr-2 h-4 w-4" />
                New Deployment
              </Link>
            </Button>
            <Button variant="outline" asChild>
              <Link href="/services/new">
                <Server className="mr-2 h-4 w-4" />
                Add Service
              </Link>
            </Button>
            <Button variant="outline" asChild>
              <Link href="/ai">
                <Activity className="mr-2 h-4 w-4" />
                AI Assistant
              </Link>
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
