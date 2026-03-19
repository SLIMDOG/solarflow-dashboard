import { useParams, Link } from "wouter";
import { useGetContact, useUpdateContact } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ArrowLeft, Edit, MapPin, Phone, Mail, Home, Zap, FileText, Image as ImageIcon } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { format } from "date-fns";

export default function ContactDetail() {
  const { id } = useParams();
  const { data: contact, isLoading } = useGetContact(Number(id));

  if (isLoading) return <div className="p-8 space-y-4"><Skeleton className="h-10 w-48" /><Skeleton className="h-64 w-full" /></div>;
  if (!contact) return <div className="p-8 text-center">Contact not found</div>;

  const dispClass = contact.disposition ? `disp-${contact.disposition.toLowerCase().replace(' ', '_')}` : 'bg-white/10 text-white';

  return (
    <div className="space-y-6 animate-in fade-in duration-500 max-w-5xl mx-auto">
      <div className="flex items-center gap-4">
        <Link href="/contacts">
          <Button variant="ghost" size="icon" className="rounded-full bg-white/5 hover:bg-white/10 text-white">
            <ArrowLeft className="w-5 h-5" />
          </Button>
        </Link>
        <h1 className="text-3xl font-display font-bold text-white flex-1">{contact.name}</h1>
        <Badge className={`px-3 py-1.5 uppercase tracking-wide rounded-lg text-sm ${dispClass}`}>
          {contact.disposition?.replace('_', ' ') || 'NEW LEAD'}
        </Badge>
        <Button className="bg-primary/20 text-primary hover:bg-primary/30 rounded-xl">
          <Edit className="w-4 h-4 mr-2" /> Edit
        </Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Info Card */}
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

        {/* Sidebar Cards */}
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
                         <span className="text-xs text-white">View</span>
                       </div>
                     </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-8 text-muted-foreground text-sm border-2 border-dashed border-white/10 rounded-xl bg-white/5">
                  <p>No images uploaded</p>
                  <Button variant="link" size="sm" className="mt-2 text-primary">Upload Bill</Button>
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
                <p className="text-sm font-mono text-white/70">#C-{contact.id.toString().padStart(5, '0')}</p>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}

function InfoItem({ icon: Icon, label, value, multiline }: { icon: any, label: string, value?: string | null, multiline?: boolean }) {
  if (!value) return null;
  return (
    <div className="flex items-start gap-3">
      <div className="w-8 h-8 rounded-lg bg-white/5 flex items-center justify-center flex-shrink-0 mt-0.5">
        <Icon className="w-4 h-4 text-primary" />
      </div>
      <div>
        <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-1">{label}</p>
        <p className={`text-white/90 text-sm ${multiline ? 'whitespace-pre-wrap' : ''}`}>{value}</p>
      </div>
    </div>
  );
}
