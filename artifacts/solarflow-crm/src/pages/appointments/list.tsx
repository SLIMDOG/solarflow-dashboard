import { useState, useMemo } from "react";
import { useListAppointments, useUpdateAppointment } from "@workspace/api-client-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Calendar as CalendarIcon, MapPin, Clock, Target, Phone, Mail, User, FileText, ExternalLink, ChevronRight, ChevronUp, ChevronDown, ChevronsUpDown } from "lucide-react";
import { format, parse as parseDateFns } from "date-fns";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/hooks/use-auth";
import { useLocation } from "wouter";
import { motion } from "framer-motion";

function parseLocalDate(dateStr: string): Date {
  return parseDateFns(dateStr, "yyyy-MM-dd", new Date());
}

function statusLabel(status: string) {
  if (status === "completed") return "Sits";
  return status.charAt(0).toUpperCase() + status.slice(1);
}

function statusColor(status: string) {
  const colors: Record<string, string> = {
    new: "bg-blue-500/20 text-blue-300 border-blue-500/30",
    confirmed: "bg-purple-500/20 text-purple-300 border-purple-500/30",
    completed: "bg-green-500/20 text-green-300 border-green-500/30",
    canceled: "bg-gray-500/20 text-gray-300 border-gray-500/30",
  };
  return colors[status] || "bg-white/10 text-white";
}

function dispositionColor(d: string) {
  const colors: Record<string, string> = {
    sale: "bg-green-500/20 text-green-300 border-green-500/30",
    no_sale: "bg-red-500/20 text-red-300 border-red-500/30",
    follow_up: "bg-orange-500/20 text-orange-300 border-orange-500/30",
    not_home: "bg-yellow-500/20 text-yellow-300 border-yellow-500/30",
  };
  return colors[d] || "bg-white/10 text-white/60";
}

type Appointment = NonNullable<ReturnType<typeof useListAppointments>["data"]>[number];
type SortKey = "date" | "lead" | "closer" | "status";
type SortDir = "asc" | "desc";

function SortIcon({ col, sortKey, sortDir }: { col: SortKey; sortKey: SortKey; sortDir: SortDir }) {
  if (col !== sortKey) return <ChevronsUpDown className="w-3.5 h-3.5 ml-1 text-white/20" />;
  return sortDir === "asc"
    ? <ChevronUp className="w-3.5 h-3.5 ml-1 text-primary" />
    : <ChevronDown className="w-3.5 h-3.5 ml-1 text-primary" />;
}

