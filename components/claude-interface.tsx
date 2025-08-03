'use client';

import type React from 'react';
import { useState, useRef, useEffect } from 'react';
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
} from 'lucide-react';

interface Message {
  id: string;
  content: string;
  role: 'user' | 'assistant';
  timestamp: Date;
}

export default function ClaudeInterface() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputValue, setInputValue] = useState('');
  const [selectedModel, setSelectedModel] = useState('Claude Opus 4');
  const [isLoading, setIsLoading] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const models = ['Claude Opus 4', 'Claude Sonnet 3.5', 'Claude Haiku 3'];

  const sendMessage = async () => {
    if (!inputValue.trim()) return;

    const userMessage: Message = {
      id: Date.now().toString(),
      content: inputValue.trim(),
      role: 'user',
      timestamp: new Date(),
    };

    setMessages((prev) => [...prev, userMessage]);
    setInputValue('');
    setIsLoading(true);

    // Simulate AI response
    setTimeout(() => {
      const assistantMessage: Message = {
        id: (Date.now() + 1).toString(),
        content: "I'm Claude, an AI assistant. I'd be happy to help you with that!",
        role: 'assistant',
        timestamp: new Date(),
      };
      setMessages((prev) => [...prev, assistantMessage]);
      setIsLoading(false);
    }, 1500);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  const quickActions = [
    { icon: Edit3, label: 'Write', prompt: 'Help me write ' },
    { icon: GraduationCap, label: 'Learn', prompt: 'Teach me about ' },
    { icon: Code2, label: 'Code', prompt: 'Write code for ' },
    { icon: Coffee, label: 'Life stuff', prompt: 'Give me advice on ' },
  ];

  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = Math.min(textareaRef.current.scrollHeight, 200) + 'px';
    }
  }, [inputValue]);

  const hasMessages = messages.length > 0;

  return (
    <div className="flex h-screen bg-[#faf9f6] text-gray-800">
      {/* Sidebar */}
      <div className="flex flex-col w-12 py-4 items-center gap-4 border-r border-gray-200">
        <Button variant="ghost" size="icon" className="w-8 h-8 text-gray-600 hover:text-gray-800 hover:bg-gray-100">
          <Menu className="w-5 h-5" />
        </Button>

        <Button
          variant="ghost"
          size="icon"
          className="w-8 h-8 bg-orange-500 hover:bg-orange-600 text-white rounded-full"
          onClick={() => {
            setMessages([]);
            setInputValue('');
          }}
        >
          <Plus className="w-4 h-4" />
        </Button>

        <Button variant="ghost" size="icon" className="w-8 h-8 text-gray-600 hover:text-gray-800 hover:bg-gray-100">
          <MessageSquare className="w-5 h-5" />
        </Button>

        <Button variant="ghost" size="icon" className="w-8 h-8 text-gray-600 hover:text-gray-800 hover:bg-gray-100">
          <Folder className="w-5 h-5" />
        </Button>

        <Button variant="ghost" size="icon" className="w-8 h-8 text-gray-600 hover:text-gray-800 hover:bg-gray-100">
          <Grid3X3 className="w-5 h-5" />
        </Button>

        <div className="flex-1" />

        <div className="text-xs text-gray-500 font-mono">JS</div>
      </div>

      {/* Main Content */}
      <div className="flex-1 flex flex-col">
        {!hasMessages ? (
          /* Welcome Screen */
          <div className="flex-1 flex flex-col items-center justify-center px-8">
            <div className="w-full max-w-2xl flex flex-col items-center gap-8">
              {/* Greeting */}
              <div className="text-center">
                <h1 className="text-4xl font-serif text-gray-800 flex items-center justify-center gap-3">
                  <Sparkles className="w-8 h-8 text-orange-500" />
                  Evening, Jaya Surya
                </h1>
              </div>

              {/* Input Card */}
              <div className="w-full bg-white rounded-2xl shadow-sm border border-gray-200 p-4">
                <div className="mb-4">
                  <Textarea
                    ref={textareaRef}
                    value={inputValue}
                    onChange={(e) => setInputValue(e.target.value)}
                    onKeyDown={handleKeyDown}
                    placeholder="How can I help you today?"
                    className="w-full text-lg border-none shadow-none focus-visible:ring-0 p-0 resize-none bg-transparent placeholder:text-gray-500 min-h-[60px]"
                    rows={1}
                  />
                </div>

                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Button variant="outline" size="icon" className="w-8 h-8 rounded-lg border-gray-300 bg-transparent">
                      <Plus className="w-4 h-4" />
                    </Button>
                    <Button variant="outline" size="icon" className="w-8 h-8 rounded-lg border-gray-300 bg-transparent">
                      <SlidersHorizontal className="w-4 h-4" />
                    </Button>
                    <Button variant="outline" className="h-8 px-3 rounded-lg border-gray-300 gap-2 bg-transparent">
                      <Search className="w-4 h-4" />
                      Research
                    </Button>
                  </div>

                  <div className="flex items-center gap-3">
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" className="gap-2 text-gray-700 hover:bg-gray-100">
                          {selectedModel}
                          <ChevronDown className="w-4 h-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        {models.map((model) => (
                          <DropdownMenuItem key={model} onClick={() => setSelectedModel(model)}>
                            {model}
                          </DropdownMenuItem>
                        ))}
                      </DropdownMenuContent>
                    </DropdownMenu>

                    <Button
                      size="icon"
                      className="w-10 h-10 rounded-full bg-orange-500 hover:bg-orange-600"
                      onClick={sendMessage}
                      disabled={!inputValue.trim() || isLoading}
                    >
                      <ArrowUp className="w-5 h-5 text-white" />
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
                    onClick={() => setInputValue(prompt)}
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
          <div className="flex-1 flex flex-col">
            <div className="flex-1 overflow-y-auto p-8">
              <div className="max-w-3xl mx-auto space-y-6">
                {messages.map((message) => (
                  <div key={message.id} className="flex gap-4">
                    <div className="flex-shrink-0">
                      {message.role === 'user' ? (
                        <div className="w-8 h-8 rounded-full bg-gray-700 flex items-center justify-center text-xs text-white">
                          JS
                        </div>
                      ) : (
                        <div className="w-8 h-8 rounded-full bg-orange-500 flex items-center justify-center">
                          <Sparkles className="w-4 h-4 text-white" />
                        </div>
                      )}
                    </div>
                    <div className="flex-1 space-y-2">
                      <div className="prose prose-sm max-w-none text-gray-800">{message.content}</div>
                    </div>
                  </div>
                ))}
                {isLoading && (
                  <div className="flex gap-4">
                    <div className="w-8 h-8 rounded-full bg-orange-500 flex items-center justify-center">
                      <Sparkles className="w-4 h-4 text-white" />
                    </div>
                    <div className="flex-1">
                      <div className="flex items-center gap-1">
                        <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce"></div>
                        <div
                          className="w-2 h-2 bg-gray-400 rounded-full animate-bounce"
                          style={{ animationDelay: '0.1s' }}
                        ></div>
                        <div
                          className="w-2 h-2 bg-gray-400 rounded-full animate-bounce"
                          style={{ animationDelay: '0.2s' }}
                        ></div>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Chat Input */}
            <div className="border-t border-gray-200 p-6">
              <div className="max-w-3xl mx-auto">
                <div className="bg-white rounded-2xl shadow-sm border border-gray-200 p-4">
                  <div className="flex items-end gap-3">
                    <Textarea
                      ref={textareaRef}
                      value={inputValue}
                      onChange={(e) => setInputValue(e.target.value)}
                      onKeyDown={handleKeyDown}
                      placeholder="Type your message..."
                      className="flex-1 border-none shadow-none focus-visible:ring-0 p-0 resize-none bg-transparent min-h-[40px] max-h-[200px]"
                      rows={1}
                    />
                    <Button
                      onClick={sendMessage}
                      disabled={!inputValue.trim() || isLoading}
                      size="icon"
                      className="w-10 h-10 rounded-full bg-orange-500 hover:bg-orange-600 flex-shrink-0"
                    >
                      <ArrowUp className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}