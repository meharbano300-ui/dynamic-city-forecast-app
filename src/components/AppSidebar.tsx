import { LayoutDashboard, Clock4, CalendarDays, Map as MapIcon, Heart, Settings, Wind, Sparkles, X } from "lucide-react";
import logo from "@/assets/skycast-logo.png";

export interface SidebarItem {
  id: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

export const SIDEBAR_ITEMS: SidebarItem[] = [
  { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
  { id: "hourly", label: "Hourly", icon: Clock4 },
  { id: "forecast", label: "7-Day Forecast", icon: CalendarDays },
  { id: "map", label: "Live Map", icon: MapIcon },
  { id: "details", label: "Air & Sun", icon: Wind },
  { id: "favorites", label: "Favorites", icon: Heart },
  { id: "highlights", label: "Highlights", icon: Sparkles },
  { id: "settings", label: "Settings", icon: Settings },
];

export function AppSidebar({
  active,
  onNavigate,
  open,
  onClose,
  favoritesCount,
}: {
  active: string;
  onNavigate: (id: string) => void;
  open: boolean;
  onClose: () => void;
  favoritesCount: number;
}) {
  return (
    <>
      {/* Mobile overlay */}
      <div
        className={`fixed inset-0 bg-black/60 backdrop-blur-sm z-40 lg:hidden transition-opacity ${open ? "opacity-100" : "opacity-0 pointer-events-none"}`}
        onClick={onClose}
      />

      <aside
        className={`fixed lg:sticky top-0 left-0 h-screen w-64 z-50 glass-strong border-r flex flex-col transition-transform duration-300 ${open ? "translate-x-0" : "-translate-x-full lg:translate-x-0"}`}
      >
        <div className="flex items-center justify-between px-5 py-5 border-b border-border">
          <div className="flex items-center gap-3">
            <img src={logo} alt="SkyCast" className="size-10 drop-shadow-lg" />
            <div className="leading-tight">
              <div className="font-display font-bold text-lg tracking-tight">SkyCast</div>
              <div className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground">Live Weather</div>
            </div>
          </div>
          <button onClick={onClose} className="lg:hidden text-muted-foreground hover:text-foreground">
            <X className="size-5" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto py-4 px-3 space-y-1">
          {SIDEBAR_ITEMS.map((it) => {
            const Icon = it.icon;
            const isActive = active === it.id;
            return (
              <button
                key={it.id}
                onClick={() => {
                  onNavigate(it.id);
                  onClose();
                }}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all ${
                  isActive
                    ? "bg-cyan-gradient text-primary-foreground shadow-glow"
                    : "text-muted-foreground hover:text-foreground hover:bg-primary/10"
                }`}
              >
                <Icon className="size-4 shrink-0" />
                <span className="flex-1 text-left">{it.label}</span>
                {it.id === "favorites" && favoritesCount > 0 && (
                  <span className={`text-[10px] font-mono font-bold px-1.5 py-0.5 rounded-full ${isActive ? "bg-white/20" : "bg-accent/20 text-accent"}`}>
                    {favoritesCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="m-3 p-4 rounded-2xl bg-cyan-gradient/10 border border-primary/20 relative overflow-hidden">
          <div className="absolute -top-6 -right-6 size-20 rounded-full bg-accent/30 blur-2xl" />
          <div className="relative">
            <div className="text-[10px] uppercase tracking-widest text-muted-foreground">Data source</div>
            <div className="font-display font-semibold text-sm mt-1">Open-Meteo</div>
            <div className="text-[11px] text-muted-foreground mt-1">Updated every 5 minutes · No API key</div>
          </div>
        </div>
      </aside>
    </>
  );
}
