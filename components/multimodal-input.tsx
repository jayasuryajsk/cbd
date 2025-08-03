'use client';

import type { UIMessage } from 'ai';
import cx from 'classnames';
import type React from 'react';
import {
  useRef,
  useEffect,
  useState,
  useCallback,
  type Dispatch,
  type SetStateAction,
  type ChangeEvent,
  memo,
} from 'react';
import { toast } from 'sonner';
import { useLocalStorage, useWindowSize } from 'usehooks-ts';

import { ArrowUpIcon, PaperclipIcon, StopIcon } from './icons';
import { PreviewAttachment } from './preview-attachment';
import { Button } from './ui/button';
import { Textarea } from './ui/textarea';
import equal from 'fast-deep-equal';
import type { UseChatHelpers } from '@ai-sdk/react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowDown } from 'lucide-react';
import { useScrollToBottom } from '@/hooks/use-scroll-to-bottom';
import type { VisibilityType } from './visibility-selector';
import type { Attachment, ChatMessage } from '@/lib/types';

function PureMultimodalInput({
  chatId,
  input,
  setInput,
  status,
  stop,
  attachments,
  setAttachments,
  messages,
  setMessages,
  sendMessage,
  className,
  selectedVisibilityType,
  initialChatModel,
}: {
  chatId: string;
  input: string;
  setInput: Dispatch<SetStateAction<string>>;
  status: UseChatHelpers<ChatMessage>['status'];
  stop: () => void;
  attachments: Array<Attachment>;
  setAttachments: Dispatch<SetStateAction<Array<Attachment>>>;
  messages: Array<UIMessage>;
  setMessages: UseChatHelpers<ChatMessage>['setMessages'];
  sendMessage: UseChatHelpers<ChatMessage>['sendMessage'];
  className?: string;
  selectedVisibilityType: VisibilityType;
  initialChatModel?: string;
}) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const { width } = useWindowSize();

  useEffect(() => {
    if (textareaRef.current) {
      adjustHeight();
    }
  }, []);

  const adjustHeight = () => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = `${textareaRef.current.scrollHeight + 2}px`;
    }
  };

  const [localStorageInput, setLocalStorageInput] = useLocalStorage(
    'input',
    '',
  );

  useEffect(() => {
    if (textareaRef.current) {
      const domValue = textareaRef.current.value;
      const finalValue = domValue || localStorageInput || '';
      setInput(finalValue);
      adjustHeight();
    } else if (inputRef.current) {
      const domValue = inputRef.current.value;
      const finalValue = domValue || localStorageInput || '';
      setInput(finalValue);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    setLocalStorageInput(input);
  }, [input, setLocalStorageInput]);

  useEffect(() => {
    if (width && width > 768) {
      textareaRef.current?.focus();
      inputRef.current?.focus();
    }
  }, [width]);

  const handleInput = (
    event: React.ChangeEvent<HTMLTextAreaElement | HTMLInputElement>,
  ) => {
    setInput(event.target.value);
    if (textareaRef.current) {
      adjustHeight();
    }
  };

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploadQueue, setUploadQueue] = useState<Array<string>>([]);

  const submitForm = useCallback(() => {
    if (input.trim().length === 0) {
      return;
    }

    sendMessage({
      role: 'user',
      parts: [
        { type: 'text', text: input },
        ...attachments.map((attachment) => ({
          type: 'file' as const,
          mediaType: attachment.contentType,
          url: attachment.url,
        })),
      ],
    });

    setInput('');
    setAttachments([]);
    setLocalStorageInput('');

    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
    }

    if (width && width > 768) {
      textareaRef.current?.focus();
      inputRef.current?.focus();
    }
  }, [
    input,
    attachments,
    sendMessage,
    setInput,
    setAttachments,
    setLocalStorageInput,
    width,
  ]);

  const uploadFile = async (file: File) => {
    const formData = new FormData();
    formData.append('file', file);

    try {
      const response = await fetch('/api/files/upload', {
        method: 'POST',
        body: formData,
      });

      if (response.ok) {
        const data = await response.json();
        const { url, pathname, contentType } = data;

        return {
          url,
          name: pathname,
          contentType: contentType,
        };
      }
      const { error } = await response.json();
      toast.error(error);
    } catch (error) {
      toast.error('Failed to upload file, please try again!');
    }
  };

  const handleFileChange = useCallback(
    async (event: ChangeEvent<HTMLInputElement>) => {
      const files = Array.from(event.target.files || []);

      setUploadQueue(files.map((file) => file.name));

      try {
        const uploadPromises = files.map((file) => uploadFile(file));
        const uploadedAttachments = await Promise.all(uploadPromises);
        const successfullyUploadedAttachments = uploadedAttachments.filter(
          (attachment) => attachment !== undefined,
        );

        setAttachments((currentAttachments) => [
          ...currentAttachments,
          ...successfullyUploadedAttachments,
        ]);
      } catch (error) {
        console.error('Error uploading files!', error);
      } finally {
        setUploadQueue([]);
      }
    },
    [setAttachments],
  );

  const { isAtBottom, scrollToBottom } = useScrollToBottom();

  useEffect(() => {
    if (status === 'submitted') {
      scrollToBottom();
    }
  }, [status, scrollToBottom]);

  // Empty state - exact copy of the HTML design
  if (messages.length === 0) {
    return (
      <>
        <div className="flex items-center justify-between">
          <input 
            ref={inputRef}
            type="text" 
            className="flex-1 bg-transparent outline-none text-[#6d6a62] dark:text-gray-400 text-base placeholder-[#6d6a62] dark:placeholder-gray-500 font-normal" 
            placeholder="How can I help you today?"
            value={input}
            onChange={handleInput}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && !event.shiftKey) {
                event.preventDefault();
                if (status !== 'ready') {
                  toast.error('Please wait for the model to finish its response!');
                } else {
                  submitForm();
                }
              }
            }}
          />
          <div className="flex items-center ml-4">
            <span className="text-[#3d3326] dark:text-gray-300 text-sm font-normal mr-2">{initialChatModel || 'Claude Opus 4'}</span>
            <button 
              onClick={(e) => {
                e.preventDefault();
                if (status === 'submitted') {
                  stop();
                  setMessages((messages) => messages);
                } else {
                  submitForm();
                }
              }}
              disabled={input.length === 0 || uploadQueue.length > 0}
              className="w-7 h-7 rounded-md bg-[#eacfc3] dark:bg-[#d28a6a] flex items-center justify-center hover:bg-[#e2c0b1] dark:hover:bg-[#c27d5e] transition-all duration-200 disabled:bg-[#eceae4] dark:disabled:bg-zinc-800 disabled:cursor-not-allowed"
            >
              {status === 'submitted' ? (
                <StopIcon size={14} />
              ) : (
                <ArrowUpIcon size={14} />
              )}
            </button>
          </div>
        </div>
        <div className="flex items-center mt-4">
          <button 
            onClick={(e) => { e.preventDefault(); fileInputRef.current?.click(); }}
            className="w-8 h-8 rounded-md border border-[#eceae4] dark:border-zinc-700 flex items-center justify-center mr-2 bg-white dark:bg-zinc-900 hover:bg-[#f3ede7] dark:hover:bg-zinc-800 transition-all duration-200"
          >
            <span className="text-[#bdb8ad]">+</span>
          </button>
          <button className="w-8 h-8 rounded-md border border-[#eceae4] dark:border-zinc-700 flex items-center justify-center mr-2 bg-white dark:bg-zinc-900 hover:bg-[#f3ede7] dark:hover:bg-zinc-800">
            <span className="text-[#bdb8ad]">⚙</span>
          </button>
          <button className="flex items-center px-3 h-8 rounded-md border border-[#eceae4] dark:border-zinc-700 !bg-white dark:!bg-zinc-900 hover:!bg-[#f3ede7] dark:hover:!bg-zinc-800 transition-all duration-200">
            <span className="text-[#bdb8ad] mr-2">🔍</span>
            <span className="text-[#3d3326] dark:text-gray-300 text-sm font-normal">Research</span>
          </button>
        </div>
        
        <input
          type="file"
          className="hidden"
          ref={fileInputRef}
          multiple
          onChange={handleFileChange}
          tabIndex={-1}
        />
        
        {(attachments.length > 0 || uploadQueue.length > 0) && (
          <div className="flex flex-row gap-2 overflow-x-scroll items-end mt-4">
            {attachments.map((attachment) => (
              <PreviewAttachment key={attachment.url} attachment={attachment} />
            ))}
            {uploadQueue.map((filename) => (
              <PreviewAttachment
                key={filename}
                attachment={{
                  url: '',
                  name: filename,
                  contentType: '',
                }}
                isUploading={true}
              />
            ))}
          </div>
        )}
      </>
    );
  }

  // Regular chat mode with messages
  return (
    <div className="relative w-full flex flex-col gap-4 focus:outline-none focus-within:outline-none group transition-all duration-200">
      <AnimatePresence>
        {!isAtBottom && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 10 }}
            transition={{ type: 'spring', stiffness: 300, damping: 20 }}
            className="absolute left-1/2 bottom-28 -translate-x-1/2 z-50"
          >
            <Button
              data-testid="scroll-to-bottom-button"
              className="rounded-full"
              size="icon"
              variant="outline"
              onClick={(event) => {
                event.preventDefault();
                scrollToBottom();
              }}
            >
              <ArrowDown />
            </Button>
          </motion.div>
        )}
      </AnimatePresence>

      <input
        type="file"
        className="fixed -top-4 -left-4 size-0.5 opacity-0 pointer-events-none"
        ref={fileInputRef}
        multiple
        onChange={handleFileChange}
        tabIndex={-1}
      />

      {(attachments.length > 0 || uploadQueue.length > 0) && (
        <div
          data-testid="attachments-preview"
          className="flex flex-row gap-2 overflow-x-scroll items-end"
        >
          {attachments.map((attachment) => (
            <PreviewAttachment key={attachment.url} attachment={attachment} />
          ))}

          {uploadQueue.map((filename) => (
            <PreviewAttachment
              key={filename}
              attachment={{
                url: '',
                name: filename,
                contentType: '',
              }}
              isUploading={true}
            />
          ))}
        </div>
      )}

      <Textarea
        data-testid="multimodal-input"
        ref={textareaRef}
        placeholder="Message..."
        value={input}
        onChange={handleInput}
        className={cx(
          'min-h-[56px] max-h-[calc(75dvh)] overflow-hidden resize-none rounded-2xl !text-base leading-relaxed focus:!outline-none focus-visible:!outline-none focus:!ring-0 focus-visible:!ring-0 focus:!ring-offset-0 focus-visible:!ring-offset-0 focus:!border-transparent focus-visible:!border-transparent placeholder:text-gray-500 dark:placeholder:text-gray-400',
          'pb-10 bg-muted',
          className,
        )}
        rows={2}
        autoFocus
        onKeyDown={(event) => {
          if (
            event.key === 'Enter' &&
            !event.shiftKey &&
            !event.nativeEvent.isComposing
          ) {
            event.preventDefault();

            if (status !== 'ready') {
              toast.error('Please wait for the model to finish its response!');
            } else {
              submitForm();
            }
          }
        }}
      />

      <div className="absolute bottom-2 left-2">
        <AttachmentsButton fileInputRef={fileInputRef} status={status} />
      </div>
      <div className="absolute bottom-2 right-2">
        {status === 'submitted' ? (
          <StopButton stop={stop} setMessages={setMessages} />
        ) : (
          <SendButton
            input={input}
            submitForm={submitForm}
            uploadQueue={uploadQueue}
          />
        )}
      </div>
    </div>
  );
}

