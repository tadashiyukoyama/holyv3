import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarTrigger,
  useSidebar,
} from "@/components/ui/sidebar";
import { useIsMobile } from "@/hooks/useMobile";
import { LayoutDashboard, UtensilsCrossed, CalendarDays, Users, Clock, Tag, MessageCircle, Settings, PanelLeft } from "lucide-react";
import { CSSProperties, useEffect, useMemo, useRef, useState } from "react";
import { useLocation } from "wouter";
import { useSettings } from "@/hooks/useApi";
import { applyBrandTheme, getBrandConfig } from "@/lib/branding";
import { APP_LOGO_URL, APP_NAME, APP_TITLE } from "@/lib/app-brand";

const menuItems = [
  { icon: LayoutDashboard, label: "Dashboard", path: "/" },
  { icon: UtensilsCrossed, label: "Mesas", path: "/mesas" },
  { icon: CalendarDays, label: "Agenda", path: "/agenda" },
  { icon: CalendarDays, label: "Reservas", path: "/reservas" },
  { icon: CalendarDays, label: "Eventos", path: "/eventos" },
  { icon: Clock, label: "Fila de Espera", path: "/fila" },
  { icon: Users, label: "Clientes", path: "/clientes" },
  { icon: Tag, label: "Cupons", path: "/cupons" },
  { icon: MessageCircle, label: "Atendimento", path: "/atendimento" },
  { icon: PanelLeft, label: "Suporte", path: "/suporte" },
  { icon: Settings, label: "Configuracoes", path: "/configuracoes" },
];

const SIDEBAR_WIDTH_KEY = "sidebar-width";
const DEFAULT_WIDTH = 260;
const MIN_WIDTH = 200;
const MAX_WIDTH = 400;

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const [sidebarWidth, setSidebarWidth] = useState(() => {
    try {
      const saved = localStorage.getItem(SIDEBAR_WIDTH_KEY);
      return saved ? parseInt(saved, 10) : DEFAULT_WIDTH;
    } catch {
      return DEFAULT_WIDTH;
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(SIDEBAR_WIDTH_KEY, sidebarWidth.toString());
    } catch {}
  }, [sidebarWidth]);

  return (
    <SidebarProvider style={{ "--sidebar-width": `${sidebarWidth}px` } as CSSProperties}>
      <DashboardLayoutContent setSidebarWidth={setSidebarWidth}>
        {children}
      </DashboardLayoutContent>
    </SidebarProvider>
  );
}

