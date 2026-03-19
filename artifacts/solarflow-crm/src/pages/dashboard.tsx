import { useAuth } from "@/hooks/use-auth";
import { useGetDashboardStats, useGetStandings, useGetActivityFeed, GetDashboardStatsPeriod } from "@workspace/api-client-react";
import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { CalendarDays, TrendingUp, CheckCircle2, XCircle, Clock } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";
import { Skeleton } from "@/components/ui/skeleton";

export default function Dashboard() {
  const { user } = useAuth();
  const [period, setPeriod] = useState<GetDashboardStatsPeriod>("week");

  const { data: stats, isLoading: statsLoading } = useGetDashboardStats({ period });
  const { data: standings, isLoading: standingsLoading } = useGetStandings({ period });
  const { data: activities, isLoading: activityLoading } = useGetActivityFeed({ limit: 10 });

  const kpis = [
    { title: "Total Appts", value: stats?.total_appointments || 0, icon: CalendarDays, color: "text-blue-400" },
    { title: "Completed", value: stats?.completed_appointments || 0, icon: CheckCircle2, color: "text-purple-400" },
    { title: "Sales", value: stats?.sales || 0, icon: TrendingUp, color: "text-green-400" },
    { title: "Close Rate", value: `${stats?.close_rate || 0}%`, icon: TrendingUp, color: "text-primary" },
    { title: "Sit Rate", value: `${stats?.sit_rate || 0}%`, icon: Clock, color: "text-yellow-400" },
    { title: "Canceled", value: stats?.canceled_appointments || 0, icon: XCircle, color: "text-red-400" },
  ];

  const chartData = [
    { name: "New", count: stats?.new_appointments || 0 },
    { name: "Completed", count: stats?.completed_appointments || 0 },
    { name: "Sales", count: stats?.sales || 0 },
    { name: "Canceled", count: stats?.canceled_appointments || 0 },
  ];

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-4xl font-display font-bold text-white tracking-tight">Command Center</h1>
          <p className="text-muted-foreground mt-1">Welcome back, {user?.name}. Here's what's happening.</p>
        </div>
        <Select value={period} onValueChange={(v) => setPeriod(v as GetDashboardStatsPeriod)}>
          <SelectTrigger className="w-[180px] bg-card/60 backdrop-blur-md border-white/10 text-white rounded-xl">
            <SelectValue placeholder="Select period" />
          </SelectTrigger>
          <SelectContent className="bg-popover border-white/10">
            <SelectItem value="today">Today</SelectItem>
            <SelectItem value="week">This Week</SelectItem>
            <SelectItem value="month">This Month</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
        {statsLoading ? (
          Array(6).fill(0).map((_, i) => <Skeleton key={i} className="h-28 rounded-2xl glass-panel" />)
        ) : (
          kpis.map((kpi, i) => (
            <Card key={i} className="glass-panel border-white/5 rounded-2xl overflow-hidden group hover:border-white/20 transition-all duration-300">
              <CardContent className="p-5 flex flex-col justify-between h-full">
                <div className="flex justify-between items-start">
                  <p className="text-sm font-medium text-muted-foreground">{kpi.title}</p>
                  <kpi.icon className={`w-5 h-5 ${kpi.color} opacity-80 group-hover:opacity-100 transition-opacity`} />
                </div>
                <p className="text-3xl font-display font-bold text-white mt-4">{kpi.value}</p>
              </CardContent>
            </Card>
          ))
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Main Chart */}
        <Card className="glass-panel border-white/5 rounded-2xl lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-xl font-display text-white">Pipeline Overview</CardTitle>
          </CardHeader>
          <CardContent className="h-[300px]">
             {statsLoading ? (
               <div className="w-full h-full flex items-center justify-center text-muted-foreground">Loading chart...</div>
             ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.1)" vertical={false} />
                  <XAxis dataKey="name" stroke="rgba(255,255,255,0.5)" tick={{fill: 'rgba(255,255,255,0.7)'}} axisLine={false} tickLine={false} />
                  <YAxis stroke="rgba(255,255,255,0.5)" tick={{fill: 'rgba(255,255,255,0.7)'}} axisLine={false} tickLine={false} />
                  <Tooltip 
                    cursor={{fill: 'rgba(255,255,255,0.05)'}}
                    contentStyle={{ backgroundColor: 'rgba(15, 23, 42, 0.9)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '12px', backdropFilter: 'blur(10px)' }}
                  />
                  <Bar dataKey="count" fill="var(--color-primary)" radius={[6, 6, 0, 0]} maxBarSize={50} />
                </BarChart>
              </ResponsiveContainer>
             )}
          </CardContent>
        </Card>

        {/* Activity Feed */}
        <Card className="glass-panel border-white/5 rounded-2xl">
          <CardHeader>
            <CardTitle className="text-xl font-display text-white flex items-center gap-2">
              <Clock className="w-5 h-5 text-primary" />
              Recent Activity
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-6 h-[260px] overflow-y-auto pr-2">
              {activityLoading ? (
                 Array(4).fill(0).map((_, i) => (
                   <div key={i} className="flex gap-3"><Skeleton className="w-2 h-2 rounded-full mt-2" /><div className="space-y-2 flex-1"><Skeleton className="h-4 w-full" /><Skeleton className="h-3 w-20" /></div></div>
                 ))
              ) : activities?.length === 0 ? (
                <p className="text-muted-foreground text-center py-8">No recent activity.</p>
              ) : (
                activities?.map((activity) => (
                  <div key={activity.id} className="relative pl-6 before:absolute before:left-2 before:top-2 before:bottom-[-24px] before:w-[1px] before:bg-white/10 last:before:hidden">
                    <div className="absolute left-[3px] top-1.5 w-2 h-2 rounded-full bg-primary shadow-[0_0_8px_rgba(14,165,233,0.8)]" />
                    <p className="text-sm text-white/90 leading-tight">
                      <span className="font-semibold text-white">{activity.user_name}</span> {activity.message}
                    </p>
                    <p className="text-xs text-muted-foreground mt-1">
                      {formatDistanceToNow(new Date(activity.timestamp), { addSuffix: true })}
                    </p>
                  </div>
                ))
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Standings */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        <Card className="glass-panel border-white/5 rounded-2xl">
          <CardHeader>
            <CardTitle className="text-xl font-display text-white">Closers Standings</CardTitle>
          </CardHeader>
          <CardContent>
             {standingsLoading ? <Skeleton className="h-[200px] w-full" /> : (
               <div className="space-y-4">
                 {standings?.closers.map((c, idx) => (
                   <div key={c.user_id} className="flex items-center justify-between p-3 rounded-xl bg-white/5 hover:bg-white/10 transition-colors">
                     <div className="flex items-center gap-3">
                       <div className={`w-8 h-8 rounded-full flex items-center justify-center font-bold text-sm ${idx === 0 ? 'bg-yellow-500/20 text-yellow-400 border border-yellow-500/30' : 'bg-white/10 text-white/60'}`}>
                         {c.rank}
                       </div>
                       <div>
                         <p className="font-semibold text-white">{c.user_name}</p>
                         <p className="text-xs text-muted-foreground">{c.sales} Sales • {c.close_rate}% Close</p>
                       </div>
                     </div>
                     <div className="text-right">
                       <p className="font-bold text-primary">{c.total} Appts</p>
                     </div>
                   </div>
                 ))}
               </div>
             )}
          </CardContent>
        </Card>

        <Card className="glass-panel border-white/5 rounded-2xl">
          <CardHeader>
            <CardTitle className="text-xl font-display text-white">Setters Standings</CardTitle>
          </CardHeader>
          <CardContent>
             {standingsLoading ? <Skeleton className="h-[200px] w-full" /> : (
               <div className="space-y-4">
                 {standings?.setters.map((s, idx) => (
                   <div key={s.user_id} className="flex items-center justify-between p-3 rounded-xl bg-white/5 hover:bg-white/10 transition-colors">
                     <div className="flex items-center gap-3">
                       <div className={`w-8 h-8 rounded-full flex items-center justify-center font-bold text-sm ${idx === 0 ? 'bg-blue-500/20 text-blue-400 border border-blue-500/30' : 'bg-white/10 text-white/60'}`}>
                         {s.rank}
                       </div>
                       <div>
                         <p className="font-semibold text-white">{s.user_name}</p>
                         <p className="text-xs text-muted-foreground">{s.sit_rate}% Sit Rate</p>
                       </div>
                     </div>
                     <div className="text-right">
                       <p className="font-bold text-primary">{s.total} Appts</p>
                     </div>
                   </div>
                 ))}
               </div>
             )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
