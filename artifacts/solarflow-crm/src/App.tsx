import { useEffect } from "react";
import { Switch, Route, Router as WouterRouter, useLocation } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider, useAuth } from "@/hooks/use-auth";
import { setupFetchInterceptor } from "@/lib/fetch-interceptor";
import { Layout } from "@/components/layout";

// Pages
import Login from "@/pages/login";
import Dashboard from "@/pages/dashboard";
import ContactsList from "@/pages/contacts/list";
import ContactDetail from "@/pages/contacts/detail";
import AppointmentsList from "@/pages/appointments/list";
import CalendarPage from "@/pages/calendar";
import MapPage from "@/pages/map";
import AvailabilityPage from "@/pages/availability";
import UsersPage from "@/pages/users";
import NotFound from "@/pages/not-found";
import SignupPage from "@/pages/signup";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

// Setup fetch interceptor before rendering app
setupFetchInterceptor();

function ProtectedRoute({ component: Component, allowedRoles }: { component: any, allowedRoles?: string[] }) {
  const { isAuthenticated, isLoading, user } = useAuth();
  const [, setLocation] = useLocation();

  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      setLocation("/login");
    }
  }, [isLoading, isAuthenticated, setLocation]);

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  if (!isAuthenticated) return null;

  if (allowedRoles && user && user.role !== "owner" && !allowedRoles.includes(user.role)) {
    return (
      <div className="flex flex-col items-center justify-center h-full text-center p-8">
        <h2 className="text-2xl font-bold text-white mb-2">Access Denied</h2>
        <p className="text-muted-foreground">You don't have permission to view this page.</p>
      </div>
    );
  }

  return <Component />;
}

function RootRedirect() {
  const [, setLocation] = useLocation();
  useEffect(() => { setLocation('/dashboard'); }, [setLocation]);
  return null;
}

const ProtectedDashboard = () => <ProtectedRoute component={Dashboard} />;
const ProtectedContacts = () => <ProtectedRoute component={ContactsList} />;
const ProtectedContactDetail = () => <ProtectedRoute component={ContactDetail} />;
const ProtectedAppointments = () => <ProtectedRoute component={AppointmentsList} />;
const ProtectedCalendar = () => <ProtectedRoute component={CalendarPage} />;
const ProtectedMap = () => <ProtectedRoute component={MapPage} allowedRoles={["setter", "team_lead", "manager", "owner"]} />;
const ProtectedAvailability = () => <ProtectedRoute component={AvailabilityPage} allowedRoles={["closer"]} />;
const ProtectedUsers = () => <ProtectedRoute component={UsersPage} allowedRoles={["manager", "owner"]} />;

function Router() {
  return (
    <Switch>
      <Route path="/" component={RootRedirect} />
      <Route path="/login" component={Login} />
      <Route path="/signup" component={SignupPage} />
      <Route path="/dashboard" component={ProtectedDashboard} />
      <Route path="/contacts" component={ProtectedContacts} />
      <Route path="/contacts/:id" component={ProtectedContactDetail} />
      <Route path="/appointments" component={ProtectedAppointments} />
      <Route path="/calendar" component={ProtectedCalendar} />
      <Route path="/map" component={ProtectedMap} />
      <Route path="/availability" component={ProtectedAvailability} />
      <Route path="/users" component={ProtectedUsers} />
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  // Force dark mode on body
  useEffect(() => {
    document.documentElement.classList.add('dark');
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
          <AuthProvider>
            <Layout>
              <Router />
            </Layout>
          </AuthProvider>
        </WouterRouter>
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
