import { AudioLines, CheckCircle2, Loader2, Sparkles, Volume2 } from "lucide-react";
import { useEffect, useId, useState } from "react";
import { Badge } from "../ui/Badge";
import { Button } from "../ui/Button";
import { getApiErrorMessage } from "../../services/api";
import { aiService } from "../../services/salama-access";
import type { AccessibleInstructionsResponse } from "../../types/domain";

interface AccessibleInstructionsProps {
  buildingId: number;
  approvedText?: string | null;
  title?: string;
}

export function AccessibleInstructions({
  buildingId,
  approvedText,
  title = "Accessible instruction formats",
}: AccessibleInstructionsProps) {
  const headingId = useId();
  const [result, setResult] = useState<AccessibleInstructionsResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [speaking, setSpeaking] = useState(false);

  useEffect(() => {
    setResult(null);
    setError(null);
  }, [buildingId]);

  useEffect(() => {
    return () => {
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  async function generate() {
    setLoading(true);
    setError(null);
    try {
      setResult(await aiService.accessibleInstructions(buildingId));
    } catch (generateError) {
      setError(getApiErrorMessage(generateError));
    } finally {
      setLoading(false);
    }
  }

  function readAloud(text: string) {
    if (!text.trim() || typeof window === "undefined" || !("speechSynthesis" in window)) {
      setError("Audio playback is not available in this browser.");
      return;
    }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = 0.9;
    utterance.onstart = () => setSpeaking(true);
    utterance.onend = () => setSpeaking(false);
    utterance.onerror = () => setSpeaking(false);
    window.speechSynthesis.speak(utterance);
  }

  const audioText = result?.audioReadyText ?? approvedText ?? "";

  return (
    <section
      className="mt-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
      aria-labelledby={headingId}
      data-testid="accessible-instructions"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 id={headingId} className="flex items-center gap-2 text-sm font-bold text-slate-950">
            <Sparkles className="h-4 w-4 text-teal-700" aria-hidden="true" />
            {title}
          </h3>
          <p className="mt-1 text-xs leading-5 text-slate-600">
            Transforms only the approved note stored for this building. Generated content is clearly labelled.
          </p>
        </div>
        <Badge tone="teal">APPROVED SOURCE ONLY</Badge>
      </div>

      <div className="mt-3 flex flex-wrap gap-2">
        <Button
          size="sm"
          variant="teal"
          onClick={() => void generate()}
          loading={loading}
          icon={loading ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Sparkles className="h-4 w-4" aria-hidden="true" />}
          data-testid="ai-instructions-generate"
        >
          {result ? "Refresh accessible formats" : "Make easier to read"}
        </Button>
        {audioText ? (
          <Button
            size="sm"
            variant="secondary"
            onClick={() => readAloud(audioText)}
            icon={speaking ? <AudioLines className="h-4 w-4" aria-hidden="true" /> : <Volume2 className="h-4 w-4" aria-hidden="true" />}
            data-testid="ai-read-aloud"
          >
            {speaking ? "Reading aloud…" : "Read aloud"}
          </Button>
        ) : null}
      </div>

      <p className="mt-2 min-h-5 text-xs font-semibold text-slate-600" role="status" aria-live="polite">
        {loading ? "Creating accessible formats from the approved instruction…" : ""}
      </p>

      {error ? (
        <div className="mt-2 rounded-xl border border-red-200 bg-red-50 p-3 text-sm font-medium text-red-900" role="alert">
          <p>{error}</p>
          <p className="mt-1 text-xs font-normal">
            The approved instruction above remains available. Try again when the service is reachable.
          </p>
        </div>
      ) : null}

      {result ? (
        <div className="mt-3 space-y-4" data-testid="ai-instructions-result">
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
            <p className="text-[11px] font-bold uppercase tracking-wide text-slate-500">Approved source</p>
            <p className="mt-1 text-sm leading-6 text-slate-800">{result.approvedSource}</p>
          </div>

          <div className="rounded-xl border border-teal-200 bg-teal-50 p-3">
            <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-teal-900">
              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
              {result.generatedLabel}
            </p>
            <p className="mt-2 text-base font-semibold leading-7 text-teal-950" data-testid="ai-simplified">
              {result.simplified}
            </p>
          </div>

          <div>
            <h4 className="text-xs font-bold uppercase tracking-wide text-slate-600">Clear steps</h4>
            <ol className="mt-2 space-y-2" data-testid="ai-steps">
              {result.steps.map((step, index) => (
                <li key={`${index}-${step}`} className="flex min-h-11 items-start gap-3 rounded-xl border border-slate-200 p-3">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#123f8f] text-xs font-black text-white" aria-hidden="true">
                    {index + 1}
                  </span>
                  <span className="text-sm leading-6 text-slate-800">{step}</span>
                </li>
              ))}
            </ol>
          </div>

          <details className="rounded-xl border border-slate-200 p-3">
            <summary className="cursor-pointer text-sm font-bold text-[#123f8f] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#123f8f]">
              Alternative communication formats
            </summary>
            <div className="mt-3 space-y-3">
              {result.alternatives.map((alternative) => (
                <div key={alternative.format}>
                  <p className="text-[11px] font-bold uppercase tracking-wide text-slate-500">{alternative.label}</p>
                  <p className="mt-1 whitespace-pre-line text-sm leading-6 text-slate-800">{alternative.content}</p>
                </div>
              ))}
            </div>
          </details>

          <p className="border-t border-slate-200 pt-3 text-xs leading-5 text-slate-600">{result.safetyNotice}</p>
          <p className="text-[11px] font-semibold text-slate-500">
            Format source: {result.provider} · {result.fallbackUsed ? "deterministic fallback" : "validated AI rephrasing"}
          </p>
        </div>
      ) : (
        !loading && !error ? (
          <p className="mt-2 text-xs text-slate-500">
            No generated content is shown yet. Generation is available on demand and does not change the approved note.
          </p>
        ) : null
      )}
    </section>
  );
}
