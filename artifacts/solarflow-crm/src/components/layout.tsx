import { ReactNode, useState, useRef, useEffect } from "react";
import { Link, useLocation } from "wouter";
import { useAuth } from "@/hooks/use-auth";
import {
  LayoutDashboard,
  Users,
  Calendar,
  Map as MapIcon,
  Settings,
  LogOut,
  Sun,
  Contact2,
  CalendarDays,
  Bell,
  Menu,
  X,
  CheckCheck,
  CalendarPlus,
  MapPin,
  UserCheck,
  Zap,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { useNotifications, useUnreadCount, useMarkRead, useMarkAllRead } from "@workspace/api-client-react";
import { formatDistanceToNow } from "date-fns";

interface LayoutProps {
  children: ReactNode;
}

const NOTIF_ICONS: Record<string, React.FC<{ className?: string }>> = {
  appointment_assigned: CalendarPlus,
  check_in: MapPin,
  follow_up_created: CalendarDays,
  appointment_updated: CalendarDays,
};

function NotificationBell() {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const { data: countData } = useUnreadCount();
  const { data: notifs } = useNotifications();
  const markRead = useMarkRead();
  const markAllRead = useMarkAllRead();

  const unread = countData?.count || 0;

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleMarkRead = (id: number) => {
    markRead.mutate(id);
  };

  const handleMarkAll = () => {
    markAllRead.mutate();
  };

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen(!open)}
        className="relative w-9 h-9 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center text-muted-foreground hover:text-white hover:bg-white/10 transition-all"
      >
        <Bell className="w-4 h-4" />
        {unread > 0 && (
          <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-primary text-white text-[10px] font-bold flex items-center justify-center shadow-lg shadow-primary/30">
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: -4 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: -4 }}
            transition={{ duration: 0.15 }}
            className="absolute right-0 top-full mt-2 w-80 z-50 bg-card/98 backdrop-blur-2xl border border-white/10 rounded-2xl shadow-2xl overflow-hidden"
          >
            <div className="flex items-center justify-between px-4 py-3 border-b border-white/5">
              <span className="text-sm font-semibold text-white">Notifications</span>
              {unread > 0 && (
                <button
                  onClick={handleMarkAll}
                  className="text-xs text-primary hover:text-primary/80 flex items-center gap-1 transition-colors"
                >
                  <CheckCheck className="w-3 h-3" /> Mark all read
                </button>
              )}
            </div>

            <div className="max-h-80 overflow-y-auto">
              {!notifs || notifs.length === 0 ? (
                <div className="px-4 py-8 text-center text-muted-foreground text-sm">
                  <Bell className="w-8 h-8 mx-auto mb-2 opacity-30" />
                  <p>You're all caught up!</p>
                </div>
              ) : (
                notifs.slice(0, 20).map(n => {
                  const Icon = NOTIF_ICONS[n.type] || Zap;
                  return (
                    <div
                      key={n.id}
                      onClick={() => !n.is_read && handleMarkRead(n.id)}
                      className={`px-4 py-3 border-b border-white/5 last:border-0 cursor-pointer hover:bg-white/5 transition-colors ${!n.is_read ? "bg-primary/5" : ""}`}
                    >
                      <div className="flex items-start gap-3">
                        <div className={`w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0 mt-0.5 ${!n.is_read ? "bg-primary/20" : "bg-white/5"}`}>
                          <Icon className={`w-3.5 h-3.5 ${!n.is_read ? "text-primary" : "text-muted-foreground"}`} />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className={`text-xs font-semibold ${n.is_read ? "text-white/60" : "text-white"}`}>{n.title}</p>
                          <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2">{n.message}</p>
                          <p className="text-[10px] text-white/30 mt-1">{formatDistanceToNow(new Date(n.created_at), { addSuffix: true })}</p>
                        </div>
                        {!n.is_read && <div className="w-2 h-2 rounded-full bg-primary flex-shrink-0 mt-1.5" />}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export function Layout({ children }: LayoutProps) {
  const { user, logout } = useAuth();
  const [location] = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);

  if (!user) return <>{children}</>;

  const navItems = [
    { name: "Dashboard",       href: "/dashboard",    icon: LayoutDashboard, roles: ["setter", "closer", "team_lead", "manager", "owner"] },
    { name: "Leads",           href: "/contacts",     icon: Contact2,        roles: ["setter", "closer", "team_lead", "manager", "owner"] },
    { name: "Appointments",    href: "/appointments", icon: CalendarDays,    roles: ["setter", "closer", "team_lead", "manager", "owner"] },
    { name: "Calendar",        href: "/calendar",     icon: Calendar,        roles: ["setter", "closer", "team_lead", "manager", "owner"] },
    { name: "Canvassing Map",  href: "/map",          icon: MapIcon,         roles: ["setter", "team_lead", "manager", "owner"] },
    { name: "My Availability", href: "/availability", icon: Settings,        roles: ["closer"] },
    { name: "Team Management", href: "/users",        icon: Users,           roles: ["manager", "owner"] },
  ];

  const allowedNavItems = navItems.filter(item => item.roles.includes(user.role));

  const SidebarContent = () => (
    <>
      <div className="h-16 md:h-20 flex items-center px-6 border-b border-white/5 flex-shrink-0">
        <div className="flex items-center gap-3 flex-1">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-primary to-accent flex items-center justify-center shadow-lg shadow-primary/20">
            <Sun className="w-6 h-6 text-white" />
          </div>
          <span className="font-display font-bold text-xl tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-white to-white/70">
            SolarFlow
          </span>
        </div>
        <button
          className="md:hidden text-muted-foreground hover:text-white"
          onClick={() => setMobileOpen(false)}
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto py-6 px-4 space-y-1">
        {allowedNavItems.map((item) => {
          const isActive = location === item.href || location.startsWith(item.href + "/");
          return (
            <Link key={item.name} href={item.href}>
              <div
                className={`
                  flex items-center gap-3 px-4 py-3 rounded-xl transition-all duration-200 cursor-pointer
                  ${isActive
                    ? "bg-primary/10 text-primary border border-primary/20 shadow-[0_0_20px_rgba(14,165,233,0.12)]"
                    : "text-muted-foreground hover:text-white hover:bg-white/5 border border-transparent"
                  }
                `}
                onClick={() => setMobileOpen(false)}
              >
                <item.icon className={`w-5 h-5 flex-shrink-0 ${isActive ? "text-primary" : ""}`} />
                <span className="font-medium text-sm">{item.name}</span>
                {isActive && <div className="ml-auto w-1.5 h-1.5 rounded-full bg-primary" />}
              </div>
            </Link>
          );
        })}
      </nav>

      <div className="flex-shrink-0 p-4 border-t border-white/5 bg-white/[0.02]">
        <div className="flex items-center gap-3 mb-3">
          <Avatar className="h-9 w-9 border-2 border-white/10">
            <AvatarFallback className="bg-primary/20 text-primary font-bold text-sm">
              {user.name.substring(0, 2).toUpperCase()}
            </AvatarFallback>
          </Avatar>
          <div className="overflow-hidden flex-1 min-w-0">
            <p className="text-sm font-semibold text-white truncate">{user.name}</p>
            <p className="text-xs text-muted-foreground capitalize truncate">
              {user.role.replace(/_/g, " ")}
            </p>
          </div>
        </div>
        <Button
          variant="ghost"
          size="sm"
          className="w-full justify-start text-muted-foreground hover:text-destructive hover:bg-destructive/10 rounded-lg text-xs"
          onClick={logout}
        >
          <LogOut className="w-3.5 h-3.5 mr-2" />
          Logout
        </Button>
      </div>
    </>
  );

  return (
    <div className="h-screen flex bg-background text-foreground overflow-hidden">
      <div
        className="fixed inset-0 z-0 pointer-events-none"
        style={{
          background: `
            radial-gradient(ellipse 70% 50% at 10% 10%, rgba(14,165,233,0.05) 0%, transparent 60%),
            radial-gradient(ellipse 60% 40% at 90% 90%, rgba(139,92,246,0.04) 0%, transparent 60%)
          `,
        }}
      />

      {/* Desktop sidebar */}
      <aside className="relative z-20 hidden md:flex w-64 flex-shrink-0 border-r border-white/10 bg-card/50 backdrop-blur-xl flex-col shadow-2xl">
        <SidebarContent />
      </aside>

      {/* Mobile overlay + slide-in drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-30 bg-black/60 backdrop-blur-sm md:hidden"
              onClick={() => setMobileOpen(false)}
            />
            <motion.aside
              initial={{ x: "-100%" }}
              animate={{ x: 0 }}
              exit={{ x: "-100%" }}
              transition={{ type: "spring", damping: 30, stiffness: 300 }}
              className="fixed left-0 top-0 bottom-0 z-40 w-72 bg-card/95 backdrop-blur-2xl border-r border-white/10 flex flex-col shadow-2xl md:hidden"
            >
              <SidebarContent />
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      {/* Main area */}
      <main className="relative z-10 flex-1 overflow-y-auto flex flex-col">
        {/* Mobile top bar */}
        <div className="md:hidden flex-shrink-0 h-14 flex items-center justify-between px-4 border-b border-white/5 bg-card/50 backdrop-blur-xl">
          <button
            onClick={() => setMobileOpen(true)}
            className="w-9 h-9 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center text-muted-foreground hover:text-white transition-colors"
          >
            <Menu className="w-5 h-5" />
          </button>
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-primary to-accent flex items-center justify-center">
              <Sun className="w-4 h-4 text-white" />
            </div>
            <span className="font-display font-bold text-base text-white">SolarFlow</span>
          </div>
          <NotificationBell />
        </div>

        {/* Desktop notification bar — top right */}
        <div className="hidden md:flex absolute top-4 right-6 z-20">
          <NotificationBell />
        </div>

        <motion.div
          key={location}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, ease: "easeOut" }}
          className="p-4 md:p-8 max-w-7xl mx-auto w-full"
        >
          {children}
        </motion.div>
      </main>
    </div>
  );
}
