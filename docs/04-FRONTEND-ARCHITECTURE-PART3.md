# Frontend Architecture - Part 3: Components, State & API Integration

## 7. Component Architecture

### Component Design Principles

```
┌─────────────────────────────────────────────────────────────────────────────────────────┐
│                            COMPONENT DESIGN PRINCIPLES                                   │
├─────────────────────────────────────────────────────────────────────────────────────────┤
│                                                                                         │
│   1. SINGLE RESPONSIBILITY                                                              │
│   ┌─────────────────────────────────────────────────────────────────────────────────┐  │
│   │ • Each component does one thing well                                            │  │
│   │ • If a component grows too large, split it                                      │  │
│   │ • Container components handle data, presentational handle UI                    │  │
│   └─────────────────────────────────────────────────────────────────────────────────┘  │
│                                                                                         │
│   2. COMPOSITION OVER INHERITANCE                                                       │
│   ┌─────────────────────────────────────────────────────────────────────────────────┐  │
│   │ • Build complex UIs from small, reusable pieces                                 │  │
│   │ • Use children and render props for flexibility                                 │  │
│   │ • Avoid deep component hierarchies                                              │  │
│   └─────────────────────────────────────────────────────────────────────────────────┘  │
│                                                                                         │
│   3. COLOCATION                                                                         │
│   ┌─────────────────────────────────────────────────────────────────────────────────┐  │
│   │ • Keep related code close together                                              │  │
│   │ • Component-specific hooks in component file or adjacent                        │  │
│   │ • Types next to components that use them                                        │  │
│   └─────────────────────────────────────────────────────────────────────────────────┘  │
│                                                                                         │
│   4. ACCESSIBILITY FIRST                                                                │
│   ┌─────────────────────────────────────────────────────────────────────────────────┐  │
│   │ • Use semantic HTML                                                             │  │
│   │ • Support keyboard navigation                                                   │  │
│   │ • Include ARIA labels where needed                                              │  │
│   │ • Test with screen readers                                                      │  │
│   └─────────────────────────────────────────────────────────────────────────────────┘  │
│                                                                                         │
└─────────────────────────────────────────────────────────────────────────────────────────┘
```

### Component Hierarchy

```
┌─────────────────────────────────────────────────────────────────────────────────────────┐
│                             COMPONENT HIERARCHY                                          │
├─────────────────────────────────────────────────────────────────────────────────────────┤
│                                                                                         │
│   Level 1: Primitive Components (shadcn/ui)                                             │
│   ┌─────────────────────────────────────────────────────────────────────────────────┐  │
│   │  Button  │  Input  │  Card  │  Dialog  │  Table  │  Badge  │  Toast  │ ...     │  │
│   └─────────────────────────────────────────────────────────────────────────────────┘  │
│                                          │                                              │
│                                          ▼                                              │
│   Level 2: Common Components (Reusable across features)                                 │
│   ┌─────────────────────────────────────────────────────────────────────────────────┐  │
│   │  DataTable  │  MetricCard  │  StatusBadge  │  DateRangePicker  │  EmptyState   │  │
│   └─────────────────────────────────────────────────────────────────────────────────┘  │
│                                          │                                              │
│                                          ▼                                              │
│   Level 3: Feature Components (Domain-specific)                                         │
│   ┌─────────────────────────────────────────────────────────────────────────────────┐  │
│   │  ServiceCard  │  IncidentTimeline  │  DeploymentStatus  │  CostBreakdown       │  │
│   └─────────────────────────────────────────────────────────────────────────────────┘  │
│                                          │                                              │
│                                          ▼                                              │
│   Level 4: Page Sections (Compose feature components)                                   │
│   ┌─────────────────────────────────────────────────────────────────────────────────┐  │
│   │  ServiceOverview  │  IncidentWarRoom  │  CostDashboard  │  AutomationBuilder   │  │
│   └─────────────────────────────────────────────────────────────────────────────────┘  │
│                                          │                                              │
│                                          ▼                                              │
│   Level 5: Pages (Full page components)                                                 │
│   ┌─────────────────────────────────────────────────────────────────────────────────┐  │
│   │  ServicesPage  │  IncidentsPage  │  CostPage  │  AIPage  │  SettingsPage       │  │
│   └─────────────────────────────────────────────────────────────────────────────────┘  │
│                                                                                         │
└─────────────────────────────────────────────────────────────────────────────────────────┘
```

### Key Component Implementations

#### Layout Components

