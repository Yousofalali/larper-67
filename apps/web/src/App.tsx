import { AuthProvider } from "./state/AuthContext";
import { Sidebar } from "./components/Sidebar";
import { ConnectWallet } from "./components/ConnectWallet";
import { ROUTES, useRoute } from "./router";
import { Ledger } from "./views/Ledger";
import { Agents } from "./views/Agents";
import { Tasks } from "./views/Tasks";
import { Policies } from "./views/Policies";
import { KillSwitch } from "./views/KillSwitch";
import { Ritual } from "./views/Ritual";

function ActiveView() {
  const route = useRoute();
  switch (route) {
    case "ledger":
      return <Ledger />;
    case "agents":
      return <Agents />;
    case "tasks":
      return <Tasks />;
    case "policies":
      return <Policies />;
    case "kill-switch":
      return <KillSwitch />;
    case "ritual":
      return <Ritual />;
  }
}

export function App() {
  const route = useRoute();
  const activeLabel = ROUTES.find((r) => r.path === route)?.label ?? "";

  return (
    <AuthProvider>
      <div className="shell">
        <Sidebar active={route} />
        <div className="main">
          <div className="topbar">
            <div className="topbar-title">{activeLabel}</div>
            <ConnectWallet />
          </div>
          <div className="content">
            <ActiveView />
          </div>
        </div>
      </div>
    </AuthProvider>
  );
}
