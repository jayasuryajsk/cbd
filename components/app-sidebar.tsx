'use client';

import type { User } from 'next-auth';
import { useRouter } from 'next/navigation';

import { PlusIcon } from '@/components/icons';
import { SidebarHistory } from '@/components/sidebar-history';
import { SidebarUserNav } from '@/components/sidebar-user-nav';
import { Button } from '@/components/ui/button';
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarMenu,
  useSidebar,
} from '@/components/ui/sidebar';
import Link from 'next/link';
import { Tooltip, TooltipContent, TooltipTrigger } from './ui/tooltip';

export function AppSidebar({ user }: { user: User | undefined }) {
  const router = useRouter();
  const { setOpenMobile } = useSidebar();

  return (
    <Sidebar className="group-data-[side=left]:border-r-0">
      <SidebarHeader>
        <SidebarMenu>
          <div className="flex flex-row justify-between items-center">
            <Link
              href="/"
              onClick={() => {
                setOpenMobile(false);
              }}
              className="flex flex-row gap-3 items-center"
            >
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg border-2 border-gray-300 flex items-center justify-center">
                  <span className="text-sm font-medium">S</span>
                </div>
                <span className="text-lg font-semibold">Supachat</span>
              </div>
            </Link>
          </div>
        </SidebarMenu>
      </SidebarHeader>
      <SidebarContent>
        <div className="px-2 py-4">
          <Button
            variant="ghost"
            className="w-full justify-start gap-2 h-10 px-3 text-orange-600 hover:bg-orange-50"
            onClick={() => {
              setOpenMobile(false);
              router.push('/');
              router.refresh();
            }}
          >
            <div className="w-8 h-8 rounded-full bg-orange-500 flex items-center justify-center text-white">
              <PlusIcon />
            </div>
            <span className="font-medium">New chat</span>
          </Button>
        </div>
        
        <div className="mt-2">
          <SidebarHistory user={user} />
        </div>
      </SidebarContent>
      <SidebarFooter>{user && <SidebarUserNav user={user} />}</SidebarFooter>
    </Sidebar>
  );
}
