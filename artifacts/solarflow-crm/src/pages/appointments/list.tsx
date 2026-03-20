import { useState } from "react";
import { useListAppointments, useCreateAppointment, useListContacts, useUpdateAppointment } from "@workspace/api-client-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Plus, Calendar as CalendarIcon, MapPin, Clock, Loader2, Target, Phone, Mail, User, FileText, ExternalLink, ChevronRight } from "lucide-react";
import { format } from "date-fns";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/hooks/use-auth";
import { useLocation } from "wouter";
import { motion } from "framer-motion";

const TIME_SLOTS = [
  "10:00 AM", "12:00 PM", "2:00 PM", "4:00 PM", "6:00 PM",
];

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
          {/* Badges */}
          <div className="flex gap-2 flex-wrap">
            <Badge className={`border ${statusColor(appt.status)}`}>{appt.status}</Badge>
            {appt.disposition && (
              <Badge className={`border ${dispositionColor(appt.disposition)}`}>
                {appt.disposition.replace(/_/g, " ")}
              </Badge>
            )}
          </div>

          {/* Contact info */}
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

          {/* Appointment info */}
          <div className="grid grid-cols-2 gap-3">
            <div className="p-3 rounded-xl bg-white/5 border border-white/5">
              <p className="text-xs text-muted-foreground mb-1">Date & Time</p>
              <p className="font-semibold text-white text-sm">{format(new Date(appt.date), "MMM d, yyyy")}</p>
              <p className="text-primary text-sm font-medium">{appt.time_slot}</p>
            </div>
            <div className="p-3 rounded-xl bg-white/5 border border-white/5">
              <p className="text-xs text-muted-foreground mb-1">Assigned Closer</p>
              <p className="font-semibold text-white text-sm">{appt.closer?.name || "Unassigned"}</p>
              <p className="text-xs text-muted-foreground">Set by {appt.setter?.name || "Unknown"}</p>
            </div>
          </div>

          {/* Notes */}
          {appt.notes && (
            <div className="p-3 rounded-xl bg-white/5 border border-white/5">
              <div className="flex items-center gap-2 mb-2">
                <FileText className="w-4 h-4 text-muted-foreground" />
                <p className="text-xs text-muted-foreground">Notes</p>
              </div>
              <p className="text-sm text-white/80">{appt.notes}</p>
            </div>
          )}

          {/* Images */}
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

          {/* Update disposition — closers only */}
          {user?.role === "closer" && appt.status !== "canceled" && (
            <div className="pt-2 border-t border-white/5">
              {updatingDisp ? (
                <div className="flex gap-2">
                  <Select value={selectedDisp} onValueChange={setSelectedDisp}>
                    <SelectTrigger className="flex-1 bg-white/5 border-white/10 text-white rounded-xl">
                      <SelectValue placeholder="Select disposition" />
                    </SelectTrigger>
                    <SelectContent className="bg-popover border-white/10">
                      <SelectItem value="sale">Sale</SelectItem>
                      <SelectItem value="no_sale">No Sale</SelectItem>
                      <SelectItem value="follow_up">Follow Up</SelectItem>
                      <SelectItem value="not_home">Not Home</SelectItem>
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

          {/* Actions */}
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
  const { user } = useAuth();
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [selectedAppt, setSelectedAppt] = useState<Appointment | null>(null);
  const { data: appointments, isLoading } = useListAppointments({});

  const canCreate = user?.role === "setter" || user?.role === "closer" || user?.role === "manager";

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-display font-bold text-white">Appointments</h1>
          <p className="text-muted-foreground mt-1">Schedule and manage your sits.</p>
        </div>
        {canCreate && (
          <Button
            className="bg-primary hover:bg-primary/90 text-primary-foreground rounded-xl shadow-lg shadow-primary/20"
            onClick={() => setIsCreateOpen(true)}
          >
            <Plus className="w-4 h-4 mr-2" /> Book Appointment
          </Button>
        )}
      </div>

      <Card className="glass-panel border-white/5 rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="text-xs uppercase bg-white/5 text-muted-foreground border-b border-white/10">
              <tr>
                <th className="px-6 py-4 font-medium">Date & Time</th>
                <th className="px-6 py-4 font-medium">Lead</th>
                <th className="px-6 py-4 font-medium">Location</th>
                <th className="px-6 py-4 font-medium">Closer</th>
                <th className="px-6 py-4 font-medium">Status</th>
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
              ) : appointments?.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-12 text-center text-muted-foreground">
                    No appointments found.
                  </td>
                </tr>
              ) : (
                appointments?.map((apt) => (
                  <tr key={apt.id} className="border-b border-white/5 hover:bg-white/[0.02] transition-colors group">
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="flex items-center gap-2 text-white/90 font-medium">
                        <CalendarIcon className="w-4 h-4 text-primary" />
                        {format(new Date(apt.date), "MMM d, yyyy")}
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
                        {apt.status}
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

      {/* Appointment detail modal */}
      <AppointmentDetailModal appt={selectedAppt} onClose={() => setSelectedAppt(null)} />

      {/* Book appointment modal */}
      {isCreateOpen && <BookAppointmentDialog onClose={() => setIsCreateOpen(false)} />}
    </div>
  );
}

function BookAppointmentDialog({ onClose }: { onClose: () => void }) {
  const { user } = useAuth();
  const [formData, setFormData] = useState({ contact_id: "", date: "", time_slot: "", notes: "" });
  const { data: contacts } = useListContacts({ limit: 100 });
  const mutation = useCreateAppointment();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const isCloser = user?.role === "closer";

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await mutation.mutateAsync({
        data: {
          contact_id: Number(formData.contact_id),
          date: formData.date,
          time_slot: formData.time_slot,
          notes: formData.notes || undefined,
          ...(isCloser ? { self_assign: true } : {}),
        } as any,
      });
      queryClient.invalidateQueries();
      toast({
        title: "Appointment Booked",
        description: isCloser ? "Assigned to you." : "Auto-assigning a closer...",
      });
      onClose();
    } catch {
      toast({ title: "Error", description: "Failed to book appointment.", variant: "destructive" });
    }
  };

  const inputCls = "bg-white/5 border-white/10 text-white rounded-xl";

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-[500px] bg-background/95 backdrop-blur-xl border-white/10 text-white rounded-2xl">
        <DialogHeader>
          <DialogTitle className="font-display text-2xl">Book Appointment</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-5 py-4">
          {isCloser && (
            <div className="p-3 rounded-xl bg-primary/10 border border-primary/20 text-sm text-primary">
              Self-gen lead — will be assigned to you automatically.
            </div>
          )}
          <div className="space-y-2">
            <Label>Select Lead <span className="text-red-400">*</span></Label>
            <Select value={formData.contact_id} onValueChange={v => setFormData({ ...formData, contact_id: v })}>
              <SelectTrigger className={inputCls}>
                <SelectValue placeholder="Choose a lead..." />
              </SelectTrigger>
              <SelectContent className="bg-popover border-white/10 max-h-[200px]">
                {contacts?.contacts.map(c => (
                  <SelectItem key={c.id} value={c.id.toString()}>{c.name} — {c.address}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Date <span className="text-red-400">*</span></Label>
              <Input
                type="date"
                required
                value={formData.date}
                onChange={e => setFormData({ ...formData, date: e.target.value })}
                className={`${inputCls} [color-scheme:dark]`}
                min={new Date().toISOString().split("T")[0]}
              />
            </div>
            <div className="space-y-2">
              <Label>Time Slot <span className="text-red-400">*</span></Label>
              <Select value={formData.time_slot} onValueChange={v => setFormData({ ...formData, time_slot: v })}>
                <SelectTrigger className={inputCls}><SelectValue placeholder="Pick time" /></SelectTrigger>
                <SelectContent className="bg-popover border-white/10">
                  {TIME_SLOTS.map(t => <SelectItem key={t} value={t}>{t}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-2">
            <Label>Notes</Label>
            <Textarea
              value={formData.notes}
              onChange={e => setFormData({ ...formData, notes: e.target.value })}
              className={`${inputCls} resize-none h-20`}
              placeholder="Context for the closer..."
            />
          </div>

          <div className="flex gap-3 pt-2">
            <Button type="button" variant="ghost" onClick={onClose} className="text-white hover:bg-white/5 rounded-xl">
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={mutation.isPending || !formData.contact_id || !formData.date || !formData.time_slot}
              className="bg-primary hover:bg-primary/90 text-white rounded-xl flex-1"
            >
              {mutation.isPending && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              {isCloser ? "Book & Assign to Me" : "Confirm Booking"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
