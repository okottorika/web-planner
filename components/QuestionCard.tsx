import { useState } from 'react';
import { X, ChevronLeft, ChevronRight, Pencil } from 'lucide-react';
import { QuestionFlow } from '../types';

interface QuestionCardProps {
  flow: QuestionFlow;
  onAllAnswered: (answers: Record<string, string>) => void;
  onSkip: () => void;
  onClose: () => void;
}

export default function QuestionCard({
  flow,
  onAllAnswered,
  onSkip,
  onClose,
}: QuestionCardProps) {
  const [currentStep, setCurrentStep] = useState(0);
  const [selectedOption, setSelectedOption] = useState<string | null>(null);
  const [isCustom, setIsCustom] = useState(false);
  const [customText, setCustomText] = useState('');
  const [answers, setAnswers] = useState<Record<string, string>>({});

  const step = flow.steps[currentStep];
  const totalSteps = flow.steps.length;
  const isFirst = currentStep === 0;
  const isLast = currentStep === totalSteps - 1;

  const canProceed = selectedOption !== null || customText.trim().length > 0;

  const handleSelect = (optionId: string) => {
    setSelectedOption(optionId);
    setIsCustom(false);
    setCustomText('');
  };

  const handleCustomFocus = () => {
    setIsCustom(true);
    setSelectedOption(null);
  };

  const handleNext = () => {
    const answer = isCustom ? customText.trim() : step.options.find((o) => o.id === selectedOption)?.label || '';

    const newAnswers = { ...answers, [step.id]: answer };
    setAnswers(newAnswers);

    if (isLast) {
      onAllAnswered(newAnswers);
    } else {
      setCurrentStep((prev) => prev + 1);
      setSelectedOption(null);
      setIsCustom(false);
      setCustomText('');
    }
  };

  const handlePrev = () => {
    if (currentStep > 0) {
      setCurrentStep((prev) => prev - 1);
      const prevAnswer = answers[flow.steps[currentStep - 1]?.id];
      if (prevAnswer) {
        const prevStep = flow.steps[currentStep - 1];
        const matchingOption = prevStep?.options.find((o) => o.label === prevAnswer);
        if (matchingOption) {
          setSelectedOption(matchingOption.id);
          setIsCustom(false);
        } else {
          setSelectedOption(null);
          setIsCustom(true);
          setCustomText(prevAnswer);
        }
      }
    }
  };

  return (
    <div className="rounded-2xl border border-zinc-700/50 bg-zinc-800 shadow-2xl">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-zinc-700/50 px-5 py-4">
        <h3 className="text-lg font-medium text-zinc-100">{step.title}</h3>
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1 text-sm text-zinc-500">
            <button
              onClick={handlePrev}
              disabled={isFirst}
              className="rounded p-1 transition-colors hover:bg-zinc-700 disabled:opacity-30 disabled:hover:bg-transparent"
            >
              <ChevronLeft size={16} />
            </button>
            <span className="min-w-[3rem] text-center">
              {currentStep + 1} of {totalSteps}
            </span>
            <button
              onClick={handleNext}
              disabled={!canProceed || isLast}
              className="rounded p-1 transition-colors hover:bg-zinc-700 disabled:opacity-30 disabled:hover:bg-transparent"
            >
              <ChevronRight size={16} />
            </button>
          </div>
          <button
            onClick={onClose}
            className="rounded p-1 text-zinc-500 transition-colors hover:bg-zinc-700 hover:text-zinc-300"
          >
            <X size={16} />
          </button>
        </div>
      </div>

      {/* Options */}
      <div className="px-2 py-2">
        {step.options.map((option, idx) => (
          <button
            key={option.id}
            onClick={() => handleSelect(option.id)}
            className={`flex w-full items-center gap-3 rounded-xl px-4 py-3.5 text-left transition-all ${
              selectedOption === option.id
                ? 'bg-amber-500/10 text-amber-300 ring-1 ring-amber-500/30'
                : 'text-zinc-300 hover:bg-zinc-700/50'
            } ${idx < step.options.length - 1 ? 'mb-1' : ''}`}
          >
            <span
              className={`flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-full text-sm font-medium ${
                selectedOption === option.id
                  ? 'bg-amber-500 text-zinc-900'
                  : 'bg-zinc-700 text-zinc-400'
              }`}
            >
              {idx + 1}
            </span>
            <span className="text-[15px]">{option.label}</span>
            {option.description && (
              <span className="ml-1 text-sm text-zinc-500">— {option.description}</span>
            )}
          </button>
        ))}
      </div>

      {/* Custom answer */}
      <div className="border-t border-zinc-700/50 px-5 py-3">
        <div className="flex items-center gap-2">
          <button
            onClick={handleCustomFocus}
            className={`flex items-center gap-2 rounded-lg px-2 py-1.5 text-sm transition-colors ${
              isCustom ? 'text-amber-400' : 'text-zinc-500 hover:text-zinc-400'
            }`}
          >
            <Pencil size={14} />
            <span>Something else</span>
          </button>
        </div>
        {isCustom && (
          <input
            type="text"
            value={customText}
            onChange={(e) => setCustomText(e.target.value)}
            placeholder="Type your answer..."
            autoFocus
            className="mt-2 w-full rounded-lg border border-zinc-600 bg-zinc-900 px-3 py-2 text-sm text-zinc-200 placeholder-zinc-600 outline-none focus:border-amber-500/50 focus:ring-1 focus:ring-amber-500/30"
            onKeyDown={(e) => {
              if (e.key === 'Enter' && customText.trim()) handleNext();
            }}
          />
        )}
      </div>

      {/* Footer */}
      <div className="flex items-center justify-between border-t border-zinc-700/50 px-5 py-3">
        <div />
        <div className="flex items-center gap-2">
          <button
            onClick={onSkip}
            className="rounded-lg border border-zinc-600 px-4 py-2 text-sm text-zinc-400 transition-colors hover:border-zinc-500 hover:text-zinc-300"
          >
            Skip
          </button>
          <button
            onClick={handleNext}
            disabled={!canProceed}
            className="rounded-lg bg-amber-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-amber-500 disabled:opacity-40 disabled:hover:bg-amber-600"
          >
            {isLast ? 'Generate Plan' : 'Next'}
          </button>
        </div>
      </div>
    </div>
  );
}