export enum Role {
  USER = 'user',
  MODEL = 'model',
}

export interface Attachment {
  mimeType: string;
  data: string; // Base64 encoded data or raw text for code files
  type: 'image' | 'text' | 'pdf'; // Helper to distinguish processing
  fileName?: string;
}

export interface Message {
  id: string;
  role: Role;
  text: string;
  isStreaming?: boolean;
  isError?: boolean;
  attachments?: Attachment[];
  generatedImages?: string[]; // Array of base64 strings
  timestamp: number;
}

export interface ChatSession {
  id: string;
  title: string;
  messages: Message[];
  model: string;
  mode: AppMode;
  updatedAt: number;
}

export enum ModelType {
  FLASH = 'gemini-3-flash-preview',
  PRO = 'gemini-3-pro-preview',
  FLASH_LITE = 'gemini-flash-lite-latest',
}

export enum AppMode {
  CHAT = 'chat',
  SEARCH = 'search',
  STUDY = 'study',
  IMAGE = 'image',
}

export interface UserProfile {
  username: string;
  email: string;
}

export const MODELS = [
  { id: ModelType.FLASH, name: 'JARVIS Flash', description: 'Fast and versatile' },
  { id: ModelType.PRO, name: 'JARVIS Pro', description: 'High intelligence' },
  { id: ModelType.FLASH_LITE, name: 'JARVIS Lite', description: 'Cost effective' },
];