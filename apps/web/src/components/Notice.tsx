import type { ReactNode } from "react";
import { ApiError } from "../lib/api";

/** Renders a calm "not live yet" notice for undeployed endpoints, or a real error box otherwise. */
export function ErrorNotice({ error, endpointHint }: { error: unknown; endpointHint: string }) {
  if (error instanceof ApiError && error.notLive) {
    return (
      <div className="notice">
        <strong>{endpointHint}</strong> isn't live yet — this view will populate once the gateway lane ships it.
      </div>
    );
  }
  const message = error instanceof Error ? error.message : String(error);
  return <div className="notice notice-error">{message}</div>;
}

export function EmptyState({ children }: { children: ReactNode }) {
  return <div className="empty-state">{children}</div>;
}
