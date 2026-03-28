import { useState, useRef, useEffect } from "react";
import { useParams, Link } from "wouter";
import { useAuth } from "@/hooks/use-auth";
import { useGetContact, useUpdateContact, useCreateAppointment } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft, Edit, MapPin, Phone, Mail, Home, Zap, FileText,
  Image as ImageIcon, Loader2, Save, CalendarPlus, Calendar, Upload, X,
  MessageSquare, CheckCircle2
} from "lucide-react";
import { format } from "date-fns";

const DISPOSITIONS = [
  { value: "not_home",                label: "Not Home" },
  { value: "cancelled_door",          label: "Cancelled at the Door" },
  { value: "setter_cancelled",        label: "Setter Cancelled" },
  { value: "not_pitched_other",       label: "Not Pitched - Other" },
  { value: "pitched_prop_shown",      label: "Pitched - Prop Shown" },
  { value: "pitched_prop_not_shown",  label: "Pitched - Prop Not Shown" },
  { value: "homeowner_not_interested",label: "Homeowner Not Interested" },
  { value: "homeowner_rescheduled",   label: "Homeowner Rescheduled" },
  { value: "closer_missed",           label: "Closer Missed" },
];

const DISPOSITION_COLORS: Record<string, string> = {
  not_home:                 "bg-yellow-500/15 text-yellow-300 border-yellow-500/25",
  cancelled_door:           "bg-orange-500/15 text-orange-300 border-orange-500/25",
  setter_cancelled:         "bg-orange-500/15 text-orange-300 border-orange-500/25",
  not_pitched_other:        "bg-gray-500/15 text-gray-300 border-gray-500/25",
  pitched_prop_shown:       "bg-blue-500/15 text-blue-300 border-blue-500/25",
  pitched_prop_not_shown:   "bg-indigo-500/15 text-indigo-300 border-indigo-500/25",
  homeowner_not_interested: "bg-red-500/15 text-red-300 border-red-500/25",
  homeowner_rescheduled:    "bg-purple-500/15 text-purple-300 border-purple-500/25",
  closer_missed:            "bg-rose-500/15 text-rose-300 border-rose-500/25",
  sale:                     "bg-green-500/15 text-green-300 border-green-500/25",
  no_sale:                  "bg-red-500/15 text-red-300 border-red-500/25",
  follow_up:                "bg-purple-500/15 text-purple-300 border-purple-500/25",
};

const ALL_SLOTS = [
  "9:00 AM", "10:00 AM", "11:00 AM", "12:00 PM",
  "1:00 PM", "2:00 PM", "3:00 PM", "4:00 PM",
  "5:00 PM", "6:00 PM", "7:00 PM",
];

function dispositionLabel(d?: string | null) {
  if (!d) return "New Lead";
  return DISPOSITIONS.find(x => x.value === d)?.label || d.replace(/_/g, " ");
}

