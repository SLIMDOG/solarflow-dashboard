import { useState } from "react";
import { useGetCalendar, useGetContact, useUpdateAppointment } from "@workspace/api-client-react";
import { format, startOfMonth, endOfMonth } from "date-fns";
import { Calendar as BigCalendar, dateFnsLocalizer, View } from "react-big-calendar";
import parse from "date-fns/parse";
import startOfWeek from "date-fns/startOfWeek";
import getDay from "date-fns/getDay";
import enUS from "date-fns/locale/en-US";
import "react-big-calendar/lib/css/react-big-calendar.css";
import { Card } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useAuth } from "@/hooks/use-auth";
import { useLocation } from "wouter";
import { MapPin, Phone, Mail, User, Clock, Calendar, ExternalLink } from "lucide-react";
import { motion } from "framer-motion";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";

const locales = { "en-US": enUS };

const localizer = dateFnsLocalizer({
  format,
  parse,
  startOfWeek,
  getDay,
  locales,
});

function statusColor(status: string) {
  switch (status) {
    case "new": return "bg-blue-500/20 text-blue-300 border-blue-500/30";
    case "confirmed": return "bg-purple-500/20 text-purple-300 border-purple-500/30";
    case "completed": return "bg-green-500/20 text-green-300 border-green-500/30";
    case "canceled": return "bg-gray-500/20 text-gray-300 border-gray-500/30";
    default: return "bg-white/10 text-white/60";
  }
}

function dispositionColor(d: string) {
  switch (d) {
    case "sale": return "bg-green-500/20 text-green-300 border-green-500/30";
    case "no_sale": return "bg-red-500/20 text-red-300 border-red-500/30";
    case "follow_up": return "bg-orange-500/20 text-orange-300 border-orange-500/30";
    case "not_home": return "bg-yellow-500/20 text-yellow-300 border-yellow-500/30";
    default: return "bg-white/10 text-white/60";
  }
}

type CalEvent = {
  id: number;
  title: string;
  start: Date;
  end: Date;
  resource: any;
};