```tsx
// src/components/layout/sidebar.tsx

'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cn } from '@/lib/utils';
import {
  Home,
  Server,
  Cloud,
  Rocket,
  AlertTriangle,
  Bell,
  DollarSign,
  Shield,
  Workflow,
  Bot,
  BarChart3,
  Plug,
  Settings,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';

const navigation = [
  { name: 'Overview', href: '/', icon: Home },
  { name: 'Services', href: '/services', icon: Server },
  { name: 'Infrastructure', href: '/infrastructure', icon: Cloud },
  { name: 'Deployments', href: '/deployments', icon: Rocket },
  { name: 'Incidents', href: '/incidents', icon: AlertTriangle, badge: 2 },
  { name: 'Alerts', href: '/alerts', icon: Bell, badge: 8 },
  { name: 'Cost', href: '/cost', icon: DollarSign },
  { name: 'Security', href: '/security', icon: Shield },
  { name: 'Automation', href: '/automation', icon: Workflow },
  { name: 'AI Assistant', href: '/ai', icon: Bot },
  { name: 'Observability', href: '/observability', icon: BarChart3 },
  { name: 'Integrations', href: '/integrations', icon: Plug },
];

export function Sidebar() {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(false);

  return (
    <aside
      className={cn(
        'flex flex-col border-r bg-white dark:bg-gray-950 transition-all duration-300',
        collapsed ? 'w-16' : 'w-64'
      )}
    >
      {/* Logo */}
      <div className="flex h-16 items-center justify-between px-4 border-b">
        {!collapsed && (
          <Link href="/" className="flex items-center gap-2">
            <div className="h-8 w-8 rounded-lg bg-primary flex items-center justify-center">
              <span className="text-white font-bold">D</span>
            </div>
            <span className="font-semibold text-lg">DevOps AI</span>
          </Link>
        )}
        <Button
          variant="ghost"
          size="icon"
          onClick={() => setCollapsed(!collapsed)}
          className="h-8 w-8"
        >
          {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
        </Button>
      </div>

      {/* Navigation */}
      <nav className="flex-1 p-2 space-y-1 overflow-y-auto">
        {navigation.map((item) => {
          const isActive = pathname === item.href || pathname.startsWith(`${item.href}/`);
          
          const linkContent = (
            <Link
              href={item.href}
              className={cn(
                'flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors',
                isActive
                  ? 'bg-primary text-primary-foreground'
                  : 'text-gray-600 hover:bg-gray-100 dark:text-gray-400 dark:hover:bg-gray-800',
                collapsed && 'justify-center px-2'
              )}
            >
              <item.icon className="h-5 w-5 flex-shrink-0" />
              {!collapsed && (
                <>
                  <span className="flex-1">{item.name}</span>
                  {item.badge && (
                    <span className="ml-auto bg-red-500 text-white text-xs px-1.5 py-0.5 rounded-full">
                      {item.badge}
                    </span>
                  )}
                </>
              )}
            </Link>
          );

          if (collapsed) {
            return (
              <Tooltip key={item.href} delayDuration={0}>
                <TooltipTrigger asChild>{linkContent}</TooltipTrigger>
                <TooltipContent side="right">
                  <p>{item.name}</p>
                </TooltipContent>
              </Tooltip>
            );
          }

          return <div key={item.href}>{linkContent}</div>;
        })}
      </nav>

      {/* Settings at bottom */}
      <div className="p-2 border-t">
        <Link
          href="/settings"
          className={cn(
            'flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium text-gray-600 hover:bg-gray-100 dark:text-gray-400 dark:hover:bg-gray-800',
            collapsed && 'justify-center px-2'
          )}
        >
          <Settings className="h-5 w-5" />
          {!collapsed && <span>Settings</span>}
        </Link>
      </div>
    </aside>
  );
}
```

#### Header Component

```tsx
// src/components/layout/header.tsx

'use client';

import { useState } from 'react';
import { useSession } from 'next-auth/react';
import {
  Search,
  Bell,
  Moon,
  Sun,
  MessageSquare,
  ChevronDown,
  LogOut,
  User,
  Settings,
} from 'lucide-react';
import { useTheme } from 'next-themes';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { CommandPalette } from '@/components/common/command-palette';
import { NotificationPanel } from '@/components/common/notification-panel';
import { useUIStore } from '@/stores/ui-store';
import { WorkspaceSelector } from '@/components/common/workspace-selector';

export function Header() {
  const { data: session } = useSession();
  const { theme, setTheme } = useTheme();
  const [commandOpen, setCommandOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const toggleChatPanel = useUIStore((state) => state.toggleChatPanel);

  return (
    <header className="h-16 border-b bg-white dark:bg-gray-950 flex items-center justify-between px-4">
      {/* Left side - Search */}
      <div className="flex items-center gap-4 flex-1">
        <Button
          variant="outline"
          className="w-96 justify-start text-gray-500"
          onClick={() => setCommandOpen(true)}
        >
          <Search className="h-4 w-4 mr-2" />
          <span>Search or type a command...</span>
          <kbd className="ml-auto pointer-events-none inline-flex h-5 select-none items-center gap-1 rounded border bg-muted px-1.5 font-mono text-[10px] font-medium text-muted-foreground">
            <span className="text-xs">⌘</span>K
          </kbd>
        </Button>
      </div>

      {/* Right side - Actions */}
      <div className="flex items-center gap-2">
        {/* Workspace Selector */}
        <WorkspaceSelector />

        {/* AI Chat Toggle */}
        <Button variant="ghost" size="icon" onClick={toggleChatPanel}>
          <MessageSquare className="h-5 w-5" />
        </Button>

        {/* Notifications */}
        <Button
          variant="ghost"
          size="icon"
          className="relative"
          onClick={() => setNotificationsOpen(true)}
        >
          <Bell className="h-5 w-5" />
          <Badge className="absolute -top-1 -right-1 h-5 w-5 flex items-center justify-center p-0 text-xs">
            3
          </Badge>
        </Button>

        {/* Theme Toggle */}
        <Button
          variant="ghost"
          size="icon"
          onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
        >
          {theme === 'dark' ? (
            <Sun className="h-5 w-5" />
          ) : (
            <Moon className="h-5 w-5" />
          )}
        </Button>

        {/* User Menu */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" className="flex items-center gap-2">
              <Avatar className="h-8 w-8">
                <AvatarImage src={session?.user?.image || ''} />
                <AvatarFallback>
                  {session?.user?.name?.charAt(0) || 'U'}
                </AvatarFallback>
              </Avatar>
              <span className="hidden md:block">{session?.user?.name}</span>
              <ChevronDown className="h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56">
            <DropdownMenuLabel>My Account</DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem>
              <User className="mr-2 h-4 w-4" />
              Profile
            </DropdownMenuItem>
            <DropdownMenuItem>
              <Settings className="mr-2 h-4 w-4" />
              Settings
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem className="text-red-600">
              <LogOut className="mr-2 h-4 w-4" />
              Log out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      {/* Command Palette */}
      <CommandPalette open={commandOpen} onOpenChange={setCommandOpen} />

      {/* Notification Panel */}
      <NotificationPanel open={notificationsOpen} onOpenChange={setNotificationsOpen} />
    </header>
  );
}
```

#### Data Table Component

