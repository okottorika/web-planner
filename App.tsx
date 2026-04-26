import { useState, useCallback, useRef, useEffect } from 'react';
import { Send } from 'lucide-react';
import TopNav from './components/TopNav';
import ChatMessage from './components/ChatMessage';
import ChatInput from './components/ChatInput';
import QuestionCard from './components/QuestionCard';
import SettingsModal from './components/SettingsModal';
import { Message, Annotation, QuestionFlow, AppSettings } from './types';
import { DEFAULT_SYSTEM_PROMPT, STORAGE_KEYS, QUESTION_PARSE_PATTERN } from './utils/constants';
import { streamGroqChat } from './utils/api';

function loadSettings(): AppSettings {
  try {
    return {
      apiKey: localStorage.getItem(STORAGE_KEYS.API_KEY) || '',
      systemPrompt: localStorage.getItem(STORAGE_KEYS.SYSTEM_PROMPT) || DEFAULT_SYSTEM_PROMPT,
      model: localStorage.getItem(STORAGE_KEYS.MODEL) || 'llama-3.3-70b-versatile',
    };
  } catch {
    return { apiKey: '', systemPrompt: DEFAULT_SYSTEM_PROMPT, model: 'llama-3.3-70b-versatile' };
  }
}

function saveSettingsToStorage(settings: AppSettings) {
  try {
    localStorage.setItem(STORAGE_KEYS.API_KEY, settings.apiKey);
    localStorage.setItem(STORAGE_KEYS.SYSTEM_PROMPT, settings.systemPrompt);
    localStorage.setItem(STORAGE_KEYS.MODEL, settings.model);
  } catch {}
}

function splitQuestionsByHeaders(rawQuestions: any[]): any[] {
  const result: any[] = [];
  for (const q of rawQuestions) {
    if (!q.title) { result.push(q); continue; }
    const stepPattern = /(?:Step\s*\d+[:.]\s*|\d+[.)]\s+)/gi;
    const matches = [...q.title.matchAll(stepPattern)];
    if (matches.length <= 1) { result.push(q); continue; }
    const parts: { text: string }[] = [];
    let lastIndex = 0;
    for (let i = 0; i < matches.length; i++) {
      const match = matches[i];
      if (i > 0) {
        const text = q.title.slice(lastIndex, match.index).trim();
        if (text) parts.push({ text });
      }
      lastIndex = match.index!;
    }
    const lastText = q.title.slice(lastIndex).trim();
    if (lastText) parts.push({ text: lastText });
    if (parts.length <= 1) { result.push(q); continue; }
    for (let i = 0; i < parts.length; i++) {
      const cleanTitle = parts[i].text.replace(/^(?:Step\s*\d+[:.]\s*|\d+[.)]\s+)/i, '').trim();
      if (cleanTitle) {
        result.push({ id: `${q.id || 'q'}-${i + 1}`, title: cleanTitle, options: q.options || [] });
      }
    }
  }
  return result;
}

function deduplicateQuestions(rawQuestions: any[]): any[] {
  const seen = new Set<string>();
  return rawQuestions.filter((q) => {
    if (!q.title) return false;
    const normalized = q.title.toLowerCase().replace(/[?!.,:;]/g, '').replace(/\s+/g, ' ').trim();
    if (seen.has(normalized)) return false;
    seen.add(normalized);
    return true;
  });
}

function parseQuestionResponse(text: string): QuestionFlow | null {
  const match = text.match(QUESTION_PARSE_PATTERN);
  if (!match) return null;
  try {
    const parsed = JSON.parse(match[1].trim());
    let rawQuestions: any[] = [];
    if (Array.isArray(parsed.questions)) {
      rawQuestions = parsed.questions;
    } else if (parsed.title && Array.isArray(parsed.options)) {
      rawQuestions = [parsed];
    } else {
      return null;
    }
    rawQuestions = splitQuestionsByHeaders(rawQuestions);
    rawQuestions = deduplicateQuestions(rawQuestions);
    rawQuestions = rawQuestions.slice(0, 5);
    const steps = rawQuestions
      .filter((q: any) => q.title && Array.isArray(q.options) && q.options.length > 0)
      .map((q: any, idx: number) => ({
        id: q.id || `s-${Date.now()}-${idx}`,
        title: q.title,
        options: q.options.map((opt: any, i: number) => ({
          id: opt.id || String(i + 1),
          label: opt.label || opt.text || '',
          description: opt.description || opt.desc || undefined,
        })),
      }));
    if (steps.length === 0) return null;
    return { id: `qf-${Date.now()}`, steps };
  } catch {
    return null;
  }
}

