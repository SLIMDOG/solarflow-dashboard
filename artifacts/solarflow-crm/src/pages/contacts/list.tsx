import { useState } from "react";
import { Link } from "wouter";
import { useListContacts, useCreateContact } from "@workspace/api-client-react";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Search, Plus, Phone, MapPin, Loader2 } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { useQueryClient } from "@tanstack/react-query";

export default function ContactsList() {
  const [search, setSearch] = useState("");
  const [disposition, setDisposition] = useState<string>("all");
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  
  const { data, isLoading } = useListContacts({
    search: search || undefined,
    disposition: disposition !== "all" ? disposition : undefined,
    limit: 50
  });

  const getDispositionBadge = (disp?: string | null) => {
    if (!disp) return <span className="px-2 py-1 rounded-md text-xs bg-white/10 text-white/60">New</span>;
    const dispClass = `disp-${disp.toLowerCase().replace(' ', '_')}`;
    return <span className={`px-2 py-1 rounded-md text-xs font-medium uppercase tracking-wider ${dispClass}`}>{disp.replace('_', ' ')}</span>;
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-display font-bold text-white">Contacts & Leads</h1>
          <p className="text-muted-foreground mt-1">Manage your homeowners and property data.</p>
        </div>
        <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
          <DialogTrigger asChild>
            <Button className="bg-primary hover:bg-primary/90 text-primary-foreground rounded-xl shadow-lg shadow-primary/20">
              <Plus className="w-4 h-4 mr-2" /> Add Contact
            </Button>
          </DialogTrigger>
          <CreateContactDialog onClose={() => setIsCreateOpen(false)} />
        </Dialog>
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
          {Array(6).fill(0).map((_, i) => <div key={i} className="h-48 rounded-2xl bg-white/5 animate-pulse" />)}
        </div>
      ) : data?.contacts.length === 0 ? (
        <div className="text-center py-20 bg-card/20 rounded-3xl border border-white/5 backdrop-blur-sm">
          <Contact2 className="w-16 h-16 mx-auto text-muted-foreground/50 mb-4" />
          <h3 className="text-xl font-medium text-white mb-2">No contacts found</h3>
          <p className="text-muted-foreground">Try adjusting your search or add a new contact.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {data?.contacts.map(contact => (
            <Link key={contact.id} href={`/contacts/${contact.id}`} className="block group">
              <Card className="glass-panel border-white/5 rounded-2xl h-full hover:border-primary/50 hover:shadow-[0_8px_32px_0_rgba(14,165,233,0.15)] transition-all duration-300">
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

                  <div className="mt-6 pt-4 border-t border-white/5 flex gap-2">
                    <Button variant="secondary" size="sm" className="bg-white/5 hover:bg-white/10 text-white rounded-lg flex-1">
                      View Details
                    </Button>
                    <Button size="sm" className="bg-primary/20 text-primary hover:bg-primary/30 rounded-lg">
                      <Phone className="w-4 h-4" />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

function CreateContactDialog({ onClose }: { onClose: () => void }) {
  const [formData, setFormData] = useState({ name: "", address: "", phone: "", email: "" });
  const mutation = useCreateContact();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await mutation.mutateAsync({ data: formData });
      queryClient.invalidateQueries({ queryKey: ["/api/contacts"] });
      toast({ title: "Success", description: "Contact created successfully." });
      onClose();
    } catch (err) {
      toast({ title: "Error", description: "Failed to create contact.", variant: "destructive" });
    }
  };

  return (
    <DialogContent className="sm:max-w-[500px] bg-background/95 backdrop-blur-xl border-white/10 text-white">
      <DialogHeader>
        <DialogTitle className="font-display text-2xl">New Contact</DialogTitle>
      </DialogHeader>
      <form onSubmit={handleSubmit} className="space-y-4 py-4">
        <div className="space-y-2">
          <Label>Full Name *</Label>
          <Input required value={formData.name} onChange={e => setFormData({...formData, name: e.target.value})} className="bg-white/5 border-white/10" />
        </div>
        <div className="space-y-2">
          <Label>Address *</Label>
          <Input required value={formData.address} onChange={e => setFormData({...formData, address: e.target.value})} className="bg-white/5 border-white/10" />
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label>Phone</Label>
            <Input value={formData.phone} onChange={e => setFormData({...formData, phone: e.target.value})} className="bg-white/5 border-white/10" />
          </div>
          <div className="space-y-2">
            <Label>Email</Label>
            <Input type="email" value={formData.email} onChange={e => setFormData({...formData, email: e.target.value})} className="bg-white/5 border-white/10" />
          </div>
        </div>
        <DialogFooter className="mt-6">
          <Button type="button" variant="ghost" onClick={onClose} className="hover:bg-white/5 text-white">Cancel</Button>
          <Button type="submit" disabled={mutation.isPending} className="bg-primary hover:bg-primary/90">
            {mutation.isPending && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
            Save Contact
          </Button>
        </DialogFooter>
      </form>
    </DialogContent>
  );
}
