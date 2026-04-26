import { useState, useRef, useCallback, useEffect } from 'react';
import { Message, Annotation } from '../types';
import MarkdownContent from './MarkdownContent';

const ANNOTATION_COLORS = [
  'rgba(251, 191, 36, 0.25)',
  'rgba(52, 211, 153, 0.25)',
  'rgba(96, 165, 250, 0.25)',
  'rgba(244, 114, 182, 0.25)',
  'rgba(167, 139, 250, 0.25)',
];

interface ChatMessageProps {
  message: Message;
  annotations: Annotation[];
  onAddAnnotation: (messageId: string, annotation: Annotation) => void;
  onDeleteAnnotation: (messageId: string, annotationId: string) => void;
  onEditAnnotation: (messageId: string, annotationId: string, newText: string) => void;
  onReview: (messageId: string) => void;
  isReviewMode: boolean;
  isStreaming: boolean;
}

export default function ChatMessage({
  message,
  annotations,
  onAddAnnotation,
  onDeleteAnnotation,
  onEditAnnotation,
  onReview,
  isReviewMode,
  isStreaming,
}: ChatMessageProps) {
  const [hoveredAnnotation, setHoveredAnnotation] = useState<string | null>(null);
  const [editingAnnotation, setEditingAnnotation] = useState<string | null>(null);
  const [editText, setEditText] = useState('');
  const contentRef = useRef<HTMLDivElement>(null);

  const isUser = message.role === 'user';

  const handleTextSelection = useCallback(() => {
    if (!isReviewMode || !contentRef.current) return;

    const selection = window.getSelection();
    if (!selection || selection.isCollapsed || !selection.rangeCount) return;

    const range = selection.getRangeAt(0);

    if (!contentRef.current.contains(range.startContainer) || !contentRef.current.contains(range.endContainer)) return;

    const selectedText = selection.toString().trim();
    if (!selectedText) return;

    const preRange = document.createRange();
    preRange.selectNodeContents(contentRef.current);
    preRange.setEnd(range.startContainer, range.startOffset);
    const startOffset = preRange.toString().length;
    const endOffset = startOffset + selectedText.length;

    const colorIndex = annotations.length % ANNOTATION_COLORS.length;

    const annotation: Annotation = {
      id: `ann-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      messageId: message.id,
      selectedText,
      text: '',
      startOffset,
      endOffset,
      color: ANNOTATION_COLORS[colorIndex],
    };

    onAddAnnotation(message.id, annotation);
    selection.removeAllRanges();
  }, [isReviewMode, message.id, annotations.length, onAddAnnotation]);

  useEffect(() => {
    if (!isReviewMode || !contentRef.current) return;

    const handleMouseUp = () => {
      setTimeout(handleTextSelection, 10);
    };

    const el = contentRef.current;
    el.addEventListener('mouseup', handleMouseUp);
    return () => el.removeEventListener('mouseup', handleMouseUp);
  }, [isReviewMode, handleTextSelection]);

  if (isUser) {
    return (
      <div className="mb-4 flex justify-end">
        <div className="max-w-[85%] rounded-2xl bg-zinc-800 px-5 py-3.5 text-[15px] leading-relaxed text-zinc-200">
          {message.content}
        </div>
      </div>
    );
  }

  return (
    <div className="mb-4">
      <div className="relative flex">
        {/* Margin indicators column */}
        {isReviewMode && annotations.length > 0 && (
          <div className="absolute left-0 top-0 bottom-0 w-8 z-10 pointer-events-none">
            {annotations.map((ann) => (
              <MarginIndicator
                key={ann.id}
                annotation={ann}
                content={message.content}
                isHovered={hoveredAnnotation === ann.id}
                isEditing={editingAnnotation === ann.id}
                editText={editText}
                onHover={setHoveredAnnotation}
                onStartEdit={() => {
                  setEditingAnnotation(ann.id);
                  setEditText(ann.text || ann.selectedText);
                }}
                onCancelEdit={() => {
                  setEditingAnnotation(null);
                  setEditText('');
                }}
                onSaveEdit={() => {
                  onEditAnnotation(message.id, ann.id, editText);
                  setEditingAnnotation(null);
                  setEditText('');
                }}
                onEditTextChange={setEditText}
                onDelete={() => onDeleteAnnotation(message.id, ann.id)}
              />
            ))}
          </div>
        )}

        {/* Message content */}
        <div
          ref={contentRef}
          className={`msg-content max-w-full overflow-hidden rounded-2xl px-5 py-4 text-[15px] leading-relaxed text-zinc-300 ${
            isReviewMode ? 'cursor-text ring-2 ring-amber-500/30 ring-offset-2 ring-offset-zinc-900' : ''
          } ${isReviewMode && annotations.length > 0 ? 'ml-8' : ''}`}
          style={{ userSelect: isReviewMode ? 'text' : 'auto' }}
        >
          {isReviewMode && annotations.length > 0 ? (
            <AnnotatedText
              content={message.content}
              annotations={annotations}
              hoveredAnnotation={hoveredAnnotation}
              onHover={setHoveredAnnotation}
            />
          ) : (
            <MarkdownContent content={message.content} isStreaming={isStreaming} />
          )}
        </div>
      </div>

      {/* Inline annotation list below content */}
      {isReviewMode && annotations.length > 0 && (
        <div className="mt-3 space-y-2 pl-2 ml-8">
          {annotations.map((ann) => (
            <div
              key={ann.id}
              className="group flex items-start gap-2 rounded-lg border border-zinc-700/50 bg-zinc-800/50 px-3 py-2"
              onMouseEnter={() => setHoveredAnnotation(ann.id)}
              onMouseLeave={() => setHoveredAnnotation(null)}
            >
              <div className="mt-1 h-2.5 w-2.5 flex-shrink-0 rounded-full" style={{ background: ann.color }} />
              <div className="flex-1 min-w-0">
                <p className="text-xs text-zinc-500 italic truncate">"{ann.selectedText}"</p>
                {editingAnnotation === ann.id ? (
                  <div className="mt-1 flex items-center gap-1.5">
                    <input
                      type="text"
                      value={editText}
                      onChange={(e) => setEditText(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          onEditAnnotation(message.id, ann.id, editText);
                          setEditingAnnotation(null);
                          setEditText('');
                        }
                        if (e.key === 'Escape') {
                          setEditingAnnotation(null);
                          setEditText('');
                        }
                      }}
                      className="flex-1 bg-zinc-900 text-sm text-zinc-300 outline-none border border-zinc-600 rounded px-2 py-0.5"
                      autoFocus
                    />
                    <button
                      onClick={() => {
                        onEditAnnotation(message.id, ann.id, editText);
                        setEditingAnnotation(null);
                        setEditText('');
                      }}
                      className="text-xs text-amber-500 hover:text-amber-400"
                    >
                      Save
                    </button>
                    <button
                      onClick={() => {
                        setEditingAnnotation(null);
                        setEditText('');
                      }}
                      className="text-xs text-zinc-500 hover:text-zinc-400"
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <input
                    type="text"
                    value={ann.text}
                    onChange={(e) => onEditAnnotation(message.id, ann.id, e.target.value)}
                    placeholder="Add a comment..."
                    className="mt-1 w-full bg-transparent text-sm text-zinc-300 outline-none placeholder-zinc-600"
                  />
                )}
              </div>
              <button
                onClick={() => onDeleteAnnotation(message.id, ann.id)}
                className="flex-shrink-0 text-zinc-600 opacity-0 transition-opacity hover:text-red-400 group-hover:opacity-100"
              >
                ×
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Review button */}
      {!isReviewMode && !isStreaming && message.content.length > 0 && (
        <div className="mt-2 flex items-center gap-2">
          <button
            onClick={() => onReview(message.id)}
            className="flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs text-zinc-600 transition-colors hover:bg-zinc-800 hover:text-zinc-400"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
              <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
            </svg>
            Review
          </button>
          <span className="text-[10px] text-zinc-700">⌘⇧R</span>
        </div>
      )}
    </div>
  );
}

/* ─── Margin Indicator ─────────────────────────────────────────────── */

function MarginIndicator({
  annotation,
  content,
  isHovered,
  isEditing,
  editText,
  onHover,
  onStartEdit,
  onCancelEdit,
  onSaveEdit,
  onEditTextChange,
  onDelete,
}: {
  annotation: Annotation;
  content: string;
  isHovered: boolean;
  isEditing: boolean;
  editText: string;
  onHover: (id: string | null) => void;
  onStartEdit: () => void;
  onCancelEdit: () => void;
  onSaveEdit: () => void;
  onEditTextChange: (text: string) => void;
  onDelete: () => void;
}) {
  const markerRef = useRef<HTMLDivElement>(null);
  const [markerTop, setMarkerTop] = useState<number | null>(null);

  // Calculate the vertical position of the margin indicator
  // based on where the annotation text appears in the content
  useEffect(() => {
    if (!markerRef.current) return;

    // Find the highlighted mark element for this annotation
    const markEl = document.querySelector(`[data-annotation-id="${annotation.id}"]`) as HTMLElement;
    if (!markEl) return;

    const parent = markerRef.current.closest('.relative') as HTMLElement;
    if (!parent) return;

    const parentRect = parent.getBoundingClientRect();
    const markRect = markEl.getBoundingClientRect();

    const top = markRect.top - parentRect.top + markRect.height / 2 - 12;
    setMarkerTop(top);
  }, [annotation.id, content]);

  return (
    <div
      ref={markerRef}
      className="pointer-events-auto absolute left-0"
      style={{
        top: markerTop !== null ? markerTop : 0,
        opacity: markerTop !== null ? 1 : 0,
        transition: 'opacity 0.15s ease',
      }}
      onMouseEnter={() => onHover(annotation.id)}
      onMouseLeave={() => onHover(null)}
    >
      {/* Color dot indicator - always visible */}
      <div
        className="flex items-center justify-center w-3 h-6 rounded-full cursor-pointer transition-all duration-150"
        style={{
          background: isHovered ? annotation.color : 'transparent',
          boxShadow: isHovered ? `0 0 6px ${annotation.color}` : 'none',
        }}
      >
        <div
          className="w-1.5 h-1.5 rounded-full transition-all duration-150"
          style={{
            background: isHovered ? '#fff' : annotation.color.replace('0.25', '0.7'),
          }}
        />
      </div>

      {/* Expanded actions on hover */}
      {isHovered && (
        <div
          className="absolute left-5 top-1/2 -translate-y-1/2 z-50 flex items-center gap-0.5 rounded-lg border border-zinc-600 bg-zinc-800 px-1 py-0.5 shadow-xl"
          style={{ boxShadow: '0 4px 20px rgba(0,0,0,0.5)' }}
        >
          {/* Expand - scroll to / highlight the annotation */}
          <button
            onClick={() => {
              const markEl = document.querySelector(`[data-annotation-id="${annotation.id}"]`) as HTMLElement;
              if (markEl) {
                markEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
                markEl.style.outline = '2px solid rgba(251, 191, 36, 0.8)';
                markEl.style.outlineOffset = '2px';
                setTimeout(() => {
                  markEl.style.outline = '';
                  markEl.style.outlineOffset = '';
                }, 1500);
              }
            }}
            className="flex items-center justify-center w-6 h-6 rounded text-zinc-400 hover:text-amber-400 hover:bg-zinc-700 transition-colors"
            title="Expand / Jump to"
          >
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M15 3h6v6" /><path d="M9 21H3v-6" /><path d="M21 3l-7 7" /><path d="M3 21l7-7" />
            </svg>
          </button>

          {/* Edit */}
          <button
            onClick={onStartEdit}
            className="flex items-center justify-center w-6 h-6 rounded text-zinc-400 hover:text-amber-400 hover:bg-zinc-700 transition-colors"
            title="Edit comment"
          >
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M17 3a2.85 2.85 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z" />
            </svg>
          </button>

          {/* Delete */}
          <button
            onClick={onDelete}
            className="flex items-center justify-center w-6 h-6 rounded text-zinc-400 hover:text-red-400 hover:bg-zinc-700 transition-colors"
            title="Delete annotation"
          >
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M3 6h18" /><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6" /><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" />
            </svg>
          </button>
        </div>
      )}
    </div>
  );
}

/* ─── Annotated Text ───────────────────────────────────────────────── */

function AnnotatedText({
  content,
  annotations,
  hoveredAnnotation,
  onHover,
}: {
  content: string;
  annotations: Annotation[];
  hoveredAnnotation: string | null;
  onHover: (id: string | null) => void;
}) {
  const sorted = [...annotations].sort((a, b) => a.startOffset - b.startOffset);
  const parts: React.ReactNode[] = [];
  let lastIndex = 0;
  let keyIdx = 0;

  for (const ann of sorted) {
    if (ann.startOffset > lastIndex) {
      parts.push(
        <span key={`t-${keyIdx++}`}>{content.slice(lastIndex, ann.startOffset)}</span>
      );
    }
    const isHovered = hoveredAnnotation === ann.id;
    parts.push(
      <mark
        key={`a-${keyIdx++}`}
        data-annotation-id={ann.id}
        className="cursor-pointer transition-all duration-150"
        style={{
          background: isHovered ? ann.color.replace('0.25', '0.45') : ann.color,
          borderRadius: '2px',
          padding: '1px 0',
          outline: isHovered ? '2px solid rgba(251, 191, 36, 0.6)' : 'none',
          outlineOffset: '1px',
        }}
        onMouseEnter={() => onHover(ann.id)}
        onMouseLeave={() => onHover(null)}
      >
        {content.slice(ann.startOffset, ann.endOffset)}
      </mark>
    );
    lastIndex = ann.endOffset;
  }

  if (lastIndex < content.length) {
    parts.push(<span key={`t-${keyIdx++}`}>{content.slice(lastIndex)}</span>);
  }

  return <div className="whitespace-pre-wrap text-sm leading-relaxed text-zinc-300">{parts}</div>;
}