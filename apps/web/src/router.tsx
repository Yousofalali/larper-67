import { useEffect, useState } from "react";

export const ROUTES = [
  { path: "ledger", label: "Ledger" },
  { path: "agents", label: "Agents" },
  { path: "tasks", label: "Tasks" },
  { path: "policies", label: "Policies" },
  { path: "kill-switch", label: "Kill-switch" },
  { path: "ritual", label: "Ritual" },
] as const;

export type RoutePath = (typeof ROUTES)[number]["path"];

const DEFAULT_ROUTE: RoutePath = "ledger";

function parseHash(): RoutePath {
  const raw = window.location.hash.replace(/^#\/?/, "");
  const match = ROUTES.find((r) => r.path === raw);
  return match ? match.path : DEFAULT_ROUTE;
}

/** No router dependency — the console has 6 flat views, a hash listener is enough. */
export function useRoute(): RoutePath {
  const [route, setRoute] = useState<RoutePath>(() => parseHash());

  useEffect(() => {
    const onHashChange = () => setRoute(parseHash());
    window.addEventListener("hashchange", onHashChange);
    if (!window.location.hash) window.location.hash = `#/${DEFAULT_ROUTE}`;
    return () => window.removeEventListener("hashchange", onHashChange);
  }, []);

  return route;
}
