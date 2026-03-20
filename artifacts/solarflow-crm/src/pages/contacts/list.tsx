import { useState } from "react";
import { Link } from "wouter";
import { useListContacts, useCreateContact, useCreateAppointment } from "@workspace/api-client-react";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/hooks/use-auth";
import { Search, Plus, Phone, MapPin, Loader2, Users2, Upload, X, ChevronRight } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

const TIME_SLOTS = [
  "10:00 AM", "12:00 PM", "2:00 PM", "4:00 PM", "6:00 PM",
];

function getDispositionBadge(disp?: string | null) {
  if (!disp) return <span className="px-2 py-1 rounded-md text-xs bg-white/10 text-white/60">New</span>;
  const colors: Record<string, string> = {
    sale: "bg-green-500/20 text-green-300",
    no_sale: "bg-red-500/20 text-red-300",
    follow_up: "bg-orange-500/20 text-orange-300",
    not_home: "bg-yellow-500/20 text-yellow-300",
  };
  return (
    <span className={`px-2 py-1 rounded-md text-xs font-medium uppercase tracking-wider ${colors[disp] || "bg-white/10 text-white/60"}`}>
      {disp.replace(/_/g, " ")}
    </span>
  );
}

export default function LeadsList() {
  const { user } = useAuth();
  const [search, setSearch] = useState("");
  const [disposition, setDisposition] = useState<string>("all");
  const [isCreateOpen, setIsCreateOpen] = useState(false);

  const { data, isLoading } = useListContacts({
    search: search || undefined,
    disposition: disposition !== "all" ? disposition : undefined,
    limit: 50,
  });

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-display font-bold text-white">Leads</h1>
          <p className="text-muted-foreground mt-1">Manage your homeowners and pipeline.</p>
        </div>
        <Button
          className="bg-primary hover:bg-primary/90 text-primary-foreground rounded-xl shadow-lg shadow-primary/20"
          onClick={() => setIsCreateOpen(true)}
        >
          <Plus className="w-4 h-4 mr-2" /> Create New Lead
        </Button>
      </div>

      <div className="flex flex-col sm:flex-row gap-4 bg-card/40 backdrop-blur-md p-4 rounded-2xl border border-white/5">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
          <Input
            placeholder="Search names, addresses..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-10 bg-white/5 border-white/10 rounded-xl h-11 text-white"
          />
        </div>
        <Select value={disposition} onValueChange={setDisposition}>
          <SelectTrigger className="w-full sm:w-[200px] h-11 bg-white/5 border-white/10 rounded-xl text-white">
            <SelectValue placeholder="Filter Status" />
          </SelectTrigger>
          <SelectContent className="bg-popover border-white/10">
            <SelectItem value="all">All Statuses</SelectItem>
            <SelectItem value="sale">Sale</SelectItem>
            <SelectItem value="no_sale">No Sale</SelectItem>
            <SelectItem value="follow_up">Follow Up</SelectItem>
            <SelectItem value="not_home">Not Home</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {Array(6).fill(0).map((_, i) => (
            <div key={i} className="h-48 rounded-2xl bg-white/5 animate-pulse" />
          ))}
        </div>
      ) : data?.contacts.length === 0 ? (
        <div className="text-center py-20 bg-card/20 rounded-3xl border border-white/5 backdrop-blur-sm">
          <Users2 className="w-16 h-16 mx-auto text-muted-foreground/50 mb-4" />
          <h3 className="text-xl font-medium text-white mb-2">No leads found</h3>
          <p className="text-muted-foreground mb-6">Try adjusting your search or create a new lead.</p>
          <Button className="bg-primary hover:bg-primary/90 rounded-xl" onClick={() => setIsCreateOpen(true)}>
            <Plus className="w-4 h-4 mr-2" /> Create New Lead
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {data?.contacts.map((contact) => (
            <Link key={contact.id} href={`/contacts/${contact.id}`} className="block group">
              <Card className="glass-panel border-white/5 rounded-2xl h-full hover:border-primary/40 hover:shadow-[0_8px_32px_0_rgba(14,165,233,0.12)] transition-all duration-300">
                <CardContent className="p-6">
                  <div className="flex justify-between items-start mb-4">
                    <h3 className="font-display font-bold text-xl text-white group-hover:text-primary transition-colors line-clamp-1">
                      {contact.name}
                    </h3>
                    {getDispositionBadge(contact.disposition)}
                  </div>
                  <div className="space-y-3">
                    <div className="flex items-start gap-3 text-muted-foreground">
                      <MapPin className="w-4 h-4 mt-1 flex-shrink-0 text-primary/70" />
                      <span className="text-sm line-clamp-2">{contact.address}</span>
                    </div>
                    {contact.phone && (
                      <div className="flex items-center gap-3 text-muted-foreground">
                        <Phone className="w-4 h-4 flex-shrink-0 text-primary/70" />
                        <span className="text-sm">{contact.phone}</span>
                      </div>
                    )}
                  </div>
                  <div className="mt-6 pt-4 border-t border-white/5 flex items-center justify-between">
                    <span className="text-sm text-primary font-medium flex items-center gap-1 group-hover:gap-2 transition-all">
                      View Details <ChevronRight className="w-4 h-4" />
                    </span>
                    <a href={`tel:${contact.phone}`} onClick={e => e.stopPropagation()}>
                      <Button size="sm" className="bg-primary/20 text-primary hover:bg-primary/30 rounded-lg">
                        <Phone className="w-4 h-4" />
                      </Button>
                    </a>
                  </div>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      )}

      <CreateLeadModal open={isCreateOpen} onClose={() => setIsCreateOpen(false)} />
    </div>
  );
}

function CreateLeadModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { user } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const createContact = useCreateContact();
  const createAppointment = useCreateAppointment();

  const [step, setStep] = useState<"lead" | "appointment">("lead");
  const [saving, setSaving] = useState(false);
  const [createdContactId, setCreatedContactId] = useState<number | null>(null);

  const [leadForm, setLeadForm] = useState({
    name: "", address: "", phone: "", email: "",
    homeowner_name: "", roof_material: "", average_bill: "", notes: "",
  });
  const [apptForm, setApptForm] = useState({ date: "", time_slot: "" });

  const isCloser = user?.role === "closer";

  const handleLeadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!leadForm.name || !leadForm.address) return;
    setSaving(true);
    try {
      const contact = await createContact.mutateAsync({
        data: {
          name: leadForm.name,
          address: leadForm.address,
          phone: leadForm.phone || undefined,
          email: leadForm.email || undefined,
          homeowner_name: leadForm.homeowner_name || undefined,
          roof_material: leadForm.roof_material || undefined,
          average_bill: leadForm.average_bill ? Number(leadForm.average_bill) : undefined,
          notes: leadForm.notes || undefined,
        } as any,
      });
      setCreatedContactId(contact.id);
      queryClient.invalidateQueries();
      setStep("appointment");
    } catch {
      toast({ title: "Error creating lead", variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const handleAppointmentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!createdContactId || !apptForm.date || !apptForm.time_slot) return;
    setSaving(true);
    try {
      await createAppointment.mutateAsync({
        data: {
          contact_id: createdContactId,
          date: apptForm.date,
          time_slot: apptForm.time_slot,
          ...(isCloser ? { self_assign: true } : {}),
        } as any,
      });
      queryClient.invalidateQueries();
      toast({
        title: "Lead & Appointment Created!",
        description: isCloser
          ? "Appointment assigned to you."
          : "Closer is being auto-assigned via round-robin.",
      });
      handleClose();
    } catch {
      toast({ title: "Error creating appointment", variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const handleSkipAppointment = () => {
    toast({ title: "Lead Created", description: "You can schedule an appointment later." });
    handleClose();
  };

  const handleClose = () => {
    setStep("lead");
    setCreatedContactId(null);
    setLeadForm({ name: "", address: "", phone: "", email: "", homeowner_name: "", roof_material: "", average_bill: "", notes: "" });
    setApptForm({ date: "", time_slot: "" });
    onClose();
  };

  const inputCls = "bg-white/5 border-white/10 text-white placeholder:text-muted-foreground rounded-xl";

  return (
    <AnimatePresence>
      {open && (
        <Dialog open={open} onOpenChange={(o) => !o && handleClose()}>
          <DialogContent className="bg-background/95 backdrop-blur-2xl border border-white/10 rounded-2xl shadow-2xl max-w-2xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <div className="flex items-center justify-between">
                <DialogTitle className="text-2xl font-display text-white">
                  {step === "lead" ? "Create New Lead" : "Schedule Appointment"}
                </DialogTitle>
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <span className={step === "lead" ? "text-primary font-semibold" : ""}>1. Lead Info</span>
                  <ChevronRight className="w-3 h-3" />
                  <span className={step === "appointment" ? "text-primary font-semibold" : ""}>2. Appointment</span>
                </div>
              </div>
            </DialogHeader>

            <AnimatePresence mode="wait">
              {step === "lead" ? (
                <motion.form
                  key="lead"
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -20 }}
                  onSubmit={handleLeadSubmit}
                  className="space-y-5 mt-4"
                >
                  <div className="grid grid-cols-2 gap-4">
                    <div className="col-span-2 space-y-2">
                      <Label className="text-white/80">Full Name <span className="text-red-400">*</span></Label>
                      <Input
                        required
                        placeholder="John Smith"
                        value={leadForm.name}
                        onChange={e => setLeadForm({ ...leadForm, name: e.target.value })}
                        className={inputCls}
                      />
                    </div>
                    <div className="col-span-2 space-y-2">
                      <Label className="text-white/80">Property Address <span className="text-red-400">*</span></Label>
                      <Input
                        required
                        placeholder="123 Solar St, Atlanta, GA"
                        value={leadForm.address}
                        onChange={e => setLeadForm({ ...leadForm, address: e.target.value })}
                        className={inputCls}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label className="text-white/80">Phone</Label>
                      <Input
                        type="tel"
                        placeholder="(555) 000-0000"
                        value={leadForm.phone}
                        onChange={e => setLeadForm({ ...leadForm, phone: e.target.value })}
                        className={inputCls}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label className="text-white/80">Email</Label>
                      <Input
                        type="email"
                        placeholder="john@email.com"
                        value={leadForm.email}
                        onChange={e => setLeadForm({ ...leadForm, email: e.target.value })}
                        className={inputCls}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label className="text-white/80">Homeowner Name</Label>
                      <Input
                        placeholder="If different from contact"
                        value={leadForm.homeowner_name}
                        onChange={e => setLeadForm({ ...leadForm, homeowner_name: e.target.value })}
                        className={inputCls}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label className="text-white/80">Average Electric Bill</Label>
                      <Input
                        type="number"
                        placeholder="$200"
                        value={leadForm.average_bill}
                        onChange={e => setLeadForm({ ...leadForm, average_bill: e.target.value })}
                        className={inputCls}
                      />
                    </div>
                    <div className="col-span-2 space-y-2">
                      <Label className="text-white/80">Roof Type</Label>
                      <Select value={leadForm.roof_material} onValueChange={v => setLeadForm({ ...leadForm, roof_material: v })}>
                        <SelectTrigger className={inputCls}>
                          <SelectValue placeholder="Select roof type..." />
                        </SelectTrigger>
                        <SelectContent className="bg-popover border-white/10">
                          <SelectItem value="asphalt_shingle">Asphalt Shingle</SelectItem>
                          <SelectItem value="metal">Metal</SelectItem>
                          <SelectItem value="tile">Tile / Clay</SelectItem>
                          <SelectItem value="flat">Flat / TPO</SelectItem>
                          <SelectItem value="slate">Slate</SelectItem>
                          <SelectItem value="other">Other</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="col-span-2 space-y-2">
                      <Label className="text-white/80">Notes</Label>
                      <Textarea
                        placeholder="Anything the closer should know..."
                        value={leadForm.notes}
                        onChange={e => setLeadForm({ ...leadForm, notes: e.target.value })}
                        className={`${inputCls} resize-none h-24`}
                      />
                    </div>
                  </div>

                  <div className="flex gap-3 pt-2">
                    <Button type="button" variant="ghost" onClick={handleClose} className="text-white hover:bg-white/5 rounded-xl flex-1">
                      Cancel
                    </Button>
                    <Button
                      type="submit"
                      disabled={saving || !leadForm.name || !leadForm.address}
                      className="bg-primary hover:bg-primary/90 text-white rounded-xl flex-1"
                    >
                      {saving ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
                      Next: Schedule Appointment
                    </Button>
                  </div>
                </motion.form>
              ) : (
                <motion.form
                  key="appointment"
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: 20 }}
                  onSubmit={handleAppointmentSubmit}
                  className="space-y-5 mt-4"
                >
                  {isCloser && (
                    <div className="p-4 rounded-xl bg-primary/10 border border-primary/20 text-sm text-primary">
                      Self-gen lead — appointment will be assigned directly to you.
                    </div>
                  )}
                  {!isCloser && (
                    <div className="p-4 rounded-xl bg-blue-500/10 border border-blue-500/20 text-sm text-blue-300">
                      Appointment will be auto-assigned to the next available closer via round-robin.
                    </div>
                  )}

                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label className="text-white/80">Appointment Date <span className="text-red-400">*</span></Label>
                      <Input
                        type="date"
                        required
                        value={apptForm.date}
                        onChange={e => setApptForm({ ...apptForm, date: e.target.value })}
                        className={`${inputCls} [color-scheme:dark]`}
                        min={new Date().toISOString().split("T")[0]}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label className="text-white/80">Time Slot <span className="text-red-400">*</span></Label>
                      <Select value={apptForm.time_slot} onValueChange={v => setApptForm({ ...apptForm, time_slot: v })}>
                        <SelectTrigger className={inputCls}>
                          <SelectValue placeholder="Select time..." />
                        </SelectTrigger>
                        <SelectContent className="bg-popover border-white/10">
                          {TIME_SLOTS.map(t => (
                            <SelectItem key={t} value={t}>{t}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  <div className="flex gap-3 pt-2">
                    <Button type="button" variant="ghost" onClick={handleSkipAppointment} className="text-muted-foreground hover:text-white hover:bg-white/5 rounded-xl">
                      Skip for now
                    </Button>
                    <Button type="button" variant="ghost" onClick={() => setStep("lead")} className="text-white hover:bg-white/5 rounded-xl">
                      Back
                    </Button>
                    <Button
                      type="submit"
                      disabled={saving || !apptForm.date || !apptForm.time_slot}
                      className="bg-primary hover:bg-primary/90 text-white rounded-xl flex-1"
                    >
                      {saving ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
                      {isCloser ? "Create & Assign to Me" : "Create & Auto-Assign Closer"}
                    </Button>
                  </div>
                </motion.form>
              )}
            </AnimatePresence>
          </DialogContent>
        </Dialog>
      )}
    </AnimatePresence>
  );
}
