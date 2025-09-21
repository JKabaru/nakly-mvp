'use client';

// Main navigation component for Nakly MVP
// Gothic-themed sidebar with collapsible functionality

import { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { UserButton, useUser } from '@clerk/nextjs';
import { 
  BarChart3, 
  Settings, 
  Play, 
  Trophy,
  Key,
  HelpCircle,
  ChevronLeft,
  ChevronRight,
  Activity,
  Database,
  Zap,
  GitBranch,
} from 'lucide-react';
import { useAppStore, useBacktestStore } from '@/store';
import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';

const navigationItems = [
  {
    title: 'Dashboard',
    href: '/dashboard',
    icon: BarChart3,
    description: 'Overview and recent activity',
  },
  {
    title: 'New Backtest',
    href: '/backtest',
    icon: Play,
    description: 'Create and configure backtest runs',
  },
  {
    title: 'Results',
    href: '/results',
    icon: Trophy,
    description: 'View backtest results and leaderboards',
  },
  {
    title: 'API Keys',
    href: '/settings/api-keys',
    icon: Key,
    description: 'Manage API keys for LLM providers',
  },
  {
    title: 'Data Sources',
    href: '/data',
    icon: Database,
    description: 'Browse available countries and indicators',
  },
];

const bottomItems = [
  {
    title: 'Settings',
    href: '/settings',
    icon: Settings,
    description: 'Account and application settings',
  },
  {
    title: 'Help & Docs',
    href: '/help',
    icon: HelpCircle,
    description: 'Documentation and support',
  },
];

export function Navigation() {
  const pathname = usePathname();
  const { user: clerkUser } = useUser();
  const { sidebarCollapsed, toggleSidebar } = useAppStore();
  const { isRunning, progress } = useBacktestStore();

  const NavItem = ({ item, isBottom = false }: { item: typeof navigationItems[0]; isBottom?: boolean }) => {
    const isActive = pathname === item.href || pathname.startsWith(item.href + '/');
    
    const content = (
      <Link 
        href={item.href}
        className={cn(
          'flex items-center gap-3 px-3 py-2.5 rounded-lg transition-all duration-200 group relative',
          'hover:bg-gothic-800/50 hover:border-gothic-600/50 border border-transparent',
          isActive && 'bg-primary/10 border-primary/30 text-primary shadow-lg shadow-primary/10',
          !isActive && 'text-gothic-300 hover:text-gothic-100',
          sidebarCollapsed && 'justify-center px-2'
        )}
      >
        <item.icon 
          className={cn(
            'h-5 w-5 flex-shrink-0 transition-transform duration-200',
            'group-hover:scale-110',
            isActive && 'text-primary'
          )} 
        />
        
        {!sidebarCollapsed && (
          <>
            <span className="font-medium truncate">{item.title}</span>
            
            {/* Running indicator for backtest */}
            {item.href === '/backtest' && isRunning && (
              <div className="ml-auto flex items-center gap-1">
                <div className="w-2 h-2 rounded-full bg-blue-500 animate-pulse" />
                <Badge variant="secondary" className="text-xs px-1.5 py-0.5">
                  Running
                </Badge>
              </div>
            )}
            
            {/* Active indicator */}
            {isActive && (
              <div className="absolute right-1 top-1/2 -translate-y-1/2">
                <div className="w-1.5 h-1.5 rounded-full bg-primary animate-pulse" />
              </div>
            )}
          </>
        )}
      </Link>
    );

    if (sidebarCollapsed) {
      return (
        <TooltipProvider>
          <Tooltip delayDuration={300}>
            <TooltipTrigger asChild>
              {content}
            </TooltipTrigger>
            <TooltipContent side="right" className="gothic-card border-gothic-700">
              <div className="text-sm font-medium">{item.title}</div>
              <div className="text-xs text-gothic-400 mt-1">{item.description}</div>
            </TooltipContent>
          </Tooltip>
        </TooltipProvider>
      );
    }

    return content;
  };

  // The main Navigation component's return statement starts here
  return (
    <aside 
      className={cn(
        'flex flex-col bg-gothic-950/80 backdrop-blur-md border-r border-gothic-800/50 transition-all duration-300 ease-in-out relative',
        sidebarCollapsed ? 'w-16' : 'w-64'
      )}
    >
      {/* Header */}
      <div className="p-4 border-b border-gothic-800/50">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-primary to-primary/70 flex items-center justify-center flex-shrink-0">
            <GitBranch className="h-5 w-5 text-primary-foreground" />
          </div>
          
          {!sidebarCollapsed && (
            <div className="flex-1 min-w-0">
              <h1 className="text-lg font-bold text-gradient truncate">
                Nakly
              </h1>
              <p className="text-xs text-gothic-400 truncate">
                LLM Backtesting Platform
              </p>
            </div>
          )}
          
          <Button
            variant="ghost"
            size="sm"
            onClick={toggleSidebar}
            className="h-8 w-8 p-0 hover:bg-gothic-800/50 transition-colors duration-200"
          >
            {sidebarCollapsed ? (
              <ChevronRight className="h-4 w-4" />
            ) : (
              <ChevronLeft className="h-4 w-4" />
            )}
          </Button>
        </div>
      </div>

      {/* User Info */}
      {clerkUser && (
        <div className="p-4 border-b border-gothic-800/50">
          <div className="flex items-center gap-3">
            <UserButton 
              appearance={{
                elements: {
                  avatarBox: 'h-8 w-8',
                  userButtonPopoverCard: 'gothic-card border-gothic-700',
                }
              }}
            />
            
            {!sidebarCollapsed && (
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-gothic-100 truncate">
                  {clerkUser.firstName || 'User'}
                </p>
                <p className="text-xs text-gothic-400 truncate">
                  {clerkUser.emailAddresses[0]?.emailAddress}
                </p>
              </div>
            )}
          </div>
        </div>
      )}
    </aside>
  );
}