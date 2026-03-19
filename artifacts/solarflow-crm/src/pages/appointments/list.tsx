import { useState } from "react";
import { useListAppointments, useCreateAppointment, useListContacts } from "@workspace/api-client-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Plus, Calendar as CalendarIcon, MapPin, User, Clock, Loader2, Target } from "lucide-react";
import { format } from "date-fns";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/hooks/use-auth";

export default function AppointmentsList() {
  const { user } = useAuth();
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const { data: appointments, isLoading } = useListAppointments({});

  const getStatusColor = (status: string) => {
    const colors: Record<string, string> = {
      new: "bg-blue-500/20 text-blue-300 border-blue-500/30",
      confirmed: "bg-purple-500/20 text-purple-300 border-purple-500/30",
      completed: "bg-green-500/20 text-green-300 border-green-500/30",
      canceled: "bg-gray-500/20 text-gray-300 border-gray-500/30",
    };
    return colors[status] || "bg-white/10 text-white";
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-display font-bold text-white">Appointments</h1>
          <p className="text-muted-foreground mt-1">Schedule and manage your sits.</p>
        </div>
        
        {(user?.role === 'setter' || user?.role === 'manager') && (
          <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
            <DialogTrigger asChild>
              <Button className="bg-primary hover:bg-primary/90 text-primary-foreground rounded-xl shadow-lg shadow-primary/20">
                <Plus className="w-4 h-4 mr-2" /> Book Appointment
              </Button>
            </DialogTrigger>
            <CreateAppointmentDialog onClose={() => setIsCreateOpen(false)} />
          </Dialog>
        )}
      </div>

      <Card className="glass-panel border-white/5 rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="text-xs uppercase bg-white/5 text-muted-foreground border-b border-white/10">
              <tr>
                <th className="px-6 py-4 font-medium">Date & Time</th>
                <th className="px-6 py-4 font-medium">Contact</th>
                <th className="px-6 py-4 font-medium">Location</th>
                <th className="px-6 py-4 font-medium">Closer</th>
                <th className="px-6 py-4 font-medium">Status</th>
                <th className="px-6 py-4 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                Array(5).fill(0).map((_, i) => (
                  <tr key={i} className="border-b border-white/5"><td colSpan={6} className="px-6 py-4"><div className="h-6 bg-white/5 animate-pulse rounded" /></td></tr>
                ))
              ) : appointments?.length === 0 ? (
                <tr><td colSpan={6} className="px-6 py-12 text-center text-muted-foreground">No appointments found.</td></tr>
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
                      {apt.contact?.name || `Contact #${apt.contact_id}`}
                    </td>
                    <td className="px-6 py-4 text-muted-foreground">
                      <div className="flex items-center gap-2 max-w-[200px] truncate">
                        <MapPin className="w-4 h-4 shrink-0" />
                        <span className="truncate">{apt.contact?.address || '-'}</span>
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
                        <span className="text-yellow-400 text-xs flex items-center gap-1"><Target className="w-3 h-3"/> Pending Auto-Assign</span>
                      )}
                    </td>
                    <td className="px-6 py-4">
                      <Badge variant="outline" className={`${getStatusColor(apt.status)} uppercase text-[10px]`}>
                        {apt.status}
                      </Badge>
                      {apt.disposition && (
                         <Badge variant="outline" className={`ml-2 disp-${apt.disposition.toLowerCase().replace(' ', '_')} uppercase text-[10px]`}>
                           {apt.disposition.replace('_', ' ')}
                         </Badge>
                      )}
                    </td>
                    <td className="px-6 py-4 text-right">
                      <Button variant="ghost" size="sm" className="text-primary hover:text-primary hover:bg-primary/10">
                        View
                      </Button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}

const TIME_SLOTS = [
  "9:00 AM", "10:00 AM", "11:00 AM", "12:00 PM", "1:00 PM", 
  "2:00 PM", "3:00 PM", "4:00 PM", "5:00 PM", "6:00 PM", "7:00 PM"
];

function CreateAppointmentDialog({ onClose }: { onClose: () => void }) {
  const [formData, setFormData] = useState({ contact_id: "", date: "", time_slot: "", notes: "" });
  const { data: contacts } = useListContacts({ limit: 100 });
  const mutation = useCreateAppointment();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await mutation.mutateAsync({ 
        data: {
          contact_id: Number(formData.contact_id),
          date: formData.date,
          time_slot: formData.time_slot,
          notes: formData.notes
        } 
      });
      queryClient.invalidateQueries({ queryKey: ["/api/appointments"] });
      toast({ title: "Appointment Booked", description: "System is assigning a closer." });
      onClose();
    } catch (err) {
      toast({ title: "Error", description: "Failed to book appointment.", variant: "destructive" });
    }
  };

  return (
    <DialogContent className="sm:max-w-[500px] bg-background/95 backdrop-blur-xl border-white/10 text-white">
      <DialogHeader>
        <DialogTitle className="font-display text-2xl">Book Appointment</DialogTitle>
      </DialogHeader>
      <form onSubmit={handleSubmit} className="space-y-5 py-4">
        
        <div className="space-y-2">
          <Label>Select Contact *</Label>
          <Select value={formData.contact_id} onValueChange={v => setFormData({...formData, contact_id: v})}>
            <SelectTrigger className="bg-white/5 border-white/10 text-white">
              <SelectValue placeholder="Search contacts..." />
            </SelectTrigger>
            <SelectContent className="bg-popover border-white/10 max-h-[200px]">
              {contacts?.contacts.map(c => (
                <SelectItem key={c.id} value={c.id.toString()}>{c.name} - {c.address}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label>Date *</Label>
            <Input type="date" required value={formData.date} onChange={e => setFormData({...formData, date: e.target.value})} className="bg-white/5 border-white/10 text-white [&::-webkit-calendar-picker-indicator]:filter-[invert(1)]" />
          </div>
          <div className="space-y-2">
            <Label>Time Slot *</Label>
            <Select value={formData.time_slot} onValueChange={v => setFormData({...formData, time_slot: v})}>
              <SelectTrigger className="bg-white/5 border-white/10 text-white">
                <SelectValue placeholder="Select time" />
              </SelectTrigger>
              <SelectContent className="bg-popover border-white/10">
                {TIME_SLOTS.map(t => <SelectItem key={t} value={t}>{t}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="space-y-2">
          <Label>Notes</Label>
          <Input value={formData.notes} onChange={e => setFormData({...formData, notes: e.target.value})} className="bg-white/5 border-white/10" placeholder="Any context for the closer..." />
        </div>

        <DialogFooter className="mt-6">
          <Button type="button" variant="ghost" onClick={onClose} className="hover:bg-white/5 text-white">Cancel</Button>
          <Button type="submit" disabled={mutation.isPending || !formData.contact_id || !formData.date || !formData.time_slot} className="bg-primary hover:bg-primary/90">
            {mutation.isPending && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
            Confirm Booking
          </Button>
        </DialogFooter>
      </form>
    </DialogContent>
  );
}
