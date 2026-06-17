export type ChatRole = 'user' | 'assistant' | 'system';

export interface ChatMessage {
  id: string; // Unique identifier for the message
  role: ChatRole;
  content: string;
  timestamp: string; // ISO String
}

export interface ChatSession {
  id: string;
  title: string;
  createdAt: string; // ISO String
  updatedAt: string; // ISO String
  messages: ChatMessage[];
}
