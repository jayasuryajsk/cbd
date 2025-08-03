'use client';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import useSWR from 'swr';

import { SidebarToggle } from '@/components/sidebar-toggle';
import { Button } from '@/components/ui/button';
import { memo } from 'react';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { ChevronDown, Trash2, Edit3 } from 'lucide-react';
import { toast } from './toast';
import { fetcher } from '@/lib/utils';
import type { Chat } from '@/lib/db/schema';

function PureChatHeader({
  chatId,
}: {
  chatId: string;
}) {
  const router = useRouter();
  const [isEditing, setIsEditing] = useState(false);
  const [editedTitle, setEditedTitle] = useState('');

  const { data: chat } = useSWR<Chat>(
    chatId ? `/api/chat?id=${chatId}` : null,
    fetcher
  );

  return (
    <header className="flex sticky top-0 bg-background py-1.5 items-center px-2 md:px-2 gap-2">
      <SidebarToggle />

      {/* Chat Title with Dropdown */}
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button 
            variant="ghost" 
            className="gap-1 px-2 h-8 font-normal text-sm hover:bg-transparent"
          >
            <span className="truncate max-w-[200px]">
              {chat?.title || 'New Chat'}
            </span>
            <ChevronDown className="h-3 w-3" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start">
          <DropdownMenuItem 
            onClick={() => {
              setIsEditing(true);
              setEditedTitle(chat?.title || '');
            }}
          >
            <Edit3 className="mr-2 h-4 w-4" />
            Edit title
          </DropdownMenuItem>
          <DropdownMenuItem 
            className="text-red-600"
            onClick={async () => {
              if (confirm('Are you sure you want to delete this chat?')) {
                try {
                  const response = await fetch(`/api/chat?id=${chatId}`, {
                    method: 'DELETE',
                  });
                  if (response.ok) {
                    router.push('/');
                  } else {
                    toast({ type: 'error', description: 'Failed to delete chat' });
                  }
                } catch (error) {
                  toast({ type: 'error', description: 'Failed to delete chat' });
                }
              }
            }}
          >
            <Trash2 className="mr-2 h-4 w-4" />
            Delete chat
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

    </header>
  );
}

export const ChatHeader = memo(PureChatHeader, (prevProps, nextProps) => {
  return prevProps.chatId === nextProps.chatId;
});
