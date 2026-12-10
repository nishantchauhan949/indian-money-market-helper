import {
  BrowserRouter as Router,
  Routes,
  Route,
  Link,
  useLocation,
} from "react-router-dom";
import {
  LayoutDashboard,
  TrendingUp,
  Wallet,
  Settings,
  Star,
  Filter,
  Activity,
  CandlestickChart,
  LineChart,
  Layers,
} from "lucide-react";
import Dashboard from "./pages/Dashboard";
import RollingReturns from "./pages/RollingReturns";
import WealthProjections from "./pages/WealthProjections";
import Watchlists from "./pages/Watchlists";
import Screener from "./pages/Screener";
import StockScreener from "./pages/StockScreener";
import IndexScreener from "./pages/IndexScreener";
import ETFScreener from "./pages/ETFScreener";
import MarketOverview from "./pages/MarketOverview";
import SettingsPage from "./pages/Settings";

function NavLink({
  to,
  icon: Icon,
  label,
  color,
}: {
  to: string;
  icon: any;
  label: string;
  color: string;
}) {
  const location = useLocation();
  const isActive = location.pathname === to;
  return (
    <Link
      to={to}
      className={`flex items-center gap-3 px-4 py-2.5 rounded-lg transition-colors ${
        isActive
          ? "bg-white/10 text-white font-medium"
          : "hover:bg-white/5 text-gray-300"
      }`}
    >
      <Icon size={18} className={color} />
      <span>{label}</span>
    </Link>
  );
}

function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex h-screen bg-[#0f0f13] text-white overflow-hidden">
      {/* Sidebar */}
      <aside className="w-64 border-r border-white/10 flex flex-col glass-card m-2 overflow-y-auto">
        <div className="p-6">
          <h1 className="text-xl font-bold bg-gradient-to-r from-cyan-400 to-blue-500 bg-clip-text text-transparent">
            Money Market Helper
          </h1>
        </div>
        <nav className="flex-1 flex flex-col px-4 space-y-1">
          <NavLink
            to="/"
            icon={LayoutDashboard}
            label="Dashboard"
            color="text-cyan-400"
          />
          <NavLink
            to="/rolling"
            icon={TrendingUp}
            label="Rolling Returns"
            color="text-emerald-400"
          />
          <NavLink
            to="/projections"
            icon={Wallet}
            label="Projections"
            color="text-amber-400"
          />
          <NavLink
            to="/watchlists"
            icon={Star}
            label="Watchlists"
            color="text-violet-400"
          />
          <NavLink
            to="/market"
            icon={Activity}
            label="Market Overview"
            color="text-blue-400"
          />

          <div className="pt-3 pb-1 px-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">
            Screeners
          </div>
          <NavLink
            to="/screener"
            icon={Filter}
            label="MF Screener"
            color="text-pink-400"
          />
          <NavLink
            to="/screener/stocks"
            icon={CandlestickChart}
            label="Stock Screener"
            color="text-green-400"
          />
          <NavLink
            to="/screener/indices"
            icon={LineChart}
            label="Index Screener"
            color="text-purple-400"
          />
          <NavLink
            to="/screener/etfs"
            icon={Layers}
            label="ETF Screener"
            color="text-orange-400"
          />

          <div className="flex-1 min-h-[20px]"></div>
          <NavLink
            to="/settings"
            icon={Settings}
            label="Settings"
            color="text-gray-400"
          />
        </nav>
        <div className="p-4 border-t border-white/10 text-center text-xs text-gray-500">
          {import.meta.env.VITE_APP_VERSION || "v0.1.0-dev"}
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 overflow-auto p-8">{children}</main>
    </div>
  );
}

function App() {
  return (
    <Router>
      <AppShell>
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/rolling" element={<RollingReturns />} />
          <Route path="/projections" element={<WealthProjections />} />
          <Route path="/watchlists" element={<Watchlists />} />
          <Route path="/screener" element={<Screener />} />
          <Route path="/screener/stocks" element={<StockScreener />} />
          <Route path="/screener/indices" element={<IndexScreener />} />
          <Route path="/screener/etfs" element={<ETFScreener />} />
          <Route path="/market" element={<MarketOverview />} />
          <Route path="/settings" element={<SettingsPage />} />
        </Routes>
      </AppShell>
    </Router>
  );
}

export default App;