export default function ContactDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const { data: contact, isLoading } = useGetContact(Number(id));
  const { toast } = useToast();
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [isFollowUpOpen, setIsFollowUpOpen] = useState(false);
  const [checkingIn, setCheckingIn] = useState(false);

  const canScheduleFollowUp = user?.role === "closer" || user?.role === "owner" || user?.role === "manager";

  const handleCheckIn = async () => {
    if (!contact) return;
    setCheckingIn(true);
    try {
      const pos = await new Promise<GeolocationPosition>((resolve, reject) => {
        navigator.geolocation.getCurrentPosition(resolve, reject, { enableHighAccuracy: true, timeout: 10000 });
      });
      const token = localStorage.getItem("sf_token") || "";
      const res = await fetch(`/api/contacts/${contact.id}/check-in`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ latitude: pos.coords.latitude, longitude: pos.coords.longitude }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast({ title: "Check-in failed", description: data.message || data.error, variant: "destructive" });
      } else {
        toast({ title: "Checked in!", description: data.message || "You are at this location." });
      }
    } catch (err: any) {
      if (err?.code === 1) {
        toast({ title: "Location denied", description: "Please allow location access to check in.", variant: "destructive" });
      } else {
        toast({ title: "Check-in error", description: "Could not get your location.", variant: "destructive" });
      }
    } finally {
      setCheckingIn(false);
    }
  };

  if (isLoading) {
    return (
      <div className="p-8 space-y-4 max-w-5xl mx-auto">
        <Skeleton className="h-10 w-48" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }
  if (!contact) return <div className="p-8 text-center text-muted-foreground">Contact not found</div>;

  const dispColor = contact.disposition
    ? DISPOSITION_COLORS[contact.disposition] || "bg-white/10 text-white border-white/20"
    : "bg-blue-500/10 text-blue-300 border-blue-500/20";

  return (
    <div className="space-y-6 animate-in fade-in duration-500 max-w-5xl mx-auto">
      <div className="flex items-center gap-3 flex-wrap">
        <Link href="/contacts">
          <Button variant="ghost" size="icon" className="rounded-full bg-white/5 hover:bg-white/10 text-white flex-shrink-0">
            <ArrowLeft className="w-5 h-5" />
          </Button>
        </Link>
        <h1 className="text-2xl md:text-3xl font-display font-bold text-white flex-1 min-w-0 truncate">{contact.name}</h1>
        <Badge className={`px-3 py-1.5 uppercase tracking-wide rounded-lg text-xs border backdrop-blur-sm ${dispColor}`}>
          {dispositionLabel(contact.disposition)}
        </Badge>
        <Button
          className="bg-primary/20 text-primary hover:bg-primary/30 rounded-xl border border-primary/20"
          onClick={() => setIsEditOpen(true)}
        >
          <Edit className="w-4 h-4 mr-2" /> Edit Lead
        </Button>
        {canScheduleFollowUp && (
          <Button
            className="bg-purple-500/20 text-purple-300 hover:bg-purple-500/30 rounded-xl border border-purple-500/20"
            onClick={() => setIsFollowUpOpen(true)}
          >
            <CalendarPlus className="w-4 h-4 mr-2" /> Follow-Up
          </Button>
        )}
      </div>

      {/* Quick action buttons */}
      <div className="flex items-center gap-3 flex-wrap">
        {contact.phone && (
          <a href={`tel:${contact.phone}`} title="Call">
            <Button variant="ghost" size="icon" className="w-11 h-11 rounded-full bg-green-500/10 hover:bg-green-500/20 text-green-400 border border-green-500/20">
              <Phone className="w-5 h-5" />
            </Button>
          </a>
        )}
        {contact.phone && (
          <a href={`sms:${contact.phone}`} title="Text">
            <Button variant="ghost" size="icon" className="w-11 h-11 rounded-full bg-blue-500/10 hover:bg-blue-500/20 text-blue-400 border border-blue-500/20">
              <MessageSquare className="w-5 h-5" />
            </Button>
          </a>
        )}
        {contact.email && (
          <a href={`mailto:${contact.email}`} title="Email">
            <Button variant="ghost" size="icon" className="w-11 h-11 rounded-full bg-orange-500/10 hover:bg-orange-500/20 text-orange-400 border border-orange-500/20">
              <Mail className="w-5 h-5" />
            </Button>
          </a>
        )}
        <Button
          variant="ghost"
          size="icon"
          className="w-11 h-11 rounded-full bg-purple-500/10 hover:bg-purple-500/20 text-purple-400 border border-purple-500/20"
          onClick={handleCheckIn}
          disabled={checkingIn}
          title="Check In"
        >
          {checkingIn ? <Loader2 className="w-5 h-5 animate-spin" /> : <CheckCircle2 className="w-5 h-5" />}
        </Button>
        {contact.latitude && contact.longitude && (
          <a
            href={`https://maps.google.com/?q=${contact.latitude},${contact.longitude}`}
            target="_blank"
            rel="noopener noreferrer"
            title="Open in Google Maps"
          >
            <Button variant="ghost" size="icon" className="w-11 h-11 rounded-full bg-primary/10 hover:bg-primary/20 text-primary border border-primary/20">
              <MapPin className="w-5 h-5" />
            </Button>
          </a>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card className="glass-panel border-white/5 rounded-2xl md:col-span-2">
          <CardHeader className="border-b border-white/5 pb-4">
            <CardTitle className="text-xl font-display text-white">Contact Information</CardTitle>
          </CardHeader>
          <CardContent className="p-6 grid grid-cols-1 sm:grid-cols-2 gap-y-6 gap-x-8">
            <InfoItem icon={MapPin} label="Property Address" value={contact.address} />
            <InfoItem icon={Phone} label="Phone Number" value={contact.phone} />
            <InfoItem icon={Mail} label="Email Address" value={contact.email} />
            <InfoItem icon={Home} label="Homeowner Name" value={contact.homeowner_name || contact.name} />
            <InfoItem icon={Zap} label="Average Bill" value={contact.average_bill ? `$${contact.average_bill}` : undefined} />
            <InfoItem icon={Home} label="Roof Material" value={contact.roof_material} />
            <div className="sm:col-span-2">
              <InfoItem icon={FileText} label="Notes" value={contact.notes} multiline />
            </div>
          </CardContent>
        </Card>

        <div className="space-y-6">
          <Card className="glass-panel border-white/5 rounded-2xl">
            <CardHeader className="border-b border-white/5 pb-4">
              <CardTitle className="text-lg font-display text-white flex items-center gap-2">
                <ImageIcon className="w-5 h-5 text-primary" /> Utility Bills
              </CardTitle>
            </CardHeader>
            <CardContent className="p-4">
              {contact.images && contact.images.length > 0 ? (
                <div className="grid grid-cols-2 gap-2">
                  {contact.images.map((img, i) => (
                    <div key={i} className="aspect-square rounded-lg overflow-hidden border border-white/10 relative group">
                      <img src={img} alt="Utility bill" className="w-full h-full object-cover" />
                      <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                        <a href={img} target="_blank" rel="noopener noreferrer" className="text-xs text-white underline">View</a>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-8 text-muted-foreground text-sm border-2 border-dashed border-white/10 rounded-xl bg-white/5">
                  <p>No images uploaded</p>
                </div>
              )}
            </CardContent>
          </Card>

          <Card className="glass-panel border-white/5 rounded-2xl">
            <CardHeader className="border-b border-white/5 pb-4">
              <CardTitle className="text-lg font-display text-white">Record Details</CardTitle>
            </CardHeader>
            <CardContent className="p-4 space-y-4">
              <div>
                <p className="text-xs text-muted-foreground">Created</p>
                <p className="text-sm text-white/90">{format(new Date(contact.created_at), "PPp")}</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Contact ID</p>
                <p className="text-sm font-mono text-white/70">#C-{contact.id.toString().padStart(5, "0")}</p>
              </div>
              {(contact as any).created_by_name && (
                <div>
                  <p className="text-xs text-muted-foreground">Setter</p>
                  <p className="text-sm text-white/90">{(contact as any).created_by_name}</p>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      {isEditOpen && (
        <EditContactModal contact={contact as any} onClose={() => setIsEditOpen(false)} />
      )}
      {isFollowUpOpen && (
        <FollowUpModal contact={contact as any} onClose={() => setIsFollowUpOpen(false)} />
      )}
    </div>
  );
}

function InfoItem({ icon: Icon, label, value, multiline }: {
  icon: React.FC<{ className?: string }>;
  label: string;
  value?: string | null;
  multiline?: boolean;
}) {
  if (!value) return null;
  return (
    <div className="flex items-start gap-3">
      <div className="w-8 h-8 rounded-lg bg-white/5 flex items-center justify-center flex-shrink-0 mt-0.5">
        <Icon className="w-4 h-4 text-primary" />
      </div>
      <div>
        <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-1">{label}</p>
        <p className={`text-white/90 text-sm ${multiline ? "whitespace-pre-wrap" : ""}`}>{value}</p>
      </div>
    </div>
  );
}

function EditContactModal({ contact, onClose }: { contact: any; onClose: () => void }) {
  const { toast } = useToast();
  const { user } = useAuth();
  const qc = useQueryClient();
  const update = useUpdateContact();
  const isSetter = user?.role === "setter";
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [form, setForm] = useState({
    name: contact.name || "",
    address: contact.address || "",
    phone: contact.phone || "",
    email: contact.email || "",
    homeowner_name: contact.homeowner_name || "",
    average_bill: contact.average_bill != null ? String(contact.average_bill) : "",
    roof_material: contact.roof_material || "",
    notes: contact.notes || "",
    disposition: contact.disposition || "none",
  });
  const [uploadedImages, setUploadedImages] = useState<string[]>(contact.images || []);
  const [uploadingFiles, setUploadingFiles] = useState(false);

  const inputCls = "bg-white/5 border-white/10 text-white placeholder:text-white/30 rounded-xl";

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    setUploadingFiles(true);
    Promise.all(
      files.map(
        (file) =>
          new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(reader.result as string);
            reader.onerror = reject;
            reader.readAsDataURL(file);
          })
      )
    )
      .then((results) => setUploadedImages((prev) => [...prev, ...results]))
      .catch(() => toast({ title: "Failed to read file(s)", variant: "destructive" }))
      .finally(() => setUploadingFiles(false));
    e.target.value = "";
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name || !form.address) {
      toast({ title: "Name and address are required", variant: "destructive" });
      return;
    }
    try {
      await update.mutateAsync({
        id: contact.id,
        data: {
          name: form.name,
          address: form.address,
          phone: form.phone || undefined,
          email: form.email || undefined,
          homeowner_name: form.homeowner_name || undefined,
          average_bill: form.average_bill ? Number(form.average_bill) : undefined,
          roof_material: form.roof_material || undefined,
          notes: form.notes || undefined,
          disposition: form.disposition !== "none" ? form.disposition : null,
          images: uploadedImages.length > 0 ? uploadedImages : undefined,
        } as any,
      });
      qc.invalidateQueries({ queryKey: ["contacts"] });
      qc.invalidateQueries({ queryKey: ["contact", contact.id] });
      toast({ title: "Lead updated successfully" });
      onClose();
    } catch {
      toast({ title: "Failed to update lead", variant: "destructive" });
    }
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="bg-background/95 backdrop-blur-2xl border border-white/10 rounded-2xl shadow-2xl max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-2xl font-display text-white flex items-center gap-2">
            <Edit className="w-5 h-5 text-primary" /> Edit Lead
          </DialogTitle>
          <DialogDescription className="text-muted-foreground">
            Update lead information. Changes save to the record only — no appointments created.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 mt-2">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label className="text-white/80">Full Name <span className="text-red-400">*</span></Label>
              <Input value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} className={inputCls} placeholder="John Smith" />
            </div>
            <div className="space-y-1.5">
              <Label className="text-white/80">Phone</Label>
              <Input value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })} className={inputCls} placeholder="(555) 000-0000" />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label className="text-white/80">Property Address <span className="text-red-400">*</span></Label>
            <Input value={form.address} onChange={e => setForm({ ...form, address: e.target.value })} className={inputCls} placeholder="123 Main St, City, ST 00000" />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label className="text-white/80">Email</Label>
              <Input type="email" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} className={inputCls} placeholder="john@email.com" />
            </div>
            <div className="space-y-1.5">
              <Label className="text-white/80">Homeowner Name</Label>
              <Input value={form.homeowner_name} onChange={e => setForm({ ...form, homeowner_name: e.target.value })} className={inputCls} placeholder="Jane Smith" />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label className="text-white/80">Average Bill ($)</Label>
              <Input type="number" value={form.average_bill} onChange={e => setForm({ ...form, average_bill: e.target.value })} className={inputCls} placeholder="200" />
            </div>
            <div className="space-y-1.5">
              <Label className="text-white/80">Roof Material</Label>
              <Input value={form.roof_material} onChange={e => setForm({ ...form, roof_material: e.target.value })} className={inputCls} placeholder="Shingle, Tile, Metal..." />
            </div>
          </div>

          {!isSetter && (
            <div className="space-y-1.5">
              <Label className="text-white/80">Disposition</Label>
              <Select value={form.disposition} onValueChange={v => setForm({ ...form, disposition: v })}>
                <SelectTrigger className={inputCls}><SelectValue /></SelectTrigger>
                <SelectContent className="bg-popover border-white/10">
                  <SelectItem value="none">No Disposition (New)</SelectItem>
                  {DISPOSITIONS.map(d => (
                    <SelectItem key={d.value} value={d.value}>{d.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          <div className="space-y-1.5">
            <Label className="text-white/80">Utility Bill Photos</Label>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*,application/pdf"
              multiple
              className="hidden"
              onChange={handleFileChange}
            />
            <div
              role="button"
              tabIndex={0}
              onClick={() => fileInputRef.current?.click()}
              onKeyDown={(e) => e.key === "Enter" && fileInputRef.current?.click()}
              className="border-2 border-dashed border-white/10 rounded-xl p-4 flex flex-col items-center gap-2 cursor-pointer hover:border-primary/50 hover:bg-white/[0.02] transition-all"
            >
              {uploadingFiles ? (
                <Loader2 className="w-5 h-5 text-primary animate-spin" />
              ) : (
                <Upload className="w-5 h-5 text-muted-foreground" />
              )}
              <p className="text-xs text-muted-foreground text-center">
                {uploadingFiles ? "Processing..." : "Click to upload images or PDFs"}
              </p>
            </div>
            {uploadedImages.length > 0 && (
              <div className="grid grid-cols-3 gap-2 mt-2">
                {uploadedImages.map((img, i) => (
                  <div key={i} className="relative aspect-square group">
                    <img src={img} alt={`upload-${i}`} className="w-full h-full object-cover rounded-lg border border-white/10" />
                    <button
                      type="button"
                      onClick={() => setUploadedImages((prev) => prev.filter((_, idx) => idx !== i))}
                      className="absolute top-1 right-1 w-5 h-5 rounded-full bg-red-500/80 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
                    >
                      <X className="w-3 h-3 text-white" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="space-y-1.5">
            <Label className="text-white/80">Notes</Label>
            <Textarea
              value={form.notes}
              onChange={e => setForm({ ...form, notes: e.target.value })}
              className={`${inputCls} min-h-[80px] resize-none`}
              placeholder="Add notes about this lead..."
            />
          </div>

          <div className="flex gap-3 pt-2">
            <Button type="button" variant="ghost" onClick={onClose} className="text-white hover:bg-white/5 rounded-xl flex-1">Cancel</Button>
            <Button type="submit" disabled={update.isPending} className="bg-primary hover:bg-primary/90 text-white rounded-xl flex-1">
              {update.isPending ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <Save className="w-4 h-4 mr-2" />}
              Save Changes
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function FollowUpModal({ contact, onClose }: { contact: any; onClose: () => void }) {
  const { toast } = useToast();
  const qc = useQueryClient();
  const createAppointment = useCreateAppointment();
  const [form, setForm] = useState({ date: "", time_slot: "" });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.date || !form.time_slot) {
      toast({ title: "Select a date and time", variant: "destructive" });
      return;
    }
    try {
      await createAppointment.mutateAsync({
        data: {
          contact_id: contact.id,
          date: form.date,
          time_slot: form.time_slot,
          self_assign: true,
          notes: "Follow-up appointment",
        } as any,
      });
      qc.invalidateQueries();
      toast({ title: "Follow-Up Scheduled!", description: `${contact.name} — ${form.date} at ${form.time_slot}` });
      onClose();
    } catch {
      toast({ title: "Failed to schedule follow-up", variant: "destructive" });
    }
  };

  const inputCls = "bg-white/5 border-white/10 text-white rounded-xl";

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="bg-background/95 backdrop-blur-2xl border border-white/10 rounded-2xl shadow-2xl max-w-md">
        <DialogHeader>
          <DialogTitle className="text-xl font-display text-white flex items-center gap-2">
            <CalendarPlus className="w-5 h-5 text-purple-400" /> Schedule Follow-Up
          </DialogTitle>
          <DialogDescription className="text-muted-foreground">
            Create a follow-up appointment for <strong className="text-white/80">{contact.name}</strong>. Assigned to you directly — no round robin.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 mt-2">
          <div className="p-3 rounded-xl bg-white/5 border border-white/10 flex items-center gap-3">
            <MapPin className="w-4 h-4 text-primary flex-shrink-0" />
            <div className="min-w-0">
              <p className="text-xs text-muted-foreground">Property</p>
              <p className="text-sm text-white truncate">{contact.address}</p>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label className="text-white/80">Date <span className="text-red-400">*</span></Label>
            <Input
              type="date"
              value={form.date}
              min={new Date().toISOString().split("T")[0]}
              onChange={e => setForm({ ...form, date: e.target.value })}
              className={inputCls}
            />
          </div>

          <div className="space-y-1.5">
            <Label className="text-white/80">Time Slot <span className="text-red-400">*</span></Label>
            <Select value={form.time_slot} onValueChange={v => setForm({ ...form, time_slot: v })}>
              <SelectTrigger className={inputCls}>
                <SelectValue placeholder="Select a time..." />
              </SelectTrigger>
              <SelectContent className="bg-popover border-white/10">
                {ALL_SLOTS.map(slot => (
                  <SelectItem key={slot} value={slot}>{slot}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="p-3 rounded-xl bg-purple-500/10 border border-purple-500/20 flex gap-2 items-start">
            <Calendar className="w-4 h-4 text-purple-400 flex-shrink-0 mt-0.5" />
            <p className="text-xs text-purple-300/80">This appointment will be assigned directly to you, bypassing round-robin.</p>
          </div>

          <div className="flex gap-3 pt-1">
            <Button type="button" variant="ghost" onClick={onClose} className="text-white hover:bg-white/5 rounded-xl flex-1">Cancel</Button>
            <Button type="submit" disabled={createAppointment.isPending} className="bg-purple-500/80 hover:bg-purple-500 text-white rounded-xl flex-1">
              {createAppointment.isPending ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <CalendarPlus className="w-4 h-4 mr-2" />}
              Schedule Follow-Up
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
