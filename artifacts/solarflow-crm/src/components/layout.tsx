import { ReactNode } from "react";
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
  CalendarDays
} from "lucide-react";
import { motion } from "framer-motion";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";

interface LayoutProps {
  children: ReactNode;
}

export function Layout({ children }: LayoutProps) {
  const { user, logout } = useAuth();
  const [location] = useLocation();

  if (!user) return <>{children}</>;

  const navItems = [
    { name: "Dashboard",       href: "/dashboard",    icon: LayoutDashboard, roles: ["setter", "closer", "team_lead", "manager"] },
    { name: "Leads",           href: "/contacts",     icon: Contact2,        roles: ["setter", "closer", "team_lead", "manager"] },
    { name: "Appointments",    href: "/appointments", icon: CalendarDays,    roles: ["setter", "closer", "team_lead", "manager"] },
    { name: "Calendar",        href: "/calendar",     icon: Calendar,        roles: ["setter", "closer", "team_lead", "manager"] },
    { name: "Canvassing Map",  href: "/map",          icon: MapIcon,         roles: ["setter", "team_lead", "manager"] },
    { name: "My Availability", href: "/availability", icon: Settings,        roles: ["closer"] },
    { name: "Team Management", href: "/users",        icon: Users,           roles: ["manager"] },
  ];

  const allowedNavItems = navItems.filter(item => item.roles.includes(user.role));

  return (
    <div className="h-screen flex bg-background text-foreground overflow-hidden">

      {/* Fixed parallax background — stays put while content scrolls */}
      <div
        className="fixed inset-0 z-0 pointer-events-none"
        style={{
          background: `
            radial-gradient(ellipse 70% 50% at 10% 10%, rgba(14,165,233,0.05) 0%, transparent 60%),
            radial-gradient(ellipse 60% 40% at 90% 90%, rgba(139,92,246,0.04) 0%, transparent 60%)
          `,
        }}
      />

      {/* Sidebar — fixed height, never scrolls */}
      <aside className="relative z-20 w-64 flex-shrink-0 border-r border-white/10 bg-card/50 backdrop-blur-xl flex flex-col shadow-2xl">
        {/* Logo */}
        <div className="h-20 flex items-center px-6 border-b border-white/5 flex-shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-primary to-accent flex items-center justify-center shadow-lg shadow-primary/20">
              <Sun className="w-6 h-6 text-white" />
            </div>
            <span className="font-display font-bold text-xl tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-white to-white/70">
              SolarFlow
            </span>
          </div>
        </div>

        {/* Nav links */}
        <nav className="flex-1 overflow-y-auto py-6 px-4 space-y-1">
          {allowedNavItems.map((item) => {
            const isActive = location === item.href || location.startsWith(item.href + "/");
            return (
              <Link key={item.name} href={item.href}>
                <div className={`
                  flex items-center gap-3 px-4 py-3 rounded-xl transition-all duration-200 cursor-pointer
                  ${isActive
                    ? "bg-primary/10 text-primary border border-primary/20 shadow-[0_0_20px_rgba(14,165,233,0.12)]"
                    : "text-muted-foreground hover:text-white hover:bg-white/5 border border-transparent"
                  }
                `}>
                  <item.icon className={`w-5 h-5 flex-shrink-0 ${isActive ? "text-primary" : ""}`} />
                  <span className="font-medium text-sm">{item.name}</span>
                  {isActive && (
                    <div className="ml-auto w-1.5 h-1.5 rounded-full bg-primary" />
                  )}
                </div>
              </Link>
            );
          })}
        </nav>

        {/* User footer */}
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
      </aside>

      {/* Main scrollable area — independent of sidebar */}
      <main className="relative z-10 flex-1 overflow-y-auto">
        <motion.div
          key={location}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, ease: "easeOut" }}
          className="p-8 max-w-7xl mx-auto"
        >
          {children}
        </motion.div>
      </main>
    </div>
  );
}