export const MultimodalInput = memo(
  PureMultimodalInput,
  (prevProps, nextProps) => {
    if (prevProps.input !== nextProps.input) return false;
    if (prevProps.status !== nextProps.status) return false;
    if (!equal(prevProps.attachments, nextProps.attachments)) return false;
    if (prevProps.selectedVisibilityType !== nextProps.selectedVisibilityType)
      return false;

    return true;
  },
);

function PureAttachmentsButton({
  fileInputRef,
  status,
}: {
  fileInputRef: React.MutableRefObject<HTMLInputElement | null>;
  status: UseChatHelpers<ChatMessage>['status'];
}) {
  return (
    <Button
      data-testid="attachments-button"
      className="rounded-lg p-2.5 h-9 w-9 hover:bg-gray-100 dark:hover:bg-zinc-800 transition-all duration-200 flex items-center justify-center"
      onClick={(event) => {
        event.preventDefault();
        fileInputRef.current?.click();
      }}
      disabled={status !== 'ready'}
      variant="ghost"
    >
      <PaperclipIcon size={16} />
    </Button>
  );
}

const AttachmentsButton = memo(PureAttachmentsButton);

function PureStopButton({
  stop,
  setMessages,
}: {
  stop: () => void;
  setMessages: UseChatHelpers<ChatMessage>['setMessages'];
}) {
  return (
    <Button
      data-testid="stop-button"
      className="rounded-lg p-2.5 h-9 w-9 bg-red-500 hover:bg-red-600 dark:bg-red-500 dark:hover:bg-red-600 transition-all duration-200 flex items-center justify-center"
      onClick={(event) => {
        event.preventDefault();
        stop();
        setMessages((messages) => messages);
      }}
    >
      <StopIcon size={16} />
    </Button>
  );
}

const StopButton = memo(PureStopButton);

function PureSendButton({
  submitForm,
  input,
  uploadQueue,
}: {
  submitForm: () => void;
  input: string;
  uploadQueue: Array<string>;
}) {
  const isDisabled = input.length === 0 || uploadQueue.length > 0;
  
  return (
    <Button
      data-testid="send-button"
      className={cx(
        "rounded-lg p-2.5 h-9 w-9 transition-all duration-200 flex items-center justify-center",
        isDisabled 
          ? "bg-gray-100 dark:bg-zinc-800" 
          : "bg-blue-500 hover:bg-blue-600 dark:bg-blue-500 dark:hover:bg-blue-600"
      )}
      onClick={(event) => {
        event.preventDefault();
        submitForm();
      }}
      disabled={isDisabled}
    >
      <ArrowUpIcon size={16} />
    </Button>
  );
}

const SendButton = memo(PureSendButton, (prevProps, nextProps) => {
  if (prevProps.uploadQueue.length !== nextProps.uploadQueue.length)
    return false;
  if (prevProps.input !== nextProps.input) return false;
  return true;
});