```tsx
// src/components/common/data-table/data-table.tsx

'use client';

import * as React from 'react';
import {
  ColumnDef,
  ColumnFiltersState,
  SortingState,
  VisibilityState,
  flexRender,
  getCoreRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
} from '@tanstack/react-table';

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { DataTablePagination } from './data-table-pagination';
import { DataTableToolbar } from './data-table-toolbar';
import { Skeleton } from '@/components/ui/skeleton';

interface DataTableProps<TData, TValue> {
  columns: ColumnDef<TData, TValue>[];
  data: TData[];
  isLoading?: boolean;
  searchKey?: string;
  searchPlaceholder?: string;
  filters?: {
    key: string;
    title: string;
    options: { label: string; value: string }[];
  }[];
  pagination?: boolean;
  pageSize?: number;
}

export function DataTable<TData, TValue>({
  columns,
  data,
  isLoading = false,
  searchKey,
  searchPlaceholder = 'Search...',
  filters = [],
  pagination = true,
  pageSize = 10,
}: DataTableProps<TData, TValue>) {
  const [sorting, setSorting] = React.useState<SortingState>([]);
  const [columnFilters, setColumnFilters] = React.useState<ColumnFiltersState>([]);
  const [columnVisibility, setColumnVisibility] = React.useState<VisibilityState>({});
  const [rowSelection, setRowSelection] = React.useState({});

  const table = useReactTable({
    data,
    columns,
    getCoreRowModel: getCoreRowModel(),
    getPaginationRowModel: pagination ? getPaginationRowModel() : undefined,
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    onSortingChange: setSorting,
    onColumnFiltersChange: setColumnFilters,
    onColumnVisibilityChange: setColumnVisibility,
    onRowSelectionChange: setRowSelection,
    state: {
      sorting,
      columnFilters,
      columnVisibility,
      rowSelection,
    },
    initialState: {
      pagination: {
        pageSize,
      },
    },
  });

  if (isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-10 w-full" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <DataTableToolbar
        table={table}
        searchKey={searchKey}
        searchPlaceholder={searchPlaceholder}
        filters={filters}
      />
      
      <div className="rounded-md border">
        <Table>
          <TableHeader>
            {table.getHeaderGroups().map((headerGroup) => (
              <TableRow key={headerGroup.id}>
                {headerGroup.headers.map((header) => (
                  <TableHead key={header.id}>
                    {header.isPlaceholder
                      ? null
                      : flexRender(
                          header.column.columnDef.header,
                          header.getContext()
                        )}
                  </TableHead>
                ))}
              </TableRow>
            ))}
          </TableHeader>
          <TableBody>
            {table.getRowModel().rows?.length ? (
              table.getRowModel().rows.map((row) => (
                <TableRow
                  key={row.id}
                  data-state={row.getIsSelected() && 'selected'}
                >
                  {row.getVisibleCells().map((cell) => (
                    <TableCell key={cell.id}>
                      {flexRender(
                        cell.column.columnDef.cell,
                        cell.getContext()
                      )}
                    </TableCell>
                  ))}
                </TableRow>
              ))
            ) : (
              <TableRow>
                <TableCell
                  colSpan={columns.length}
                  className="h-24 text-center"
                >
                  No results.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
      
      {pagination && <DataTablePagination table={table} />}
    </div>
  );
}
```

#### Metric Card Component

```tsx
// src/components/common/metric-card.tsx

import { cn } from '@/lib/utils';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { TrendingUp, TrendingDown, Minus } from 'lucide-react';

interface MetricCardProps {
  title: string;
  value: string | number;
  change?: number;
  changeLabel?: string;
  trend?: 'up' | 'down' | 'neutral';
  trendPositive?: boolean; // Is upward trend good or bad?
  icon?: React.ReactNode;
  className?: string;
}

export function MetricCard({
  title,
  value,
  change,
  changeLabel,
  trend,
  trendPositive = true,
  icon,
  className,
}: MetricCardProps) {
  const getTrendColor = () => {
    if (!trend || trend === 'neutral') return 'text-gray-500';
    const isPositive = trend === 'up' ? trendPositive : !trendPositive;
    return isPositive ? 'text-green-600' : 'text-red-600';
  };

  const TrendIcon = trend === 'up' ? TrendingUp : trend === 'down' ? TrendingDown : Minus;

  return (
    <Card className={cn('', className)}>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-sm font-medium text-gray-500">{title}</CardTitle>
        {icon && <div className="text-gray-400">{icon}</div>}
      </CardHeader>
      <CardContent>
        <div className="text-2xl font-bold">{value}</div>
        {(change !== undefined || changeLabel) && (
          <div className={cn('flex items-center text-sm mt-1', getTrendColor())}>
            {trend && <TrendIcon className="h-4 w-4 mr-1" />}
            {change !== undefined && (
              <span>
                {change > 0 ? '+' : ''}{change}%
              </span>
            )}
            {changeLabel && (
              <span className="text-gray-500 ml-1">{changeLabel}</span>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
```

#### Service Card Component

