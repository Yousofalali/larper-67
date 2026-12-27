import { ROUTES, type RoutePath } from "../router";

export function Sidebar({ active }: { active: RoutePath }) {
  return (
    <nav className="sidebar">
      <div className="sidebar-brand">
        larper<span>67</span>
      </div>
      {ROUTES.map((r) => (
        <a key={r.path} className="nav-link" data-active={r.path === active} href={`#/${r.path}`}>
          {r.label}
        </a>
      ))}
      <div className="sidebar-footer text-tertiary" style={{ fontSize: "var(--text-2xs)" }}>
        Base Sepolia · x402
      </div>
    </nav>
  );
}
