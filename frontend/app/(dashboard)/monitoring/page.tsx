'use client';

import { Activity, Cpu, MemoryStick, HardDrive, Network, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';

interface MetricCardProps {
  title: string;
  value: string;
  unit: string;
  status: 'good' | 'warning' | 'critical';
  icon: React.ReactNode;
  trend?: string;
}

function MetricCard({ title, value, unit, status, icon, trend }: MetricCardProps) {
  const statusColors = {
    good: 'text-green-500',
    warning: 'text-yellow-500',
    critical: 'text-red-500',
  };

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between pb-2">
        <CardTitle className="text-sm font-medium text-muted-foreground">{title}</CardTitle>
        <div className={statusColors[status]}>{icon}</div>
      </CardHeader>
      <CardContent>
        <div className="flex items-baseline gap-1">
          <span className={`text-3xl font-bold ${statusColors[status]}`}>{value}</span>
          <span className="text-sm text-muted-foreground">{unit}</span>
        </div>
        {trend && (
          <p className="text-xs text-muted-foreground mt-1">{trend}</p>
        )}
      </CardContent>
    </Card>
  );
}

interface ServiceMetric {
  name: string;
  cpu: number;
  memory: number;
  requests: number;
  errors: number;
  latency: number;
}

const serviceMetrics: ServiceMetric[] = [
  { name: 'API Gateway', cpu: 45, memory: 62, requests: 15420, errors: 12, latency: 145 },
  { name: 'Auth Service', cpu: 23, memory: 48, requests: 8230, errors: 2, latency: 89 },
  { name: 'User Service', cpu: 31, memory: 55, requests: 6120, errors: 5, latency: 112 },
  { name: 'Payment Service', cpu: 67, memory: 71, requests: 3450, errors: 8, latency: 234 },
  { name: 'Notification Service', cpu: 15, memory: 35, requests: 12800, errors: 0, latency: 45 },
  { name: 'Search Service', cpu: 82, memory: 78, requests: 9200, errors: 23, latency: 567 },
];

function getStatusFromValue(value: number, thresholds: { warning: number; critical: number }) {
  if (value >= thresholds.critical) return 'critical';
  if (value >= thresholds.warning) return 'warning';
  return 'good';
}

export default function MonitoringPage() {
  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2">
            <Activity className="h-8 w-8" />
            Monitoring
          </h1>
          <p className="text-muted-foreground">
            Real-time infrastructure and application metrics
          </p>
        </div>
        <div className="flex gap-2">
          <Badge variant="outline" className="text-green-500 border-green-500">
            Live
          </Badge>
          <Button variant="outline" size="sm">
            <RefreshCw className="h-4 w-4 mr-2" />
            Refresh
          </Button>
        </div>
      </div>

      {/* System Overview */}
      <div className="grid gap-4 md:grid-cols-4">
        <MetricCard
          title="CPU Usage"
          value="42"
          unit="%"
          status="good"
          icon={<Cpu className="h-5 w-5" />}
          trend="↓ 5% from last hour"
        />
        <MetricCard
          title="Memory Usage"
          value="68"
          unit="%"
          status="warning"
          icon={<MemoryStick className="h-5 w-5" />}
          trend="↑ 3% from last hour"
        />
        <MetricCard
          title="Disk I/O"
          value="156"
          unit="MB/s"
          status="good"
          icon={<HardDrive className="h-5 w-5" />}
          trend="Stable"
        />
        <MetricCard
          title="Network"
          value="2.4"
          unit="Gbps"
          status="good"
          icon={<Network className="h-5 w-5" />}
          trend="↑ 12% from last hour"
        />
      </div>

      {/* Service Metrics Table */}
      <Card>
        <CardHeader>
          <CardTitle>Service Metrics</CardTitle>
          <CardDescription>Real-time performance metrics for all services</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b">
                  <th className="text-left py-3 px-4 font-medium text-muted-foreground">Service</th>
                  <th className="text-right py-3 px-4 font-medium text-muted-foreground">CPU</th>
                  <th className="text-right py-3 px-4 font-medium text-muted-foreground">Memory</th>
                  <th className="text-right py-3 px-4 font-medium text-muted-foreground">Requests/min</th>
                  <th className="text-right py-3 px-4 font-medium text-muted-foreground">Errors</th>
                  <th className="text-right py-3 px-4 font-medium text-muted-foreground">Latency</th>
                </tr>
              </thead>
              <tbody>
                {serviceMetrics.map((service) => (
                  <tr key={service.name} className="border-b hover:bg-muted/50">
                    <td className="py-3 px-4 font-medium">{service.name}</td>
                    <td className="py-3 px-4 text-right">
                      <span className={
                        service.cpu >= 80 ? 'text-red-500' :
                        service.cpu >= 60 ? 'text-yellow-500' : 'text-green-500'
                      }>
                        {service.cpu}%
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <span className={
                        service.memory >= 80 ? 'text-red-500' :
                        service.memory >= 60 ? 'text-yellow-500' : 'text-green-500'
                      }>
                        {service.memory}%
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right text-muted-foreground">
                      {service.requests.toLocaleString()}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <span className={service.errors > 10 ? 'text-red-500' : service.errors > 0 ? 'text-yellow-500' : 'text-green-500'}>
                        {service.errors}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <span className={
                        service.latency >= 500 ? 'text-red-500' :
                        service.latency >= 200 ? 'text-yellow-500' : 'text-green-500'
                      }>
                        {service.latency}ms
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* Charts Placeholder */}
      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Request Rate</CardTitle>
            <CardDescription>Requests per second over time</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-64 flex items-center justify-center bg-muted/30 rounded-lg">
              <p className="text-muted-foreground">Chart visualization coming soon...</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Error Rate</CardTitle>
            <CardDescription>Error percentage over time</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-64 flex items-center justify-center bg-muted/30 rounded-lg">
              <p className="text-muted-foreground">Chart visualization coming soon...</p>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
