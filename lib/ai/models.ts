export const DEFAULT_CHAT_MODEL: string = 'gpt-4o-mini';

export interface ChatModel {
  id: string;
  name: string;
  description: string;
}

export const chatModels: Array<ChatModel> = [
  {
    id: 'gpt-4o-mini',
    name: 'GPT-4o mini',
    description: 'Fast and efficient OpenAI model',
  },
  {
    id: 'gpt-4o',
    name: 'GPT-4o',
    description: 'Powerful OpenAI model with vision capabilities',
  },
  {
    id: 'gpt-4-turbo',
    name: 'GPT-4 Turbo',
    description: 'Advanced OpenAI model for complex tasks',
  },
  {
    id: 'chat-model',
    name: 'Chat model',
    description: 'Primary model for all-purpose chat',
  },
  {
    id: 'chat-model-reasoning',
    name: 'Reasoning model',
    description: 'Uses advanced reasoning',
  },
];