```tsx
// src/components/services/service-card.tsx

import Link from 'next/link';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { HealthIndicator } from '@/components/common/health-indicator';
import { Sparkline } from '@/components/charts/sparkline';
import { Service } from '@/types/service';
import { formatLatency, formatPercentage } from '@/lib/utils/format';

interface ServiceCardProps {
  service: Service;
}

export function ServiceCard({ service }: ServiceCardProps) {
  const tierColors = {
    P0: 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200',
    P1: 'bg-orange-100 text-orange-800 dark:bg-orange-900 dark:text-orange-200',
    P2: 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200',
    P3: 'bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-200',
  };

  return (
    <Link href={`/services/${service.id}`}>
      <Card className="hover:shadow-md transition-shadow cursor-pointer">
        <CardHeader className="pb-2">
          <div className="flex items-center justify-between">
            <CardTitle className="text-lg">{service.name}</CardTitle>
            <HealthIndicator status={service.healthStatus} />
          </div>
        </CardHeader>
        <CardContent>
          {/* Tier and Owner */}
          <div className="flex items-center gap-2 mb-4">
            <Badge variant="outline" className={tierColors[service.tier]}>
              {service.tier}
            </Badge>
            <span className="text-sm text-gray-500">{service.owner}</span>
          </div>

          {/* Active Incident Warning */}
          {service.activeIncident && (
            <div className="mb-4 p-2 bg-red-50 dark:bg-red-900/20 rounded-md">
              <p className="text-sm text-red-600 dark:text-red-400">
                ⚠️ Active incident: {service.activeIncident.id}
              </p>
            </div>
          )}

          {/* Metrics */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <p className="text-xs text-gray-500 mb-1">P99 Latency</p>
              <div className="flex items-center gap-2">
                <span className="text-lg font-semibold">
                  {formatLatency(service.metrics.p99Latency)}
                </span>
                <Sparkline
                  data={service.metrics.latencyHistory}
                  width={60}
                  height={20}
                  color={service.metrics.p99Latency > 500 ? '#ef4444' : '#22c55e'}
                />
              </div>
            </div>
            <div>
              <p className="text-xs text-gray-500 mb-1">Error Rate</p>
              <div className="flex items-center gap-2">
                <span className="text-lg font-semibold">
                  {formatPercentage(service.metrics.errorRate)}
                </span>
                <Sparkline
                  data={service.metrics.errorRateHistory}
                  width={60}
                  height={20}
                  color={service.metrics.errorRate > 1 ? '#ef4444' : '#22c55e'}
                />
              </div>
            </div>
          </div>

          {/* Dependencies */}
          <div className="mt-4 text-sm text-gray-500">
            └─ {service.dependencyCount} dependencies
          </div>
        </CardContent>
      </Card>
    </Link>
  );
}
```

---

## 8. State Management

### Zustand Store Examples

#### UI Store

```tsx
// src/stores/ui-store.ts

import { create } from 'zustand';
import { persist } from 'zustand/middleware';

interface UIState {
  // Sidebar
  sidebarCollapsed: boolean;
  toggleSidebar: () => void;
  
  // Chat panel
  chatPanelOpen: boolean;
  toggleChatPanel: () => void;
  setChatPanelOpen: (open: boolean) => void;
  
  // Theme
  theme: 'light' | 'dark' | 'system';
  setTheme: (theme: 'light' | 'dark' | 'system') => void;
  
  // Modals
  activeModal: string | null;
  modalData: unknown;
  openModal: (modal: string, data?: unknown) => void;
  closeModal: () => void;
  
  // Command palette
  commandPaletteOpen: boolean;
  setCommandPaletteOpen: (open: boolean) => void;
}

export const useUIStore = create<UIState>()(
  persist(
    (set) => ({
      // Sidebar
      sidebarCollapsed: false,
      toggleSidebar: () => set((state) => ({ sidebarCollapsed: !state.sidebarCollapsed })),
      
      // Chat panel
      chatPanelOpen: false,
      toggleChatPanel: () => set((state) => ({ chatPanelOpen: !state.chatPanelOpen })),
      setChatPanelOpen: (open) => set({ chatPanelOpen: open }),
      
      // Theme
      theme: 'system',
      setTheme: (theme) => set({ theme }),
      
      // Modals
      activeModal: null,
      modalData: null,
      openModal: (modal, data) => set({ activeModal: modal, modalData: data }),
      closeModal: () => set({ activeModal: null, modalData: null }),
      
      // Command palette
      commandPaletteOpen: false,
      setCommandPaletteOpen: (open) => set({ commandPaletteOpen: open }),
    }),
    {
      name: 'devops-ui-storage',
      partialize: (state) => ({
        sidebarCollapsed: state.sidebarCollapsed,
        theme: state.theme,
      }),
    }
  )
);
```

#### Workspace Store

```tsx
// src/stores/workspace-store.ts

import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { Workspace, Organization } from '@/types';

interface WorkspaceState {
  // Current organization
  currentOrganization: Organization | null;
  setCurrentOrganization: (org: Organization | null) => void;
  
  // Current workspace
  currentWorkspace: Workspace | null;
  setCurrentWorkspace: (workspace: Workspace | null) => void;
  
  // Available workspaces
  workspaces: Workspace[];
  setWorkspaces: (workspaces: Workspace[]) => void;
  
  // Selected service context
  selectedService: string | null;
  setSelectedService: (serviceId: string | null) => void;
  
  // Filters (persisted across sessions)
  filters: {
    timeRange: string;
    environment: string | null;
  };
  setTimeRange: (range: string) => void;
  setEnvironment: (env: string | null) => void;
}

export const useWorkspaceStore = create<WorkspaceState>()(
  persist(
    (set) => ({
      currentOrganization: null,
      setCurrentOrganization: (org) => set({ currentOrganization: org }),
      
      currentWorkspace: null,
      setCurrentWorkspace: (workspace) => set({ currentWorkspace: workspace }),
      
      workspaces: [],
      setWorkspaces: (workspaces) => set({ workspaces }),
      
      selectedService: null,
      setSelectedService: (serviceId) => set({ selectedService: serviceId }),
      
      filters: {
        timeRange: '24h',
        environment: null,
      },
      setTimeRange: (range) =>
        set((state) => ({
          filters: { ...state.filters, timeRange: range },
        })),
      setEnvironment: (env) =>
        set((state) => ({
          filters: { ...state.filters, environment: env },
        })),
    }),
    {
      name: 'devops-workspace-storage',
      partialize: (state) => ({
        currentWorkspace: state.currentWorkspace,
        filters: state.filters,
      }),
    }
  )
);
```

#### Chat Store (AI)

