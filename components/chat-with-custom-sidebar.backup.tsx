'use client';

import { DefaultChatTransport } from 'ai';
import { useChat } from '@ai-sdk/react';
import { useEffect, useState, useRef, useCallback } from 'react';
import useSWR, { useSWRConfig } from 'swr';
import { ChatHeader } from '@/components/chat-header';
import type { Vote } from '@/lib/db/schema';
import { fetcher, fetchWithErrorHandlers, generateUUID } from '@/lib/utils';
import { Artifact } from './artifact';
import { Messages } from './messages';
import { PreviewMessage } from './message';
import { PreviewAttachment } from './preview-attachment';
import { MessageActions } from './message-actions';
import type { VisibilityType } from './visibility-selector';
import { useArtifactSelector } from '@/hooks/use-artifact';
import { unstable_serialize } from 'swr/infinite';
import { getChatHistoryPaginationKey } from './sidebar-history';
import { toast } from './toast';
import type { Session } from 'next-auth';
import { useSearchParams, useRouter } from 'next/navigation';
import { useChatVisibility } from '@/hooks/use-chat-visibility';
import { useAutoResume } from '@/hooks/use-auto-resume';
import { ChatSDKError } from '@/lib/errors';
import type { Attachment, ChatMessage } from '@/lib/types';
import { useDataStream } from './data-stream-provider';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import {
  Menu,
  Plus,
  MessageSquare,
  Folder,
  Grid3X3,
  Sparkles,
  SlidersHorizontal,
  Search,
  ChevronDown,
  ArrowUp,
  Edit3,
  GraduationCap,
  Code2,
  Coffee,
  Paperclip,
  Square,
  MoreHorizontal,
  Trash2,
} from 'lucide-react';
import { MAX_FILE_UPLOADS } from '@/lib/constants';
import { cn } from '@/lib/utils';
import { chatModels } from '@/lib/ai/models';
import { signOut } from 'next-auth/react';
import { LogOut, Settings, User, ChevronUp, X } from 'lucide-react';
import { DropdownMenuSeparator } from '@/components/ui/dropdown-menu';
import { SidebarHistory } from './sidebar-history';
import { AnimatePresence, motion } from 'framer-motion';
import { useLocalStorage } from 'usehooks-ts';

// This is the backup of the chat component with custom sidebar