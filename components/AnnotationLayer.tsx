import { useState, useRef, useCallback, useEffect } from 'react';
import { X, Edit3, Trash2 } from 'lucide-react';
import { Annotation } from '../types';
import { ANNOTATION_COLORS } from '../utils/constants';

interface AnnotationLayerProps {
  content: string;
  messageId: string;
  annotations: Annotation[];
  onAddAnnotation: (annotation: Annotation) => void;
  onDeleteAnnotation: (id: string) => void;
  onEditAnnotation: (id: string, newText: string) => void;
  isReviewMode: boolean;
}

export default function AnnotationLayer({
  content,
  messageId,
  annotations,
  onAddAnnotation,
  onDeleteAnnotation,
  onEditAnnotation,
  isReviewMode,
}: AnnotationLayerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [selection, setSelection] = useState<{ start: number; end: number; text: string } | null>(null);
  const [popupPos, setPopupPos] = useState<{ x: number; y: number } | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editText, setEditText] = useState('');
  const [hoveredAnnotation, setHoveredAnnotation] = useState<string | null>(null);

  const handleMouseUp = useCallback(() => {
    if (!isReviewMode) return;
    const sel = window.getSelection();
    if (!sel || sel.isCollapsed || !sel.rangeCount || !containerRef.current) return;

    const range = sel.getRangeAt(0);
    if (!containerRef.current.contains(range.startContainer) || !containerRef.current.contains(range.endContainer)) return;

    const preRange = document.createRange();
    preRange.selectNodeContents(containerRef.current);
    preRange.setEnd(range.startContainer, range.startOffset);
    const start = preRange.toString().length;
    const end = start + range.toString().length;

    if (start === end) return;

    const rect = range.getBoundingClientRect();
    const containerRect = containerRef.current.getBoundingClientRect();

    setSelection({ start, end, text: range.toString() });
    setPopupPos({
      x: rect.left + rect.width / 2 - containerRect.left,
      y: rect.top - containerRect.top - 8,
    });
  }, [isReviewMode]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    el.addEventListener('mouseup', handleMouseUp);
    return () => el.removeEventListener('mouseup', handleMouseUp);
  }, [handleMouseUp]);

  const addAnnotation = (color: string) => {
    if (!selection) return;
    const annotation: Annotation = {
      id: `ann-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      text: '',
      startOffset: selection.start,
      endOffset: selection.end,
      selectedText: selection.text,
      color,
    };
    onAddAnnotation(annotation);
    setSelection(null);
    setPopupPos(null);
    window.getSelection()?.removeAllRanges();
  };

  const renderAnnotatedContent = () => {
    const sorted = [...annotations].sort((a, b) => a.startOffset - b.startOffset);
    let parts: React.ReactNode[] = [];
    let lastEnd = 0;

    sorted.forEach((ann) => {
      if (ann.startOffset > lastEnd) {
        parts.push(
          <span key={`t-${lastEnd}`}>{content.slice(lastEnd, ann.startOffset)}</span>
        );
      }
      const isHovered = hoveredAnnotation === ann.id;
      parts.push(
        <span
          key={ann.id}
          className="relative inline-block cursor-pointer rounded-sm transition-all"
          style={{
            backgroundColor: ann.color + '30',
            borderBottom: `2px solid ${ann.color}`,
            outlineOffset: '2px',
            outline: isHovered ? `2px solid ${ann.color}` : 'none',
          }}
          onMouseEnter={() => setHoveredAnnotation(ann.id)}
          onMouseLeave={() => setHoveredAnnotation(null)}
          onClick={(e) => {
            e.stopPropagation();
            setHoveredAnnotation(hoveredAnnotation === ann.id ? null : ann.id);
          }}
        >
          {content.slice(ann.startOffset, ann.endOffset)}
          {isHovered && (
            <span
              className="absolute left-0 z-50 flex items-center gap-1 rounded-lg border border-zinc-700 bg-zinc-800 px-2 py-1.5 shadow-xl"
              style={{ top: '100%', marginTop: '4px' }}
              onClick={(e) => e.stopPropagation()}
            >
              <button
                onClick={() => {
                  setEditingId(ann.id);
                  setEditText(ann.text);
                  setHoveredAnnotation(null);
                }}
                className="rounded p-1 text-zinc-400 transition-colors hover:bg-zinc-700 hover:text-white"
              >
                <Edit3 size={13} />
              </button>
              <button
                onClick={() => {
                  onDeleteAnnotation(ann.id);
                  setHoveredAnnotation(null);
                }}
                className="rounded p-1 text-zinc-400 transition-colors hover:bg-zinc-700 hover:text-red-400"
              >
                <Trash2 size={13} />
              </button>
            </span>
          )}
        </span>
      );
      lastEnd = ann.endOffset;
    });

    if (lastEnd < content.length) {
      parts.push(<span key={`t-${lastEnd}`}>{content.slice(lastEnd)}</span>);
    }

    return parts;
  };

  return (
    <div className="relative">
      <div
        ref={containerRef}
        className={`whitespace-pre-wrap font-mono text-sm leading-relaxed text-zinc-300 ${
          isReviewMode ? 'cursor-text select-text' : ''
        }`}
      >
        {renderAnnotatedContent()}
      </div>

      {popupPos && selection && isReviewMode && (
        <div
          className="absolute z-50 flex items-center gap-1 rounded-lg border border-zinc-600 bg-zinc-800 p-1 shadow-2xl"
          style={{
            left: popupPos.x,
            top: popupPos.y,
            transform: 'translate(-50%, -100%)',
          }}
        >
          {ANNOTATION_COLORS.map((color) => (
            <button
              key={color}
              onClick={() => addAnnotation(color)}
              className="h-5 w-5 rounded-full transition-transform hover:scale-125"
              style={{ backgroundColor: color }}
            />
          ))}
          <button
            onClick={() => {
              setSelection(null);
              setPopupPos(null);
            }}
            className="ml-1 rounded p-0.5 text-zinc-500 hover:text-zinc-300"
          >
            <X size={14} />
          </button>
        </div>
      )}

      {annotations.length > 0 && (
        <div className="mt-4 space-y-2 border-t border-zinc-700/50 pt-4">
          <p className="text-xs font-medium uppercase tracking-wider text-zinc-500">
            Annotations ({annotations.length})
          </p>
          {annotations.map((ann) => (
            <div
              key={ann.id}
              className="rounded-lg border border-zinc-700/50 bg-zinc-800/50 p-3"
            >
              <div className="mb-1 flex items-start gap-2">
                <span
                  className="mt-1 h-2 w-2 flex-shrink-0 rounded-full"
                  style={{ backgroundColor: ann.color }}
                />
                <p className="text-xs text-zinc-400 italic line-clamp-1">
                  "{ann.selectedText}"
                </p>
              </div>
              {editingId === ann.id ? (
                <div className="ml-4 mt-1 flex gap-2">
                  <input
                    type="text"
                    value={editText}
                    onChange={(e) => setEditText(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        onEditAnnotation(ann.id, editText);
                        setEditingId(null);
                      }
                    }}
                    className="flex-1 rounded border border-zinc-600 bg-zinc-900 px-2 py-1 text-xs text-zinc-200 outline-none focus:border-amber-500"
                    autoFocus
                    placeholder="Add a comment..."
                  />
                  <button
                    onClick={() => {
                      onEditAnnotation(ann.id, editText);
                      setEditingId(null);
                    }}
                    className="rounded bg-amber-600 px-2 py-1 text-xs text-white hover:bg-amber-500"
                  >
                    Save
                  </button>
                </div>
              ) : (
                <div
                  className="ml-4 cursor-pointer text-xs text-zinc-300 hover:text-zinc-100"
                  onClick={() => {
                    setEditingId(ann.id);
                    setEditText(ann.text);
                  }}
                >
                  {ann.text || (
                    <span className="text-zinc-500 italic">Click to add comment...</span>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}