function AppointmentDetailModal({ event, onClose }: { event: CalEvent | null; onClose: () => void }) {
  const { user } = useAuth();
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [updatingDisp, setUpdatingDisp] = useState(false);
  const [selectedDisp, setSelectedDisp] = useState<string>("");

  const appt = event?.resource;
  const updateMutation = useUpdateAppointment();

  const handleUpdateDisposition = async () => {
    if (!appt || !selectedDisp) return;
    try {
      await updateMutation.mutateAsync({ id: appt.appointment_id, data: { disposition: selectedDisp as any } });
      toast({ title: "Disposition updated", description: `Marked as ${selectedDisp.replace("_", " ")}` });
      queryClient.invalidateQueries();
      setUpdatingDisp(false);
      onClose();
    } catch {
      toast({ title: "Failed to update", variant: "destructive" });
    }
  };

  if (!event || !appt) return null;

  return (
    <Dialog open={!!event} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="bg-background/95 backdrop-blur-2xl border border-white/10 rounded-2xl shadow-2xl max-w-lg">
        <DialogHeader>
          <DialogTitle className="text-xl font-display text-white flex items-center gap-2">
            <Calendar className="w-5 h-5 text-primary" />
            Appointment Details
          </DialogTitle>
        </DialogHeader>

        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          className="space-y-4 mt-2"
        >
          {/* Status / Disposition badges */}
          <div className="flex gap-2 flex-wrap">
            <Badge className={`border ${statusColor(appt.status)}`}>
              {appt.status === "completed" ? "Sits" : appt.status}
            </Badge>
            {appt.disposition && (
              <Badge className={`border ${dispositionColor(appt.disposition)}`}>
                {appt.disposition.replace("_", " ")}
              </Badge>
            )}
          </div>

          {/* Contact info */}
          <div className="space-y-3 p-4 rounded-xl bg-white/5 border border-white/5">
            <div className="flex items-center gap-2">
              <User className="w-4 h-4 text-primary shrink-0" />
              <span className="font-semibold text-white text-lg">{appt.contact_name}</span>
            </div>
            {appt.contact?.address && (
              <div className="flex items-start gap-2">
                <MapPin className="w-4 h-4 text-muted-foreground shrink-0 mt-0.5" />
                <span className="text-sm text-muted-foreground">{appt.contact?.address || "No address"}</span>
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

          {/* Appointment info */}
          <div className="grid grid-cols-2 gap-3">
            <div className="p-3 rounded-xl bg-white/5 border border-white/5">
              <p className="text-xs text-muted-foreground mb-1">Date & Time</p>
              <p className="font-semibold text-white text-sm">{format(parse(appt.date, "yyyy-MM-dd", new Date()), "MMM d, yyyy")}</p>
              <p className="text-primary text-sm font-medium">{appt.time_slot}</p>
            </div>
            <div className="p-3 rounded-xl bg-white/5 border border-white/5">
              <p className="text-xs text-muted-foreground mb-1">Assigned Closer</p>
              <p className="font-semibold text-white text-sm">{appt.closer_name || "Unassigned"}</p>
              <p className="text-xs text-muted-foreground">Set by {appt.setter_name || "Unknown"}</p>
            </div>
          </div>

          {/* Images */}
          {appt.contact?.images && appt.contact.images.length > 0 && (
            <div>
              <p className="text-xs text-muted-foreground mb-2">Uploaded Images</p>
              <div className="flex gap-2 flex-wrap">
                {appt.contact.images.map((img: string, i: number) => (
                  <img key={i} src={img} alt="utility bill" className="w-16 h-16 object-cover rounded-lg border border-white/10" />
                ))}
              </div>
            </div>
          )}

          {/* Update disposition (closers/managers/owners) */}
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
                  <Button variant="ghost" onClick={() => setUpdatingDisp(false)} className="rounded-xl">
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

          {/* Actions */}
          <div className="flex gap-3 pt-1">
            {appt.contact_id && (
              <Button
                className="flex-1 bg-primary/10 hover:bg-primary/20 text-primary border border-primary/20 rounded-xl"
                onClick={() => { setLocation(`/contacts/${appt.contact_id}`); onClose(); }}
              >
                <ExternalLink className="w-4 h-4 mr-2" />
                View Full Contact
              </Button>
            )}
          </div>
        </motion.div>
      </DialogContent>
    </Dialog>
  );
}

export default function CalendarPage() {
  const { user } = useAuth();
  const [currentDate, setCurrentDate] = useState(new Date());
  const [view, setView] = useState<View>("month");
  const [selectedEvent, setSelectedEvent] = useState<CalEvent | null>(null);

  const start = format(startOfMonth(currentDate), "yyyy-MM-dd");
  const end = format(endOfMonth(currentDate), "yyyy-MM-dd");

  const { data: events } = useGetCalendar({ start, end });

  const calendarEvents: CalEvent[] = events?.map(e => {
    const startDateTimeStr = `${e.date} ${e.time_slot}`;
    const startDate = parse(startDateTimeStr, "yyyy-MM-dd h:mm a", new Date());
    const endDate = new Date(startDate.getTime() + 60 * 60 * 1000);
    const isBlocked = (e as any).appointment_type === "blocked";
    return {
      id: e.id,
      title: isBlocked ? `🚫 Blocked — ${e.time_slot}` : e.contact_name,
      start: startDate,
      end: endDate,
      resource: e,
    };
  }) || [];

  const eventStyleGetter = (event: CalEvent) => {
    const isBlocked = (event.resource as any).appointment_type === "blocked";
    const status = event.resource.status;
    const disp = event.resource.disposition;

    if (isBlocked) {
      return {
        style: {
          backgroundColor: "rgba(100, 116, 139, 0.25)",
          border: "1px solid rgba(100,116,139,0.4)",
          color: "rgba(200,210,220,0.7)",
          borderRadius: "6px",
          fontSize: "11px",
          fontWeight: "500",
          cursor: "pointer",
          textDecoration: "none",
          fontStyle: "italic",
        },
      };
    }

    let bg = "rgba(30, 58, 138, 0.6)";
    if (disp) {
      if (disp === "sale") bg = "rgba(34, 197, 94, 0.3)";
      else if (disp === "no_sale") bg = "rgba(239, 68, 68, 0.3)";
      else if (disp === "follow_up") bg = "rgba(249, 115, 22, 0.3)";
      else if (disp === "not_home") bg = "rgba(234, 179, 8, 0.3)";
    } else {
      if (status === "new") bg = "rgba(14, 165, 233, 0.3)";
      else if (status === "confirmed") bg = "rgba(139, 92, 246, 0.3)";
      else if (status === "completed") bg = "rgba(34, 197, 94, 0.3)";
      else if (status === "canceled") bg = "rgba(100, 116, 139, 0.3)";
    }

    return {
      style: {
        backgroundColor: bg,
        border: "1px solid rgba(255,255,255,0.1)",
        color: "white",
        borderRadius: "6px",
        fontSize: "12px",
        fontWeight: "500",
        cursor: "pointer",
      },
    };
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-500 h-[calc(100vh-6rem)] flex flex-col">
      <div>
        <h1 className="text-3xl font-display font-bold text-white">
          {user?.role === "setter" ? "My Appointments" : "Master Calendar"}
        </h1>
        <p className="text-muted-foreground mt-1">
          {user?.role === "setter"
            ? "Your scheduled appointments — read-only view."
            : "Click any appointment to view details."}
        </p>
      </div>

      <Card className="glass-panel border-white/5 p-4 flex-1 overflow-hidden">
        <BigCalendar
          localizer={localizer}
          events={calendarEvents}
          startAccessor="start"
          endAccessor="end"
          style={{ height: "100%" }}
          date={currentDate}
          onNavigate={(date) => setCurrentDate(date)}
          view={view}
          onView={(newView) => setView(newView)}
          eventPropGetter={eventStyleGetter}
          views={["month", "week", "day", "agenda"]}
          tooltipAccessor={(e: CalEvent) => `${e.resource.contact_name} • Closer: ${e.resource.closer_name || "Unassigned"}`}
          onSelectEvent={(event: CalEvent) => setSelectedEvent(event)}
        />
      </Card>

      <AppointmentDetailModal event={selectedEvent} onClose={() => setSelectedEvent(null)} />
    </div>
  );
}
