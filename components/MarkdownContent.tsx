import { parseMarkdown } from '../utils/markdown';

interface MarkdownContentProps {
  content: string;
  isStreaming?: boolean;
}

export default function MarkdownContent({ content, isStreaming }: MarkdownContentProps) {
  const elements = parseMarkdown(content);

  return (
    <div className="prose-custom">
      {elements}
      {isStreaming && (
        <span className="ml-0.5 inline-block h-4 w-0.5 animate-pulse bg-amber-400" />
      )}
    </div>
  );
}