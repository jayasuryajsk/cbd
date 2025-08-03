'use client';

import { DefaultChatTransport } from 'ai';
import { useChat } from '@ai-sdk/react';
import { useEffect, useState } from 'react';
import useSWR, { useSWRConfig } from 'swr';
import { ChatHeader } from '@/components/chat-header';
import type { Vote } from '@/lib/db/schema';
import { fetcher, fetchWithErrorHandlers, generateUUID } from '@/lib/utils';
import { Artifact } from './artifact';
import { MultimodalInput } from './multimodal-input';
import { Messages } from './messages';
import type { VisibilityType } from './visibility-selector';
import { useArtifactSelector } from '@/hooks/use-artifact';
import { unstable_serialize } from 'swr/infinite';
import { getChatHistoryPaginationKey } from './sidebar-history';
import { toast } from './toast';
import type { Session } from 'next-auth';
import { useSearchParams } from 'next/navigation';
import { useChatVisibility } from '@/hooks/use-chat-visibility';
import { useAutoResume } from '@/hooks/use-auto-resume';
import { ChatSDKError } from '@/lib/errors';
import type { Attachment, ChatMessage } from '@/lib/types';
import { useDataStream } from './data-stream-provider';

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
            selectedChatModel: initialChatModel,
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
  const isArtifactVisible = useArtifactSelector((state) => state.isVisible);

  useAutoResume({
    autoResume,
    initialMessages,
    resumeStream,
    setMessages,
  });

  return (
    <>
      <div className="flex flex-col min-w-0 h-dvh bg-[#f8f7f3] dark:bg-zinc-950">
        <ChatHeader
          chatId={id}
          selectedModelId={initialChatModel}
          selectedVisibilityType={initialVisibilityType}
          isReadonly={isReadonly}
          session={session}
        />

        {messages.length === 0 ? (
          <div className="flex flex-col items-center justify-center flex-1">
            <div className="flex flex-col items-center -mt-16">
              <div className="flex items-center mb-6">
                <span className="text-2xl mr-2" style={{ color: '#d28a6a' }}>✴</span>
                <span className="text-[#3d3326] dark:text-gray-200 text-4xl font-normal">Evening, {session?.user?.name || 'there'}</span>
              </div>
              
              <div className="bg-white dark:bg-zinc-900 rounded-2xl shadow-md px-8 py-6 flex flex-col w-[600px] max-w-full mb-4">
                {!isReadonly && (
                  <MultimodalInput
                    chatId={id}
                    input={input}
                    setInput={setInput}
                    status={status}
                    stop={stop}
                    attachments={attachments}
                    setAttachments={setAttachments}
                    messages={messages}
                    setMessages={setMessages}
                    sendMessage={sendMessage}
                    selectedVisibilityType={visibilityType}
                    initialChatModel={initialChatModel}
                  />
                )}
              </div>
              
              <div className="flex space-x-3 mt-2">
                <button className="flex items-center px-4 py-2 rounded-md border border-[#eceae4] dark:border-zinc-800 bg-white dark:bg-zinc-900 hover:bg-[#f3ede7] dark:hover:bg-zinc-800 text-[#3d3326] dark:text-gray-200 text-sm font-normal transition-all duration-200 hover:scale-105">
                  <span className="mr-2 text-[#bdb8ad]">✏️</span>
                  Write
                </button>
                <button className="flex items-center px-4 py-2 rounded-md border border-[#eceae4] dark:border-zinc-800 bg-white dark:bg-zinc-900 hover:bg-[#f3ede7] dark:hover:bg-zinc-800 text-[#3d3326] dark:text-gray-200 text-sm font-normal transition-all duration-200 hover:scale-105">
                  <span className="mr-2 text-[#bdb8ad]">🎓</span>
                  Learn
                </button>
                <button className="flex items-center px-4 py-2 rounded-md border border-[#eceae4] dark:border-zinc-800 bg-white dark:bg-zinc-900 hover:bg-[#f3ede7] dark:hover:bg-zinc-800 text-[#3d3326] dark:text-gray-200 text-sm font-normal transition-all duration-200 hover:scale-105">
                  <span className="mr-2 text-[#bdb8ad]">💻</span>
                  Code
                </button>
                <button className="flex items-center px-4 py-2 rounded-md border border-[#eceae4] dark:border-zinc-800 bg-white dark:bg-zinc-900 hover:bg-[#f3ede7] dark:hover:bg-zinc-800 text-[#3d3326] dark:text-gray-200 text-sm font-normal transition-all duration-200 hover:scale-105">
                  <span className="mr-2 text-[#bdb8ad]">👥</span>
                  Life stuff
                </button>
              </div>
            </div>
          </div>
        ) : (
          <>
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
            <div className="bg-[#f8f7f3] dark:bg-zinc-950 pb-6">
              <form className="flex mx-auto px-4 gap-2 w-full md:max-w-3xl">
                {!isReadonly && (
                  <MultimodalInput
                    chatId={id}
                    input={input}
                    setInput={setInput}
                    status={status}
                    stop={stop}
                    attachments={attachments}
                    setAttachments={setAttachments}
                    messages={messages}
                    setMessages={setMessages}
                    sendMessage={sendMessage}
                    selectedVisibilityType={visibilityType}
                  />
                )}
              </form>
            </div>
          </>
        )}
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