function DashboardLayoutContent({ children, setSidebarWidth }: { children: React.ReactNode; setSidebarWidth: (w: number) => void }) {
  const [location, setLocation] = useLocation();
  const { state, toggleSidebar } = useSidebar();
  const isCollapsed = state === "collapsed";
  const [isResizing, setIsResizing] = useState(false);
  const sidebarRef = useRef<HTMLDivElement>(null);
  const activeMenuItem = menuItems.find(item => item.path === location);
  const isMobile = useIsMobile();
  const settingsQ = useSettings();
  const themeBrand = useMemo(() => getBrandConfig(settingsQ.data?.settings || {}), [settingsQ.data?.settings]);

  useEffect(() => {
    if (isCollapsed) setIsResizing(false);
  }, [isCollapsed]);

  useEffect(() => {
    if (typeof document === "undefined") return;
    const restore = applyBrandTheme(document.documentElement, themeBrand);
    document.title = APP_TITLE;
    return restore;
  }, [themeBrand]);

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (!isResizing) return;
      const sidebarLeft = sidebarRef.current?.getBoundingClientRect().left ?? 0;
      const newWidth = e.clientX - sidebarLeft;
      if (newWidth >= MIN_WIDTH && newWidth <= MAX_WIDTH) setSidebarWidth(newWidth);
    };
    const handleMouseUp = () => setIsResizing(false);
    if (isResizing) {
      document.addEventListener("mousemove", handleMouseMove);
      document.addEventListener("mouseup", handleMouseUp);
      document.body.style.cursor = "col-resize";
      document.body.style.userSelect = "none";
    }
    return () => {
      document.removeEventListener("mousemove", handleMouseMove);
      document.removeEventListener("mouseup", handleMouseUp);
      document.body.style.cursor = "";
      document.body.style.userSelect = "";
    };
  }, [isResizing, setSidebarWidth]);

  return (
    <>
      <div className="relative" ref={sidebarRef}>
        <Sidebar collapsible="icon" variant="floating" disableTransition={isResizing}>
          <SidebarHeader className="border-b border-sidebar-border/70 px-3 py-4">
            <div className="flex w-full items-center gap-3 px-1">
              <button
                onClick={toggleSidebar}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-sidebar-border/70 bg-background/80 shadow-sm transition-colors hover:bg-sidebar-accent focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-background"
                aria-label="Toggle navigation"
              >
                <PanelLeft className="h-4 w-4 text-muted-foreground" />
              </button>
              {!isCollapsed && (
                <div className="flex min-w-0 flex-1 flex-col gap-2">
                  <span className="block text-[11px] font-medium uppercase tracking-[0.24em] text-muted-foreground">
                    Gestão operacional
                  </span>
                  <div className="flex min-w-0 items-center gap-2">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-sidebar-border bg-sidebar-accent/40 shadow-sm">
                      <img src={APP_LOGO_URL} alt={APP_NAME} className="h-full w-full object-contain p-1" />
                    </div>
                    <div className="min-w-0">
                      <span className="block truncate font-semibold tracking-tight text-foreground">
                        {APP_NAME}
                      </span>
                      <span className="block truncate text-[11px] text-muted-foreground">
                        Painel do gerente
                      </span>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </SidebarHeader>

          <SidebarContent className="px-2 py-2">
            <SidebarMenu className="space-y-1 px-1 py-1">
              {menuItems.map(item => {
                const isActive = location === item.path;
                return (
                  <SidebarMenuItem key={item.path}>
                    <SidebarMenuButton
                      isActive={isActive}
                      onClick={() => setLocation(item.path)}
                      tooltip={item.label}
                      className="h-11 rounded-xl px-3 font-normal transition-all duration-200"
                    >
                      <item.icon className={`h-4 w-4 ${isActive ? "text-primary" : ""}`} />
                      <span>{item.label}</span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                );
              })}
            </SidebarMenu>
          </SidebarContent>

          <SidebarFooter className="px-3 pb-4 pt-2">
            <div className="flex items-center gap-3 rounded-2xl border border-sidebar-border/70 bg-background/70 px-3 py-3 shadow-sm">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full bg-primary/15">
                <img src={APP_LOGO_URL} alt={APP_NAME} className="h-full w-full object-contain p-0.5" />
              </div>
              {!isCollapsed && (
                <div className="flex-1 min-w-0">
                  <p className="truncate text-xs font-medium text-foreground">{APP_NAME}</p>
                  <p className="truncate text-xs text-muted-foreground">Central de operação</p>
                </div>
              )}
            </div>
          </SidebarFooter>
        </Sidebar>

        <div
          className={`absolute top-0 right-0 w-1 h-full cursor-col-resize hover:bg-primary/20 transition-colors ${isCollapsed ? "hidden" : ""}`}
          onMouseDown={() => { if (!isCollapsed) setIsResizing(true); }}
          style={{ zIndex: 50 }}
        />
      </div>

      <SidebarInset>
        {isMobile && (
          <div className="sticky top-0 z-40 flex min-h-16 items-center justify-between border-b border-border/70 bg-background/90 px-3 shadow-[0_1px_0_rgba(15,23,42,0.04)] backdrop-blur-xl supports-[backdrop-filter]:backdrop-blur">
            <div className="flex min-w-0 items-center gap-3">
              <SidebarTrigger className="h-10 w-10 rounded-xl border border-border/70 bg-card shadow-sm" />
              <div className="min-w-0">
                <span className="block truncate text-sm font-semibold tracking-tight text-foreground">
                  {activeMenuItem?.label ?? APP_NAME}
                </span>
                <span className="block truncate text-[11px] text-muted-foreground">
                  Operação ao vivo
                </span>
              </div>
            </div>
          </div>
        )}
        <div className="flex-1 px-3 py-3 sm:px-4 sm:py-4 lg:px-6 lg:py-6">
          <div className="mx-auto flex w-full max-w-[1680px] flex-1 flex-col gap-6">{children}</div>
        </div>
      </SidebarInset>
    </>
  );
}

