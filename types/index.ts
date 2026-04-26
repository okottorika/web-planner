export interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  isPlan?: boolean;
}

export interface Annotation {
  id: string;
  messageId: string;
  selectedText: string;
  text: string;
  startOffset: number;
  endOffset: number;
  color: string;
}

export interface QuestionStep {
  id: string;
  title: string;
  options: QuestionOption[];
}

export interface QuestionOption {
  id: string;
  label: string;
  description?: string;
}

export interface QuestionFlow {
  id: string;
  steps: QuestionStep[];
}

export interface AppSettings {
  apiKey: string;
  model: string;
  systemPrompt: string;
}