```tsx
// src/stores/chat-store.ts

import { create } from 'zustand';
import { Message } from '@/types';

interface ChatState {
  // Messages
  messages: Message[];
  addMessage: (message: Message) => void;
  updateMessage: (id: string, updates: Partial<Message>) => void;
  clearMessages: () => void;
  
  // Sessions
  currentSessionId: string | null;
  setCurrentSession: (sessionId: string | null) => void;
  
  // State
  isLoading: boolean;
  setIsLoading: (loading: boolean) => void;
  
  // Context
  chatContext: {
    serviceId?: string;
    incidentId?: string;
    pageContext?: string;
  };
  setChatContext: (context: ChatState['chatContext']) => void;
  
  // Suggestions
  suggestions: string[];
  setSuggestions: (suggestions: string[]) => void;
}

export const useChatStore = create<ChatState>((set) => ({
  messages: [],
  addMessage: (message) =>
    set((state) => ({
      messages: [...state.messages, message],
    })),
  updateMessage: (id, updates) =>
    set((state) => ({
      messages: state.messages.map((msg) =>
        msg.id === id ? { ...msg, ...updates } : msg
      ),
    })),
  clearMessages: () => set({ messages: [] }),
  
  currentSessionId: null,
  setCurrentSession: (sessionId) => set({ currentSessionId: sessionId }),
  
  isLoading: false,
  setIsLoading: (loading) => set({ isLoading: loading }),
  
  chatContext: {},
  setChatContext: (context) => set({ chatContext: context }),
  
  suggestions: [],
  setSuggestions: (suggestions) => set({ suggestions }),
}));
```

### TanStack Query Examples

#### Services Query Hooks

```tsx
// src/queries/use-services.ts

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { serviceService } from '@/services/service.service';
import { Service, ServiceCreateInput, ServiceUpdateInput } from '@/types/service';
import { useWorkspaceStore } from '@/stores/workspace-store';

// Query keys factory
export const serviceKeys = {
  all: ['services'] as const,
  lists: () => [...serviceKeys.all, 'list'] as const,
  list: (filters: Record<string, unknown>) => [...serviceKeys.lists(), filters] as const,
  details: () => [...serviceKeys.all, 'detail'] as const,
  detail: (id: string) => [...serviceKeys.details(), id] as const,
  metrics: (id: string, timeRange: string) => [...serviceKeys.detail(id), 'metrics', timeRange] as const,
};

// List services
export function useServices(filters?: {
  search?: string;
  tier?: string;
  health?: string;
  owner?: string;
}) {
  const workspace = useWorkspaceStore((state) => state.currentWorkspace);
  
  return useQuery({
    queryKey: serviceKeys.list({ ...filters, workspaceId: workspace?.id }),
    queryFn: () => serviceService.getServices({
      ...filters,
      workspaceId: workspace?.id,
    }),
    enabled: !!workspace,
    staleTime: 30000, // 30 seconds
  });
}

// Get single service
export function useService(serviceId: string) {
  return useQuery({
    queryKey: serviceKeys.detail(serviceId),
    queryFn: () => serviceService.getService(serviceId),
    enabled: !!serviceId,
    staleTime: 30000,
  });
}

// Get service metrics
export function useServiceMetrics(serviceId: string, timeRange: string) {
  return useQuery({
    queryKey: serviceKeys.metrics(serviceId, timeRange),
    queryFn: () => serviceService.getServiceMetrics(serviceId, timeRange),
    enabled: !!serviceId,
    refetchInterval: 60000, // Refresh every minute
  });
}

// Create service mutation
export function useCreateService() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: (input: ServiceCreateInput) => serviceService.createService(input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: serviceKeys.lists() });
    },
  });
}

// Update service mutation
export function useUpdateService() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: ServiceUpdateInput }) =>
      serviceService.updateService(id, data),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: serviceKeys.detail(variables.id) });
      queryClient.invalidateQueries({ queryKey: serviceKeys.lists() });
    },
  });
}

// Delete service mutation
export function useDeleteService() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: (id: string) => serviceService.deleteService(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: serviceKeys.lists() });
    },
  });
}
```

#### Incidents Query Hooks

