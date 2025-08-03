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
import { useLocalStorage } from 'usehooks-ts';

export function Chat({
  id,
  initialMessages,
  initialChatModel,
  initialVisibilityType,
  isReadonly,
  session,
  autoResume,
}: {
  id: string;
  initialMessages: ChatMessage[];
  initialChatModel: string;
  initialVisibilityType: VisibilityType;
  isReadonly: boolean;
  session: Session;
  autoResume: boolean;
}) {
  const { visibilityType } = useChatVisibility({
    chatId: id,
    initialVisibilityType,
  });

  const { mutate } = useSWRConfig();
  const { setDataStream } = useDataStream();

  const [input, setInput] = useState<string>('');
  const [selectedModel, setSelectedModel] = useLocalStorage('selectedChatModel', initialChatModel);

  const {
    messages,
    setMessages,
    sendMessage,
    status,
    stop,
    regenerate,
    resumeStream,
  } = useChat<ChatMessage>({
    id,
    messages: initialMessages,
    experimental_throttle: 100,
    generateId: generateUUID,
    transport: new DefaultChatTransport({
      api: '/api/chat',
      fetch: fetchWithErrorHandlers,
      prepareSendMessagesRequest({ messages, id, body }) {
        return {
          body: {
            id,
            message: messages.at(-1),
            selectedChatModel: selectedModel,
            selectedVisibilityType: visibilityType,
            ...body,
          },
        };
      },
    }),
    onData: (dataPart) => {
      setDataStream((ds) => (ds ? [...ds, dataPart] : []));
    },
    onFinish: () => {
      mutate(unstable_serialize(getChatHistoryPaginationKey));
    },
    onError: (error) => {
      if (error instanceof ChatSDKError) {
        toast({
          type: 'error',
          description: error.message,
        });
      }
    },
  });

  const searchParams = useSearchParams();
  const router = useRouter();
  const query = searchParams.get('query');

  const [hasAppendedQuery, setHasAppendedQuery] = useState(false);

  useEffect(() => {
    if (query && !hasAppendedQuery) {
      sendMessage({
        role: 'user' as const,
        parts: [{ type: 'text', text: query }],
      });

      setHasAppendedQuery(true);
      window.history.replaceState({}, '', `/chat/${id}`);
    }
  }, [query, sendMessage, hasAppendedQuery, id]);

  const { data: votes } = useSWR<Array<Vote>>(
    messages.length >= 2 ? `/api/vote?chatId=${id}` : null,
    fetcher,
  );

  const [attachments, setAttachments] = useState<Array<Attachment>>([]);
  const [uploadQueue, setUploadQueue] = useState<Array<string>>([]);
  const isArtifactVisible = useArtifactSelector((state) => state.isVisible);

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useAutoResume({
    autoResume,
    initialMessages,
    resumeStream,
    setMessages,
  });

  const handleSubmit = useCallback(async () => {
    if (!input.trim() && attachments.length === 0) return;

    const parts: ChatMessage['parts'] = [];

    // For now, we'll send attachments as text descriptions until we figure out the proper types
    if (attachments.length > 0) {
      const attachmentText = attachments.map(attachment => 
        `[Attached ${attachment.contentType.startsWith('image/') ? 'image' : 'file'}: ${attachment.name}]`
      ).join('\n');
      parts.push({ type: 'text', text: attachmentText });
    }

    if (input.trim()) {
      parts.push({ type: 'text', text: input });
    }

    setInput('');
    setAttachments([]);

    sendMessage({
      role: 'user',
      parts,
    });
  }, [input, attachments, sendMessage]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  const handleFileChange = useCallback(
    async (event: React.ChangeEvent<HTMLInputElement>) => {
      const files = Array.from(event.target.files || []);

      setUploadQueue(files.map((file) => file.name));

      try {
        const uploadPromises = files.map(async (file) => {
          const formData = new FormData();
          formData.append('file', file);

          const response = await fetch(`/api/files/upload`, {
            method: 'POST',
            body: formData,
          });

          if (!response.ok) {
            const { error } = await response.json();
            throw new Error(error || `Failed to upload ${file.name}`);
          }

          const { url, mediaType, name } = await response.json();

          return {
            url,
            name: name || file.name,
            contentType: mediaType,
          } as Attachment;
        });

        const uploadedAttachments = await Promise.all(uploadPromises);
        const successfulAttachments = uploadedAttachments.filter(Boolean);
        
        if (successfulAttachments.length === 0) {
          toast({
            type: 'error',
            description: 'All file uploads failed. Please try again.',
          });
        } else if (successfulAttachments.length < files.length) {
          toast({
            type: 'error',
            description: `${files.length - successfulAttachments.length} file(s) failed to upload.`,
          });
        }
        
        setAttachments((current) => [...current, ...successfulAttachments]);
      } catch (error) {
        console.error('Error uploading files:', error);
        toast({
          type: 'error',
          description: error instanceof Error ? error.message : 'Failed to upload files',
        });
      } finally {
        setUploadQueue([]);
        if (fileInputRef.current) {
          fileInputRef.current.value = '';
        }
      }
    },
    [],
  );

  const quickActions = [
    { icon: Edit3, label: 'Write', prompt: 'Help me write ' },
    { icon: GraduationCap, label: 'Learn', prompt: 'Teach me about ' },
    { icon: Code2, label: 'Code', prompt: 'Write code for ' },
    { icon: Coffee, label: 'Life stuff', prompt: 'Give me advice on ' },
  ];

  const userInitials = session?.user?.name
    ? session.user.name
        .split(' ')
        .map((n) => n[0])
        .join('')
        .toUpperCase()
        .slice(0, 2)
    : 'U';

  const getModelName = (modelId: string) => {
    const model = chatModels.find(m => m.id === modelId);
    return model ? model.name : modelId;
  };

  return (
    <>
      <div className="flex h-dvh bg-[#faf9f6] text-gray-800 overflow-hidden">
        {/* Sidebar */}
        <div className="flex flex-col w-12 py-4 items-center gap-4 border-r border-gray-200">
          <Button 
            variant="ghost" 
            size="icon" 
            className="w-8 h-8 text-gray-600 hover:text-gray-800 hover:bg-gray-100"
          >
            <Menu className="w-5 h-5" />
          </Button>

          <Button
            variant="ghost"
            size="icon"
            className="w-8 h-8 bg-orange-500 hover:bg-orange-600 text-white rounded-full"
            onClick={() => router.push('/chat')}
          >
            <Plus className="w-4 h-4" />
          </Button>

          <Button 
            variant="ghost" 
            size="icon" 
            className={cn(
              "w-8 h-8 text-gray-600 hover:text-gray-800 hover:bg-gray-100",
              showHistory && "bg-gray-100"
            )}
            onClick={() => setShowHistory(!showHistory)}
          >
            <MessageSquare className="w-5 h-5" />
          </Button>

          <Button 
            variant="ghost" 
            size="icon" 
            className={cn(
              "w-8 h-8 text-gray-600 hover:text-gray-800 hover:bg-gray-100",
              showFolders && "bg-gray-100"
            )}
            onClick={() => setShowFolders(!showFolders)}
          >
            <Folder className="w-5 h-5" />
          </Button>

          <Button 
            variant="ghost" 
            size="icon" 
            className={cn(
              "w-8 h-8 text-gray-600 hover:text-gray-800 hover:bg-gray-100",
              showGrid && "bg-gray-100"
            )}
            onClick={() => setShowGrid(!showGrid)}
          >
            <Grid3X3 className="w-5 h-5" />
          </Button>

          <div className="flex-1" />

          {/* User Menu */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button 
                variant="ghost" 
                size="icon" 
                className="w-8 h-8 text-gray-600 hover:text-gray-800 hover:bg-gray-100"
              >
                <div className="text-xs text-gray-500 font-mono">{userInitials}</div>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" side="right" className="w-56">
              <DropdownMenuItem disabled className="font-medium">
                <User className="mr-2 h-4 w-4" />
                {session?.user?.email || 'User'}
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem className="cursor-pointer">
                <Settings className="mr-2 h-4 w-4" />
                Settings
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem 
                className="cursor-pointer text-red-600" 
                onClick={() => signOut({ redirectTo: '/' })}
              >
                <LogOut className="mr-2 h-4 w-4" />
                Sign out
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        {/* Main Content */}
        <div className="flex-1 flex flex-col overflow-hidden">
          {messages.length === 0 ? (
            /* Welcome Screen */
            <div className="flex-1 flex flex-col items-center justify-center px-8 overflow-auto">
              <div className="w-full max-w-2xl flex flex-col items-center gap-8">
                {/* Greeting */}
                <div className="text-center">
                  <h1 className="text-4xl font-serif text-gray-800 flex items-center justify-center gap-3">
                    <Sparkles className="w-8 h-8 text-orange-500" />
                    Evening, {session?.user?.name || 'there'}
                  </h1>
                </div>

                {/* Input Card */}
                <div className="w-full bg-white rounded-2xl shadow-sm border border-gray-200 p-4 focus-within:border-gray-200 focus-within:shadow-sm">
                  <div className="mb-4">
                    <Textarea
                      ref={textareaRef}
                      value={input}
                      onChange={(e) => setInput(e.target.value)}
                      onKeyDown={handleKeyDown}
                      placeholder="How can I help you today?"
                      className="chat-textarea w-full text-lg !border-none !shadow-none focus:!outline-none focus:!ring-0 focus-visible:!ring-0 focus:!border-none focus-visible:!border-none focus:!shadow-none focus-visible:!shadow-none focus:!ring-offset-0 focus-visible:!ring-offset-0 p-0 resize-none bg-transparent placeholder:text-gray-500 min-h-[60px]"
                      rows={1}
                      disabled={isReadonly}
                    />
                  </div>

                  {(attachments.length > 0 || uploadQueue.length > 0) && (
                    <div className="flex flex-row gap-2 overflow-x-scroll items-end mb-4">
                      {attachments.map((attachment) => (
                        <PreviewAttachment
                          key={attachment.url}
                          attachment={attachment}
                          onRemove={() => {
                            setAttachments(attachments.filter((a) => a.url !== attachment.url));
                          }}
                        />
                      ))}

                      {uploadQueue.map((filename) => (
                        <PreviewAttachment
                          key={filename}
                          attachment={{
                            url: '',
                            name: filename,
                            contentType: 'application/octet-stream',
                          }}
                          isUploading={true}
                        />
                      ))}
                    </div>
                  )}

                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Button 
                        variant="outline" 
                        size="icon" 
                        className="w-8 h-8 rounded-lg border-gray-300 bg-transparent"
                        onClick={() => fileInputRef.current?.click()}
                        disabled={isReadonly}
                      >
                        <Plus className="w-4 h-4" />
                      </Button>
                      <Button variant="outline" size="icon" className="w-8 h-8 rounded-lg border-gray-300 bg-transparent">
                        <SlidersHorizontal className="w-4 h-4" />
                      </Button>
                      <Button variant="outline" className="h-8 px-3 rounded-lg border-gray-300 gap-2 !bg-white hover:!bg-gray-50 search-button">
                        <Search className="w-4 h-4" />
                        Research
                      </Button>
                    </div>

                    <div className="flex items-center gap-3">
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" className="gap-2 text-gray-700 hover:bg-gray-100">
                            {getModelName(selectedModel)}
                            <ChevronDown className="w-4 h-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          {chatModels.map((model) => (
                            <DropdownMenuItem key={model.id} onClick={() => setSelectedModel(model.id)}>
                              {model.name}
                            </DropdownMenuItem>
                          ))}
                        </DropdownMenuContent>
                      </DropdownMenu>

                      <Button
                        size="icon"
                        className={cn(
                          "w-10 h-10 rounded-full",
                          status === 'submitted' 
                            ? "bg-red-500 hover:bg-red-600" 
                            : "bg-orange-500 hover:bg-orange-600"
                        )}
                        onClick={status === 'submitted' ? stop : handleSubmit}
                        disabled={(!input.trim() && attachments.length === 0) || isReadonly}
                      >
                        {status === 'submitted' ? (
                          <Square className="w-4 h-4" />
                        ) : (
                          <ArrowUp className="w-4 h-4" />
                        )}
                      </Button>
                    </div>
                  </div>
                </div>

                {/* Quick Actions */}
                <div className="flex items-center gap-3 flex-wrap">
                  {quickActions.map(({ icon: Icon, label, prompt }) => (
                    <Button
                      key={label}
                      variant="outline"
                      className="h-10 px-4 rounded-lg border-gray-300 gap-2 font-normal hover:bg-gray-50 bg-transparent"
                      onClick={() => setInput(prompt)}
                    >
                      <Icon className="w-4 h-4" />
                      {label}
                    </Button>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            /* Chat Interface */
            <div className="flex-1 flex flex-col overflow-hidden">
              {/* Chat header with actions */}
              <div className="flex items-center justify-between p-4 border-b border-gray-200">
                <h2 className="text-lg font-semibold">Chat</h2>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" size="icon" className="h-8 w-8">
                      <MoreHorizontal className="h-4 w-4" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem 
                      className="text-red-600 cursor-pointer"
                      onClick={async () => {
                        if (confirm('Are you sure you want to delete this chat?')) {
                          try {
                            const response = await fetch(`/api/chat?id=${id}`, {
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
                      Delete Chat
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
              <div className="flex-1 overflow-y-auto">
                <Messages
                  chatId={id}
                  status={status}
                  votes={votes}
                  messages={messages}
                  setMessages={setMessages}
                  regenerate={regenerate}
                  isReadonly={isReadonly}
                  isArtifactVisible={isArtifactVisible}
                />
              </div>

              {/* Chat Input - NO border-t class */}
              <div className="p-3 flex-shrink-0">
                <div className="max-w-2xl mx-auto">
                  <div className="bg-white rounded-2xl shadow-sm border border-gray-200 p-3 focus-within:border-gray-200 focus-within:shadow-sm">
                    {(attachments.length > 0 || uploadQueue.length > 0) && (
                      <div className="flex flex-row gap-2 overflow-x-scroll items-end mb-2">
                        {attachments.map((attachment) => (
                          <PreviewAttachment
                            key={attachment.url}
                            attachment={attachment}
                            onRemove={() => {
                              setAttachments(attachments.filter((a) => a.url !== attachment.url));
                            }}
                          />
                        ))}

                        {uploadQueue.map((filename) => (
                          <PreviewAttachment
                            key={filename}
                            attachment={{
                              url: '',
                              name: filename,
                              contentType: 'application/octet-stream',
                            }}
                            isUploading={true}
                          />
                        ))}
                      </div>
                    )}

                    <div className="mb-4">
                      <Textarea
                        ref={textareaRef}
                        value={input}
                        onChange={(e) => setInput(e.target.value)}
                        onKeyDown={handleKeyDown}
                        placeholder="How can I help you today?"
                        className="chat-textarea flex-1 text-lg !border-none !shadow-none focus:!outline-none focus:!ring-0 focus-visible:!ring-0 focus:!border-none focus-visible:!border-none focus:!shadow-none focus-visible:!shadow-none focus:!ring-offset-0 focus-visible:!ring-offset-0 p-0 resize-none bg-transparent placeholder:text-gray-500 min-h-[50px] max-h-[200px]"
                        rows={1}
                        disabled={isReadonly}
                      />
                    </div>

                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Button 
                          variant="outline" 
                          size="icon" 
                          className="w-8 h-8 rounded-lg border-gray-300 bg-transparent"
                          onClick={() => fileInputRef.current?.click()}
                          disabled={isReadonly}
                        >
                          <Plus className="w-4 h-4" />
                        </Button>
                        <Button variant="outline" size="icon" className="w-8 h-8 rounded-lg border-gray-300 bg-transparent">
                          <SlidersHorizontal className="w-4 h-4" />
                        </Button>
                        <Button variant="outline" className="h-8 px-3 rounded-lg border-gray-300 gap-2 !bg-white hover:!bg-gray-50 search-button">
                          <Search className="w-4 h-4" />
                          Research
                        </Button>
                      </div>

                      <div className="flex items-center gap-3">
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" className="gap-2 text-gray-700 hover:bg-gray-100">
                              {getModelName(selectedModel)}
                              <ChevronDown className="w-4 h-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            {chatModels.map((model) => (
                              <DropdownMenuItem key={model.id} onClick={() => setSelectedModel(model.id)}>
                                {model.name}
                              </DropdownMenuItem>
                            ))}
                          </DropdownMenuContent>
                        </DropdownMenu>

                        <Button
                          onClick={status === 'submitted' ? stop : handleSubmit}
                          disabled={(!input.trim() && attachments.length === 0) || isReadonly}
                          size="icon"
                          className={cn(
                            "w-10 h-10 rounded-full flex-shrink-0",
                            status === 'submitted' 
                              ? "bg-red-500 hover:bg-red-600" 
                              : "bg-orange-500 hover:bg-orange-600"
                          )}
                        >
                          {status === 'submitted' ? (
                            <Square className="w-4 h-4" />
                          ) : (
                            <ArrowUp className="w-4 h-4" />
                          )}
                        </Button>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* History Sidebar */}
        <AnimatePresence>
          {showHistory && (
            <>
              <motion.div
                initial={{ x: '-100%' }}
                animate={{ x: 0 }}
                exit={{ x: '-100%' }}
                transition={{ type: 'spring', damping: 20 }}
                className="fixed left-0 top-0 h-full w-80 bg-white dark:bg-zinc-950 border-r border-gray-200 dark:border-zinc-800 z-50 overflow-hidden"
              >
                <div className="flex items-center justify-between p-4 border-b border-gray-200 dark:border-zinc-800">
                  <h2 className="font-semibold">Chat History</h2>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8"
                    onClick={() => setShowHistory(false)}
                  >
                    <X className="h-4 w-4" />
                  </Button>
                </div>
                <div className="overflow-y-auto h-[calc(100%-64px)]">
                  <SidebarHistory user={session?.user} />
                </div>
              </motion.div>
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 0.3 }}
                exit={{ opacity: 0 }}
                className="fixed inset-0 bg-black z-40"
                onClick={() => setShowHistory(false)}
              />
            </>
          )}
        </AnimatePresence>

        {/* Hidden file input */}
        <input
          ref={fileInputRef}
          type="file"
          className="hidden"
          onChange={handleFileChange}
          multiple
          accept="image/*,application/pdf"
        />
      </div>

      <Artifact
        chatId={id}
        input={input}
        setInput={setInput}
        status={status}
        stop={stop}
        attachments={attachments}
        setAttachments={setAttachments}
        sendMessage={sendMessage}
        messages={messages}
        setMessages={setMessages}
        regenerate={regenerate}
        votes={votes}
        isReadonly={isReadonly}
        selectedVisibilityType={visibilityType}
      />
    </>
  );
}