export default function App() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [annotations, setAnnotations] = useState<Record<string, Annotation[]>>({});
  const [reviewingMessageId, setReviewingMessageId] = useState<string | null>(null);
  const [activeQuestionFlow, setActiveQuestionFlow] = useState<QuestionFlow | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [settings, setSettings] = useState<AppSettings>(loadSettings);
  const [showSettings, setShowSettings] = useState(false);
  const [streamingMessageId, setStreamingMessageId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const messagesRef = useRef<Message[]>([]);

  useEffect(() => { messagesRef.current = messages; }, [messages]);

  useEffect(() => {
    if (document.getElementById('katex-css')) return;
    const link = document.createElement('link');
    link.id = 'katex-css';
    link.rel = 'stylesheet';
    link.href = 'https://cdn.jsdelivr.net/npm/katex@0.16.9/dist/katex.min.css';
    document.head.appendChild(link);
    if (document.getElementById('katex-js')) return;
    const script = document.createElement('script');
    script.id = 'katex-js';
    script.src = 'https://cdn.jsdelivr.net/npm/katex@0.16.9/dist/katex.min.js';
    script.async = true;
    document.head.appendChild(script);
  }, []);

  const scrollToBottom = useCallback(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  }, []);

  useEffect(() => { scrollToBottom(); }, [messages, activeQuestionFlow, isGenerating, scrollToBottom]);

  const callGroq = useCallback(
    (userContent: string | null, hidden: boolean = false) => {
      if (!settings.apiKey) {
        setShowSettings(true);
        return;
      }

      setError(null);
      setIsGenerating(true);

      const userMsg: Message | null = userContent
        ? { id: `msg-${Date.now()}-user`, role: 'user', content: userContent }
        : null;

      const history = [
        ...messagesRef.current,
        ...(userMsg ? [userMsg] : []),
      ];

      if (userMsg) {
        setMessages((prev) => [...prev, userMsg]);
      }

      if (hidden) {
        let fullContent = '';

        streamGroqChat(
          settings.apiKey,
          settings.model,
          settings.systemPrompt,
          history,
          (chunk) => {
            fullContent += chunk;
          },
          () => {
            setIsGenerating(false);
            const questionFlow = parseQuestionResponse(fullContent);
            if (questionFlow) {
              setActiveQuestionFlow(questionFlow);
            } else {
              const assistantId = `msg-${Date.now()}-asst`;
              const isPlan = fullContent.includes('#') || fullContent.includes('- [');
              const assistantMsg: Message = {
                id: assistantId,
                role: 'assistant',
                content: fullContent,
                isPlan,
              };
              setMessages((prev) => [...prev, assistantMsg]);
            }
          },
          (errMsg) => {
            setIsGenerating(false);
            setError(errMsg);
          }
        );
      } else {
        const assistantId = `msg-${Date.now()}-asst`;
        const assistantMsg: Message = {
          id: assistantId,
          role: 'assistant',
          content: '',
        };

        setMessages((prev) => [...prev, assistantMsg]);
        setStreamingMessageId(assistantId);

        let fullContent = '';

        streamGroqChat(
          settings.apiKey,
          settings.model,
          settings.systemPrompt,
          history,
          (chunk) => {
            fullContent += chunk;
            setMessages((prev) =>
              prev.map((m) =>
                m.id === assistantId ? { ...m, content: fullContent } : m
              )
            );
          },
          () => {
            setIsGenerating(false);
            setStreamingMessageId(null);
            const isPlan = fullContent.includes('#') || fullContent.includes('- [');
            setMessages((prev) =>
              prev.map((m) =>
                m.id === assistantId ? { ...m, content: fullContent, isPlan } : m
              )
            );
          },
          (errMsg) => {
            setIsGenerating(false);
            setStreamingMessageId(null);
            setError(errMsg);
            setMessages((prev) => prev.filter((m) => m.id !== assistantId));
          }
        );
      }
    },
    [settings]
  );

  const handleSend = useCallback(
    (text: string) => {
      // First AI response is ALWAYS hidden — it could contain question JSON
      const hasExistingAssistantContent = messagesRef.current.some(
        (m) => m.role === 'assistant' && m.content.length > 0
      );
      callGroq(text, !hasExistingAssistantContent);
    },
    [callGroq]
  );

  const handleAllQuestionsAnswered = useCallback(
    (answers: Record<string, string>) => {
      if (!activeQuestionFlow) return;
      setActiveQuestionFlow(null);

      // Build a consolidated message with all Q&A pairs
      const qaLines = activeQuestionFlow.steps
        .map((step) => {
          const answer = answers[step.id];
          if (!answer) return null;
          return `**${step.title}**\n${answer}`;
        })
        .filter(Boolean)
        .join('\n\n');

      const consolidatedMessage = `Here are my answers to your questions:\n\n${qaLines}\n\nNow generate the detailed plan based on all of these answers.`;

      // This is NOT the first message — there's already assistant content (the questions were generated)
      // So hidden=false, the plan streams visibly
      callGroq(consolidatedMessage, false);
    },
    [activeQuestionFlow, callGroq]
  );

  const handleSkip = useCallback(() => {
    setActiveQuestionFlow(null);
    callGroq('Skip the questions and generate the plan directly based on what I described.', false);
  }, [callGroq]);

  const handleQuestionClose = useCallback(() => {
    setActiveQuestionFlow(null);
    callGroq('Skip the questions and generate the plan directly based on what I described.', false);
  }, [callGroq]);

  const handleAddAnnotation = useCallback(
    (messageId: string, annotation: Annotation) => {
      setAnnotations((prev) => ({
        ...prev,
        [messageId]: [...(prev[messageId] || []), annotation],
      }));
    },
    []
  );

  const handleDeleteAnnotation = useCallback(
    (messageId: string, annotationId: string) => {
      setAnnotations((prev) => ({
        ...prev,
        [messageId]: (prev[messageId] || []).filter((a) => a.id !== annotationId),
      }));
    },
    []
  );

  const handleEditAnnotation = useCallback(
    (messageId: string, annotationId: string, newText: string) => {
      setAnnotations((prev) => ({
        ...prev,
        [messageId]: (prev[messageId] || []).map((a) =>
          a.id === annotationId ? { ...a, text: newText } : a
        ),
      }));
    },
    []
  );

  const handleReview = useCallback((messageId: string) => {
    setReviewingMessageId(messageId);
  }, []);

  const handleSendFeedback = useCallback(() => {
    if (!reviewingMessageId) return;
    const msgAnnotations = annotations[reviewingMessageId] || [];
    if (msgAnnotations.length === 0) return;
    const feedbackContent = msgAnnotations
      .map((ann, i) => `${i + 1}. On "${ann.selectedText}": ${ann.text || '(no comment)'}`)
      .join('\n');
    setReviewingMessageId(null);
    callGroq(`📋 Feedback on plan:\n\n${feedbackContent}`, false);
  }, [reviewingMessageId, annotations, callGroq]);

  const exitReview = useCallback(() => {
    setReviewingMessageId(null);
  }, []);

  const handleSaveSettings = useCallback((newSettings: AppSettings) => {
    setSettings(newSettings);
    saveSettingsToStorage(newSettings);
  }, []);

  return (
    <div className="flex h-screen flex-col bg-zinc-900">
      <TopNav
        title="Plans"
        subtitle="New conversation"
        onSettings={() => setShowSettings(true)}
        hasApiKey={!!settings.apiKey}
      />

      <div ref={scrollRef} className="flex-1 overflow-y-auto px-4 pt-6 pb-4">
        <div className="mx-auto max-w-2xl">
          {messages.length === 0 && !activeQuestionFlow && (
            <div className="flex flex-col items-center justify-center py-24">
              <div className="mb-6 flex h-16 w-16 items-center justify-center rounded-2xl bg-amber-500/10">
                <Send size={28} className="text-amber-400" />
              </div>
              <h2 className="mb-2 text-xl font-semibold text-zinc-200">Plan anything</h2>
              <p className="max-w-sm text-center text-sm text-zinc-500">
                Describe your idea and I'll ask clarifying questions, then generate a detailed plan.md for you.
              </p>
              {!settings.apiKey && (
                <button
                  onClick={() => setShowSettings(true)}
                  className="mt-4 rounded-lg bg-amber-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-amber-500"
                >
                  Set API Key to Start
                </button>
              )}
            </div>
          )}

          {messages.map((msg) => (
            <ChatMessage
              key={msg.id}
              message={msg}
              annotations={annotations[msg.id] || []}
              onAddAnnotation={handleAddAnnotation}
              onDeleteAnnotation={handleDeleteAnnotation}
              onEditAnnotation={handleEditAnnotation}
              onReview={handleReview}
              isReviewMode={reviewingMessageId === msg.id}
              isStreaming={streamingMessageId === msg.id}
            />
          ))}

          {error && (
            <div className="mb-4 rounded-xl border border-red-500/20 bg-red-500/5 px-5 py-3">
              <p className="whitespace-pre-wrap text-sm text-red-400">{error}</p>
            </div>
          )}

          {activeQuestionFlow && (
            <div className="mt-6">
              <QuestionCard
                flow={activeQuestionFlow}
                onAllAnswered={handleAllQuestionsAnswered}
                onSkip={handleSkip}
                onClose={handleQuestionClose}
              />
            </div>
          )}

          {isGenerating && !streamingMessageId && (
            <div className="mt-6 flex items-center gap-3 rounded-2xl bg-zinc-800/40 px-5 py-4">
              <div className="flex gap-1">
                <span className="h-2 w-2 animate-bounce rounded-full bg-amber-500 [animation-delay:0ms]" />
                <span className="h-2 w-2 animate-bounce rounded-full bg-amber-500 [animation-delay:150ms]" />
                <span className="h-2 w-2 animate-bounce rounded-full bg-amber-500 [animation-delay:300ms]" />
              </div>
              <span className="text-sm text-zinc-400">Thinking...</span>
            </div>
          )}
        </div>
      </div>

      {reviewingMessageId && (
        <div className="flex items-center justify-between border-t border-amber-500/20 bg-amber-500/5 px-5 py-3">
          <div className="flex items-center gap-3">
            <span className="text-sm font-medium text-amber-400">Review Mode</span>
            <span className="text-xs text-zinc-500">
              Select text to annotate · {(annotations[reviewingMessageId] || []).length} annotation(s)
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={exitReview}
              className="rounded-lg border border-zinc-600 px-3 py-1.5 text-xs text-zinc-400 transition-colors hover:border-zinc-500 hover:text-zinc-300"
            >
              Cancel
            </button>
            <button
              onClick={handleSendFeedback}
              disabled={(annotations[reviewingMessageId] || []).length === 0}
              className="flex items-center gap-1.5 rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-amber-500 disabled:opacity-40 disabled:hover:bg-amber-600"
            >
              <Send size={12} />
              Send Feedback
            </button>
          </div>
        </div>
      )}

      <ChatInput
        onSend={handleSend}
        disabled={isGenerating || !!activeQuestionFlow}
        hasApiKey={!!settings.apiKey}
      />

      <SettingsModal
        isOpen={showSettings}
        onClose={() => setShowSettings(false)}
        settings={settings}
        onSave={handleSaveSettings}
      />
    </div>
  );
}