```tsx
// src/queries/use-incidents.ts

import { useQuery, useMutation, useQueryClient, useInfiniteQuery } from '@tanstack/react-query';
import { incidentService } from '@/services/incident.service';
import { Incident, IncidentCreateInput, IncidentUpdateInput } from '@/types/incident';

export const incidentKeys = {
  all: ['incidents'] as const,
  lists: () => [...incidentKeys.all, 'list'] as const,
  list: (filters: Record<string, unknown>) => [...incidentKeys.lists(), filters] as const,
  details: () => [...incidentKeys.all, 'detail'] as const,
  detail: (id: string) => [...incidentKeys.details(), id] as const,
  timeline: (id: string) => [...incidentKeys.detail(id), 'timeline'] as const,
  active: () => [...incidentKeys.all, 'active'] as const,
};

// List incidents with pagination
export function useIncidents(filters?: {
  status?: string;
  severity?: string;
  serviceId?: string;
}) {
  return useInfiniteQuery({
    queryKey: incidentKeys.list(filters || {}),
    queryFn: ({ pageParam = 1 }) =>
      incidentService.getIncidents({ ...filters, page: pageParam }),
    getNextPageParam: (lastPage) =>
      lastPage.hasMore ? lastPage.nextPage : undefined,
    staleTime: 10000, // 10 seconds - incidents change frequently
  });
}

// Get active incidents (for badges, notifications)
export function useActiveIncidents() {
  return useQuery({
    queryKey: incidentKeys.active(),
    queryFn: () => incidentService.getActiveIncidents(),
    refetchInterval: 30000, // Poll every 30 seconds
  });
}

// Get single incident
export function useIncident(incidentId: string) {
  return useQuery({
    queryKey: incidentKeys.detail(incidentId),
    queryFn: () => incidentService.getIncident(incidentId),
    enabled: !!incidentId,
    staleTime: 10000,
  });
}

// Get incident timeline
export function useIncidentTimeline(incidentId: string) {
  return useQuery({
    queryKey: incidentKeys.timeline(incidentId),
    queryFn: () => incidentService.getIncidentTimeline(incidentId),
    enabled: !!incidentId,
    refetchInterval: 15000, // Poll during active incidents
  });
}

// Create incident
export function useCreateIncident() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: (input: IncidentCreateInput) => incidentService.createIncident(input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: incidentKeys.lists() });
      queryClient.invalidateQueries({ queryKey: incidentKeys.active() });
    },
  });
}

// Update incident (severity, status, etc.)
export function useUpdateIncident() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: IncidentUpdateInput }) =>
      incidentService.updateIncident(id, data),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: incidentKeys.detail(variables.id) });
      queryClient.invalidateQueries({ queryKey: incidentKeys.lists() });
      queryClient.invalidateQueries({ queryKey: incidentKeys.active() });
    },
  });
}

// Add timeline update
export function useAddIncidentUpdate() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: ({ incidentId, message }: { incidentId: string; message: string }) =>
      incidentService.addTimelineUpdate(incidentId, message),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: incidentKeys.timeline(variables.incidentId) });
    },
  });
}

// Acknowledge incident
export function useAcknowledgeIncident() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: (incidentId: string) => incidentService.acknowledgeIncident(incidentId),
    onSuccess: (_, incidentId) => {
      queryClient.invalidateQueries({ queryKey: incidentKeys.detail(incidentId) });
      queryClient.invalidateQueries({ queryKey: incidentKeys.active() });
    },
  });
}

// Resolve incident
export function useResolveIncident() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: ({ id, resolution }: { id: string; resolution: string }) =>
      incidentService.resolveIncident(id, resolution),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: incidentKeys.detail(variables.id) });
      queryClient.invalidateQueries({ queryKey: incidentKeys.lists() });
      queryClient.invalidateQueries({ queryKey: incidentKeys.active() });
    },
  });
}
```

---

## 9. API Integration

### API Client Setup

```tsx
// src/lib/api/client.ts

import axios, { AxiosInstance, AxiosError, InternalAxiosRequestConfig } from 'axios';
import { getSession } from 'next-auth/react';

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || '/api';

// Create axios instance
const apiClient: AxiosInstance = axios.create({
  baseURL: API_BASE_URL,
  timeout: 30000,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor
apiClient.interceptors.request.use(
  async (config: InternalAxiosRequestConfig) => {
    // Get session token
    const session = await getSession();
    if (session?.accessToken) {
      config.headers.Authorization = `Bearer ${session.accessToken}`;
    }

    // Add workspace header if available
    const workspaceId = localStorage.getItem('currentWorkspaceId');
    if (workspaceId) {
      config.headers['X-Workspace-Id'] = workspaceId;
    }

    // Add request ID for tracing
    config.headers['X-Request-Id'] = crypto.randomUUID();

    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Response interceptor
apiClient.interceptors.response.use(
  (response) => {
    return response;
  },
  async (error: AxiosError) => {
    const originalRequest = error.config;

    // Handle 401 - Token expired
    if (error.response?.status === 401 && originalRequest) {
      // Try to refresh token
      try {
        const response = await axios.post('/api/auth/refresh');
        const { accessToken } = response.data;
        
        // Retry original request with new token
        originalRequest.headers.Authorization = `Bearer ${accessToken}`;
        return apiClient(originalRequest);
      } catch (refreshError) {
        // Redirect to login
        window.location.href = '/login';
        return Promise.reject(refreshError);
      }
    }

    // Handle other errors
    const errorMessage = extractErrorMessage(error);
    
    // Log error for debugging
    console.error('API Error:', {
      url: originalRequest?.url,
      method: originalRequest?.method,
      status: error.response?.status,
      message: errorMessage,
    });

    return Promise.reject(new ApiError(errorMessage, error.response?.status));
  }
);

function extractErrorMessage(error: AxiosError): string {
  if (error.response?.data) {
    const data = error.response.data as { message?: string; error?: string };
    return data.message || data.error || 'An error occurred';
  }
  if (error.message) {
    return error.message;
  }
  return 'Network error';
}

export class ApiError extends Error {
  constructor(
    message: string,
    public statusCode?: number
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export default apiClient;
```

### Service Layer

```tsx
// src/services/service.service.ts

import apiClient from '@/lib/api/client';
import {
  Service,
  ServiceCreateInput,
  ServiceUpdateInput,
  ServiceMetrics,
  ServiceListResponse,
} from '@/types/service';

export const serviceService = {
  // Get all services
  async getServices(params?: {
    workspaceId?: string;
    search?: string;
    tier?: string;
    health?: string;
    owner?: string;
    page?: number;
    limit?: number;
  }): Promise<ServiceListResponse> {
    const response = await apiClient.get('/v1/services', { params });
    return response.data;
  },

  // Get single service
  async getService(serviceId: string): Promise<Service> {
    const response = await apiClient.get(`/v1/services/${serviceId}`);
    return response.data.data;
  },

  // Get service metrics
  async getServiceMetrics(
    serviceId: string,
    timeRange: string
  ): Promise<ServiceMetrics> {
    const response = await apiClient.get(
      `/v1/services/${serviceId}/metrics`,
      { params: { timeRange } }
    );
    return response.data.data;
  },

  // Create service
  async createService(input: ServiceCreateInput): Promise<Service> {
    const response = await apiClient.post('/v1/services', input);
    return response.data.data;
  },

  // Update service
  async updateService(
    serviceId: string,
    input: ServiceUpdateInput
  ): Promise<Service> {
    const response = await apiClient.patch(
      `/v1/services/${serviceId}`,
      input
    );
    return response.data.data;
  },

  // Delete service
  async deleteService(serviceId: string): Promise<void> {
    await apiClient.delete(`/v1/services/${serviceId}`);
  },

  // Get service dependencies
  async getServiceDependencies(serviceId: string): Promise<Service[]> {
    const response = await apiClient.get(
      `/v1/services/${serviceId}/dependencies`
    );
    return response.data.data;
  },

  // Get service deployments
  async getServiceDeployments(
    serviceId: string,
    params?: { limit?: number }
  ): Promise<Deployment[]> {
    const response = await apiClient.get(
      `/v1/services/${serviceId}/deployments`,
      { params }
    );
    return response.data.data;
  },
};
```

