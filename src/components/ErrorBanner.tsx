import { CircleAlert } from "lucide-react";
import { ERRORS, UI, type ErrorKey } from "@/lib/i18n";
import type { UiLang } from "@/lib/types";

export function ErrorBanner({ error, ui, onRetry }: { error: ErrorKey; ui: UiLang; onRetry?: () => void }) {
  return (
    <div role="alert" className="flex items-start gap-3 rounded-panel border border-danger/35 bg-surface px-3.5 py-3">
      <CircleAlert aria-hidden strokeWidth={1.75} className="mt-1 size-5 shrink-0 text-danger" />
      <div className="min-w-0">
        <p className="leading-[1.7]">{ERRORS[error][ui]}</p>
        {onRetry && (
          <button type="button" onClick={onRetry} className="press mt-1 min-h-11 font-semibold text-brand underline underline-offset-4 hover:text-brand-hover">
            {UI.retry[ui]}
          </button>
        )}
      </div>
    </div>
  );
}