function AppointmentDetailModal({ appt, onClose }: { appt: Appointment | null; onClose: () => void }) {
  const { user } = useAuth();
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const updateMutation = useUpdateAppointment();
  const [updatingDisp, setUpdatingDisp] = useState(false);
  const [selectedDisp, setSelectedDisp] = useState("");

  if (!appt) return null;

  const handleUpdateDisposition = async () => {
    if (!selectedDisp) return;
    try {
      await updateMutation.mutateAsync({ id: appt.id, data: { disposition: selectedDisp as any } });
      toast({ title: "Disposition updated" });
      queryClient.invalidateQueries();
      setUpdatingDisp(false);
      onClose();
    } catch {
      toast({ title: "Failed to update", variant: "destructive" });
    }
  };

  return (
    <Dialog open={!!appt} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="bg-background/95 backdrop-blur-2xl border border-white/10 rounded-2xl shadow-2xl max-w-lg max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-xl font-display text-white flex items-center gap-2">
            <CalendarIcon className="w-5 h-5 text-primary" />
            Appointment Details
          </DialogTitle>
        </DialogHeader>

        <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="space-y-4 mt-2">
          <div className="flex gap-2 flex-wrap">
            <Badge className={`border ${statusColor(appt.status)}`}>{statusLabel(appt.status)}</Badge>
            {appt.disposition && (
              <Badge className={`border ${dispositionColor(appt.disposition)}`}>
                {appt.disposition.replace(/_/g, " ")}
              </Badge>
            )}
          </div>

          <div className="space-y-3 p-4 rounded-xl bg-white/5 border border-white/5">
            <div className="flex items-center gap-2">
              <User className="w-4 h-4 text-primary shrink-0" />
              <span className="font-semibold text-white text-lg">{appt.contact?.name || `Lead #${appt.contact_id}`}</span>
            </div>
            {appt.contact?.address && (
              <div className="flex items-start gap-2">
                <MapPin className="w-4 h-4 text-muted-foreground shrink-0 mt-0.5" />
                <span className="text-sm text-muted-foreground">{appt.contact.address}</span>
              </div>
            )}
            {appt.contact?.phone && (
              <div className="flex items-center gap-2">
                <Phone className="w-4 h-4 text-muted-foreground shrink-0" />
                <a href={`tel:${appt.contact.phone}`} className="text-sm text-primary hover:underline">{appt.contact.phone}</a>
              </div>
            )}
            {appt.contact?.email && (
              <div className="flex items-center gap-2">
                <Mail className="w-4 h-4 text-muted-foreground shrink-0" />
                <a href={`mailto:${appt.contact.email}`} className="text-sm text-primary hover:underline">{appt.contact.email}</a>
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="p-3 rounded-xl bg-white/5 border border-white/5">
              <p className="text-xs text-muted-foreground mb-1">Date & Time</p>
              <p className="font-semibold text-white text-sm">{format(parseLocalDate(appt.date), "MMM d, yyyy")}</p>
              <p className="text-primary text-sm font-medium">{appt.time_slot}</p>
            </div>
            <div className="p-3 rounded-xl bg-white/5 border border-white/5">
              <p className="text-xs text-muted-foreground mb-1">Assigned Closer</p>
              <p className="font-semibold text-white text-sm">{appt.closer?.name || "Unassigned"}</p>
              <p className="text-xs text-muted-foreground">Set by {appt.setter?.name || "Unknown"}</p>
            </div>
          </div>

          {appt.notes && (
            <div className="p-3 rounded-xl bg-white/5 border border-white/5">
              <div className="flex items-center gap-2 mb-2">
                <FileText className="w-4 h-4 text-muted-foreground" />
                <p className="text-xs text-muted-foreground">Notes</p>
              </div>
              <p className="text-sm text-white/80">{appt.notes}</p>
            </div>
          )}

          {appt.contact?.images && appt.contact.images.length > 0 && (
            <div>
              <p className="text-xs text-muted-foreground mb-2">Uploaded Images</p>
              <div className="flex gap-2 flex-wrap">
                {(appt.contact.images as string[]).map((img, i) => (
                  <img key={i} src={img} alt="utility" className="w-16 h-16 object-cover rounded-lg border border-white/10" />
                ))}
              </div>
            </div>
          )}

          {(user?.role === "closer" || user?.role === "manager" || user?.role === "owner") && appt.status !== "canceled" && (
            <div className="pt-2 border-t border-white/5">
              {updatingDisp ? (
                <div className="flex gap-2">
                  <Select value={selectedDisp} onValueChange={setSelectedDisp}>
                    <SelectTrigger className="flex-1 bg-white/5 border-white/10 text-white rounded-xl">
                      <SelectValue placeholder="Select disposition" />
                    </SelectTrigger>
                    <SelectContent className="bg-popover border-white/10">
                      <SelectItem value="not_home">Not Home</SelectItem>
                      <SelectItem value="cancelled_door">Cancelled at the Door</SelectItem>
                      <SelectItem value="setter_cancelled">Setter Cancelled</SelectItem>
                      <SelectItem value="not_pitched_other">Not Pitched - Other</SelectItem>
                      <SelectItem value="pitched_prop_shown">Pitched - Prop Shown</SelectItem>
                      <SelectItem value="pitched_prop_not_shown">Pitched - Prop Not Shown</SelectItem>
                      <SelectItem value="homeowner_not_interested">Homeowner Not Interested</SelectItem>
                      <SelectItem value="homeowner_rescheduled">Homeowner Rescheduled</SelectItem>
                      <SelectItem value="closer_missed">Closer Missed</SelectItem>
                    </SelectContent>
                  </Select>
                  <Button onClick={handleUpdateDisposition} disabled={!selectedDisp} className="bg-primary text-white rounded-xl">
                    Save
                  </Button>
                  <Button variant="ghost" onClick={() => setUpdatingDisp(false)} className="rounded-xl text-white">
                    Cancel
                  </Button>
                </div>
              ) : (
                <Button
                  onClick={() => setUpdatingDisp(true)}
                  className="w-full bg-white/5 hover:bg-white/10 border border-white/10 text-white rounded-xl"
                >
                  Update Disposition
                </Button>
              )}
            </div>
          )}

          <div className="flex gap-3 pt-1">
            {appt.contact_id && (
              <Button
                className="flex-1 bg-primary/10 hover:bg-primary/20 text-primary border border-primary/20 rounded-xl"
                onClick={() => { setLocation(`/contacts/${appt.contact_id}`); onClose(); }}
              >
                <ExternalLink className="w-4 h-4 mr-2" />
                View Full Lead
              </Button>
            )}
          </div>
        </motion.div>
      </DialogContent>
    </Dialog>
  );
}

export default function AppointmentsList() {
  const [selectedAppt, setSelectedAppt] = useState<Appointment | null>(null);
  const [sortKey, setSortKey] = useState<SortKey>("date");
  const [sortDir, setSortDir] = useState<SortDir>("asc");
  const { data: appointments, isLoading } = useListAppointments({});

  const handleSort = (col: SortKey) => {
    if (sortKey === col) {
      setSortDir(d => d === "asc" ? "desc" : "asc");
    } else {
      setSortKey(col);
      setSortDir("asc");
    }
  };

  const sorted = useMemo(() => {
    if (!appointments) return [];
    return [...appointments].sort((a, b) => {
      let valA = "", valB = "";
      switch (sortKey) {
        case "date":
          valA = `${a.date} ${a.time_slot}`;
          valB = `${b.date} ${b.time_slot}`;
          break;
        case "lead":
          valA = a.contact?.name || "";
          valB = b.contact?.name || "";
          break;
        case "closer":
          valA = a.closer?.name || "";
          valB = b.closer?.name || "";
          break;
        case "status":
          valA = a.status;
          valB = b.status;
          break;
      }
      const cmp = valA.localeCompare(valB);
      return sortDir === "asc" ? cmp : -cmp;
    });
  }, [appointments, sortKey, sortDir]);

  const thCls = "px-6 py-4 font-medium cursor-pointer select-none hover:text-white transition-colors group";

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-display font-bold text-white">Appointments</h1>
          <p className="text-muted-foreground mt-1">Track and manage your sits.</p>
        </div>
      </div>

      <Card className="glass-panel border-white/5 rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="text-xs uppercase bg-white/5 text-muted-foreground border-b border-white/10">
              <tr>
                <th className={thCls} onClick={() => handleSort("date")}>
                  <span className="flex items-center">
                    Date & Time <SortIcon col="date" sortKey={sortKey} sortDir={sortDir} />
                  </span>
                </th>
                <th className={thCls} onClick={() => handleSort("lead")}>
                  <span className="flex items-center">
                    Lead <SortIcon col="lead" sortKey={sortKey} sortDir={sortDir} />
                  </span>
                </th>
                <th className="px-6 py-4 font-medium">Location</th>
                <th className={thCls} onClick={() => handleSort("closer")}>
                  <span className="flex items-center">
                    Closer <SortIcon col="closer" sortKey={sortKey} sortDir={sortDir} />
                  </span>
                </th>
                <th className={thCls} onClick={() => handleSort("status")}>
                  <span className="flex items-center">
                    Status <SortIcon col="status" sortKey={sortKey} sortDir={sortDir} />
                  </span>
                </th>
                <th className="px-6 py-4 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                Array(5).fill(0).map((_, i) => (
                  <tr key={i} className="border-b border-white/5">
                    <td colSpan={6} className="px-6 py-4">
                      <div className="h-6 bg-white/5 animate-pulse rounded" />
                    </td>
                  </tr>
                ))
              ) : sorted.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-12 text-center text-muted-foreground">
                    No appointments found.
                  </td>
                </tr>
              ) : (
                sorted.map((apt) => (
                  <tr key={apt.id} className="border-b border-white/5 hover:bg-white/[0.02] transition-colors group">
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="flex items-center gap-2 text-white/90 font-medium">
                        <CalendarIcon className="w-4 h-4 text-primary" />
                        {format(parseLocalDate(apt.date), "MMM d, yyyy")}
                      </div>
                      <div className="flex items-center gap-2 text-muted-foreground mt-1 text-xs">
                        <Clock className="w-3 h-3" /> {apt.time_slot}
                      </div>
                    </td>
                    <td className="px-6 py-4 font-medium text-white/90">
                      {apt.contact?.name || `Lead #${apt.contact_id}`}
                    </td>
                    <td className="px-6 py-4 text-muted-foreground">
                      <div className="flex items-center gap-2 max-w-[200px] truncate">
                        <MapPin className="w-4 h-4 shrink-0" />
                        <span className="truncate">{apt.contact?.address || "-"}</span>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      {apt.closer ? (
                        <div className="flex items-center gap-2 text-white/80">
                          <div className="w-6 h-6 rounded-full bg-accent/20 flex items-center justify-center text-[10px] text-accent font-bold">
                            {apt.closer.name.substring(0, 2).toUpperCase()}
                          </div>
                          {apt.closer.name}
                        </div>
                      ) : (
                        <span className="text-yellow-400 text-xs flex items-center gap-1">
                          <Target className="w-3 h-3" /> Pending
                        </span>
                      )}
                    </td>
                    <td className="px-6 py-4">
                      <Badge variant="outline" className={`${statusColor(apt.status)} uppercase text-[10px]`}>
                        {statusLabel(apt.status)}
                      </Badge>
                      {apt.disposition && (
                        <Badge variant="outline" className={`ml-2 ${dispositionColor(apt.disposition)} uppercase text-[10px]`}>
                          {apt.disposition.replace(/_/g, " ")}
                        </Badge>
                      )}
                    </td>
                    <td className="px-6 py-4 text-right">
                      <Button
                        variant="ghost"
                        size="sm"
                        className="text-primary hover:text-primary hover:bg-primary/10 flex items-center gap-1"
                        onClick={() => setSelectedAppt(apt)}
                      >
                        View <ChevronRight className="w-3 h-3" />
                      </Button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>

      <AppointmentDetailModal appt={selectedAppt} onClose={() => setSelectedAppt(null)} />
    </div>
  );
}