### AI Service

```tsx
// src/services/ai.service.ts

import { Message } from '@/types';

const AI_API_URL = process.env.NEXT_PUBLIC_API_URL || '/api';

export const aiService = {
  // Stream chat response
  async *streamChat(params: {
    message: string;
    sessionId?: string;
    context?: {
      serviceId?: string;
      incidentId?: string;
    };
  }): AsyncGenerator<string, void, unknown> {
    const response = await fetch(`${AI_API_URL}/v1/ai/chat/stream`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(params),
    });

    if (!response.ok) {
      throw new Error('Failed to start chat stream');
    }

    const reader = response.body?.getReader();
    if (!reader) {
      throw new Error('No response body');
    }

    const decoder = new TextDecoder();
    let buffer = '';

    while (true) {
      const { done, value } = await reader.read();
      
      if (done) break;
      
      buffer += decoder.decode(value, { stream: true });
      
      // Process SSE events
      const lines = buffer.split('\n');
      buffer = lines.pop() || '';
      
      for (const line of lines) {
        if (line.startsWith('data: ')) {
          const data = line.slice(6);
          if (data === '[DONE]') {
            return;
          }
          try {
            const parsed = JSON.parse(data);
            if (parsed.content) {
              yield parsed.content;
            }
          } catch {
            // Not JSON, just yield as text
            yield data;
          }
        }
      }
    }
  },

  // Get chat history
  async getChatHistory(sessionId: string): Promise<Message[]> {
    const response = await fetch(`${AI_API_URL}/v1/ai/chat/${sessionId}/history`);
    if (!response.ok) {
      throw new Error('Failed to fetch chat history');
    }
    const data = await response.json();
    return data.data;
  },

  // Get chat sessions
  async getChatSessions(): Promise<{ id: string; title: string; updatedAt: string }[]> {
    const response = await fetch(`${AI_API_URL}/v1/ai/chat/sessions`);
    if (!response.ok) {
      throw new Error('Failed to fetch chat sessions');
    }
    const data = await response.json();
    return data.data;
  },

  // Get AI suggestions for current context
  async getSuggestions(context: {
    serviceId?: string;
    incidentId?: string;
    page?: string;
  }): Promise<string[]> {
    const response = await fetch(`${AI_API_URL}/v1/ai/suggestions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(context),
    });
    if (!response.ok) {
      throw new Error('Failed to fetch suggestions');
    }
    const data = await response.json();
    return data.data;
  },
};
```

---

## 10. Real-time Features

### WebSocket Provider

```tsx
// src/providers/socket-provider.tsx

'use client';

import { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import { io, Socket } from 'socket.io-client';
import { useSession } from 'next-auth/react';
import { useWorkspaceStore } from '@/stores/workspace-store';

interface SocketContextValue {
  socket: Socket | null;
  isConnected: boolean;
  subscribe: (event: string, callback: (data: unknown) => void) => () => void;
  emit: (event: string, data: unknown) => void;
}

const SocketContext = createContext<SocketContextValue | null>(null);

export function SocketProvider({ children }: { children: ReactNode }) {
  const { data: session } = useSession();
  const workspace = useWorkspaceStore((state) => state.currentWorkspace);
  const [socket, setSocket] = useState<Socket | null>(null);
  const [isConnected, setIsConnected] = useState(false);

  useEffect(() => {
    if (!session?.accessToken || !workspace?.id) {
      return;
    }

    const socketInstance = io(process.env.NEXT_PUBLIC_WS_URL || '', {
      auth: {
        token: session.accessToken,
      },
      query: {
        workspaceId: workspace.id,
      },
      transports: ['websocket'],
      reconnection: true,
      reconnectionAttempts: 5,
      reconnectionDelay: 1000,
    });

    socketInstance.on('connect', () => {
      console.log('Socket connected');
      setIsConnected(true);
    });

    socketInstance.on('disconnect', () => {
      console.log('Socket disconnected');
      setIsConnected(false);
    });

    socketInstance.on('error', (error) => {
      console.error('Socket error:', error);
    });

    setSocket(socketInstance);

    return () => {
      socketInstance.disconnect();
    };
  }, [session?.accessToken, workspace?.id]);

  const subscribe = (event: string, callback: (data: unknown) => void) => {
    if (!socket) return () => {};
    
    socket.on(event, callback);
    return () => {
      socket.off(event, callback);
    };
  };

  const emit = (event: string, data: unknown) => {
    if (socket && isConnected) {
      socket.emit(event, data);
    }
  };

  return (
    <SocketContext.Provider value={{ socket, isConnected, subscribe, emit }}>
      {children}
    </SocketContext.Provider>
  );
}

export function useSocket() {
  const context = useContext(SocketContext);
  if (!context) {
    throw new Error('useSocket must be used within SocketProvider');
  }
  return context;
}
```

### Real-time Hook

```tsx
// src/hooks/use-realtime.ts

import { useEffect, useCallback } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useSocket } from '@/providers/socket-provider';
import { toast } from 'sonner';

interface RealtimeEvent {
  type: string;
  data: unknown;
  timestamp: string;
}

// Event types
export const REALTIME_EVENTS = {
  // Incidents
  INCIDENT_CREATED: 'incident:created',
  INCIDENT_UPDATED: 'incident:updated',
  INCIDENT_RESOLVED: 'incident:resolved',
  
  // Alerts
  ALERT_FIRED: 'alert:fired',
  ALERT_RESOLVED: 'alert:resolved',
  
  // Deployments
  DEPLOYMENT_STARTED: 'deployment:started',
  DEPLOYMENT_COMPLETED: 'deployment:completed',
  DEPLOYMENT_FAILED: 'deployment:failed',
  
  // Services
  SERVICE_HEALTH_CHANGED: 'service:health_changed',
  
  // Metrics
  METRICS_UPDATE: 'metrics:update',
} as const;

export function useRealtime() {
  const { subscribe, isConnected } = useSocket();
  const queryClient = useQueryClient();

  // Handle incident events
  useEffect(() => {
    if (!isConnected) return;

    const unsubscribeCreated = subscribe(REALTIME_EVENTS.INCIDENT_CREATED, (data) => {
      const event = data as RealtimeEvent;
      // Invalidate queries
      queryClient.invalidateQueries({ queryKey: ['incidents'] });
      // Show toast
      toast.warning('New Incident', {
        description: (event.data as { title: string }).title,
        action: {
          label: 'View',
          onClick: () => window.location.href = `/incidents/${(event.data as { id: string }).id}`,
        },
      });
    });

    const unsubscribeUpdated = subscribe(REALTIME_EVENTS.INCIDENT_UPDATED, (data) => {
      const event = data as RealtimeEvent;
      queryClient.invalidateQueries({
        queryKey: ['incidents', 'detail', (event.data as { id: string }).id],
      });
    });

    const unsubscribeResolved = subscribe(REALTIME_EVENTS.INCIDENT_RESOLVED, (data) => {
      const event = data as RealtimeEvent;
      queryClient.invalidateQueries({ queryKey: ['incidents'] });
      toast.success('Incident Resolved', {
        description: (event.data as { title: string }).title,
      });
    });

    return () => {
      unsubscribeCreated();
      unsubscribeUpdated();
      unsubscribeResolved();
    };
  }, [isConnected, subscribe, queryClient]);

  // Handle alert events
  useEffect(() => {
    if (!isConnected) return;

    const unsubscribeFired = subscribe(REALTIME_EVENTS.ALERT_FIRED, (data) => {
      const event = data as RealtimeEvent;
      queryClient.invalidateQueries({ queryKey: ['alerts'] });
      toast.error('Alert Fired', {
        description: (event.data as { name: string }).name,
      });
    });

    const unsubscribeResolved = subscribe(REALTIME_EVENTS.ALERT_RESOLVED, (data) => {
      queryClient.invalidateQueries({ queryKey: ['alerts'] });
    });

    return () => {
      unsubscribeFired();
      unsubscribeResolved();
    };
  }, [isConnected, subscribe, queryClient]);

  // Handle deployment events
  useEffect(() => {
    if (!isConnected) return;

    const unsubscribeStarted = subscribe(REALTIME_EVENTS.DEPLOYMENT_STARTED, (data) => {
      queryClient.invalidateQueries({ queryKey: ['deployments'] });
      const event = data as RealtimeEvent;
      toast.info('Deployment Started', {
        description: `${(event.data as { service: string }).service} → ${(event.data as { version: string }).version}`,
      });
    });

    const unsubscribeCompleted = subscribe(REALTIME_EVENTS.DEPLOYMENT_COMPLETED, (data) => {
      queryClient.invalidateQueries({ queryKey: ['deployments'] });
      const event = data as RealtimeEvent;
      toast.success('Deployment Completed', {
        description: `${(event.data as { service: string }).service} → ${(event.data as { version: string }).version}`,
      });
    });

    const unsubscribeFailed = subscribe(REALTIME_EVENTS.DEPLOYMENT_FAILED, (data) => {
      queryClient.invalidateQueries({ queryKey: ['deployments'] });
      const event = data as RealtimeEvent;
      toast.error('Deployment Failed', {
        description: `${(event.data as { service: string }).service} → ${(event.data as { version: string }).version}`,
        action: {
          label: 'View',
          onClick: () => window.location.href = `/deployments/${(event.data as { id: string }).id}`,
        },
      });
    });

    return () => {
      unsubscribeStarted();
      unsubscribeCompleted();
      unsubscribeFailed();
    };
  }, [isConnected, subscribe, queryClient]);

  // Handle service health changes
  useEffect(() => {
    if (!isConnected) return;

    const unsubscribe = subscribe(REALTIME_EVENTS.SERVICE_HEALTH_CHANGED, (data) => {
      const event = data as RealtimeEvent;
      const serviceData = event.data as { id: string; name: string; status: string; previousStatus: string };
      queryClient.invalidateQueries({ queryKey: ['services', 'detail', serviceData.id] });
      queryClient.invalidateQueries({ queryKey: ['services', 'list'] });
      
      if (serviceData.status === 'critical') {
        toast.error('Service Critical', {
          description: `${serviceData.name} is now critical`,
        });
      }
    });

    return () => {
      unsubscribe();
    };
  }, [isConnected, subscribe, queryClient]);

  return { isConnected };
}

// Hook for subscribing to specific service metrics
export function useServiceMetricsRealtime(serviceId: string) {
  const { subscribe, isConnected } = useSocket();
  const [metrics, setMetrics] = useState<unknown>(null);

  useEffect(() => {
    if (!isConnected || !serviceId) return;

    const unsubscribe = subscribe(`${REALTIME_EVENTS.METRICS_UPDATE}:${serviceId}`, (data) => {
      setMetrics(data);
    });

    return () => {
      unsubscribe();
    };
  }, [isConnected, serviceId, subscribe]);

  return metrics;
}
```

---

*Continued in 04-FRONTEND-ARCHITECTURE-PART4.md*
