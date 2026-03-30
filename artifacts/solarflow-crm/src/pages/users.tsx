import { useState } from "react";
import {
  useListUsers, useUpdateUser,
  useListInvites, useCreateInvite, useResendInvite, useCancelInvite,
} from "@workspace/api-client-react";
import type { Invite } from "@workspace/api-client-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/use-auth";
import { useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import {
  UserPlus, Edit2, Loader2, Copy, Check, RefreshCw, X as XIcon,
  Mail, Clock, CheckCircle2, AlertTriangle, Link, Users, Send,
  ChevronDown, ChevronRight, Smartphone, MessageSquare
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

type User = NonNullable<ReturnType<typeof useListUsers>["data"]>[number];

const ROLE_LABELS: Record<string, string> = {
  setter: "Setter",
  closer: "Closer",
  team_lead: "Team Lead",
  manager: "Manager",
  owner: "Owner",
};

const TEAM_LABELS: Record<string, string> = {
  setter_team: "Setter Team",
  closer_team: "Closer Team",
};

function getRoleBadge(role: string) {
  switch (role) {
    case "owner": return <Badge className="bg-amber-500/15 text-amber-300 border-amber-500/25 backdrop-blur-sm">Owner</Badge>;
    case "manager": return <Badge className="bg-red-500/15 text-red-300 border-red-500/25 backdrop-blur-sm">Manager</Badge>;
    case "team_lead": return <Badge className="bg-purple-500/15 text-purple-300 border-purple-500/25 backdrop-blur-sm">Team Lead</Badge>;
    case "closer": return <Badge className="bg-blue-500/15 text-blue-300 border-blue-500/25 backdrop-blur-sm">Closer</Badge>;
    default: return <Badge className="bg-green-500/15 text-green-300 border-green-500/25 backdrop-blur-sm">Setter</Badge>;
  }
}

function getStatusBadge(status: Invite["status"]) {
  switch (status) {
    case "pending": return <Badge className="bg-yellow-500/15 text-yellow-300 border-yellow-500/25 backdrop-blur-sm">Pending</Badge>;
    case "accepted": return <Badge className="bg-green-500/15 text-green-300 border-green-500/25 backdrop-blur-sm">Accepted</Badge>;
    case "expired": return <Badge className="bg-gray-500/15 text-gray-300 border-gray-500/25 backdrop-blur-sm">Expired</Badge>;
  }
}

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  const handleCopy = async () => {
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };
  return (
    <Button
      variant="ghost"
      size="sm"
      onClick={handleCopy}
      className="h-8 px-3 text-xs text-muted-foreground hover:text-white hover:bg-white/10 rounded-lg"
    >
      {copied ? <><Check className="w-3.5 h-3.5 mr-1 text-green-400" /> Copied!</> : <><Copy className="w-3.5 h-3.5 mr-1" /> Copy</>}
    </Button>
  );
}

function SmsDiagnostics() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [phone, setPhone] = useState("");
  const [sending, setSending] = useState(false);
  const [lastResult, setLastResult] = useState<{ success: boolean; configured: boolean; message: string } | null>(null);

  const handleTestSms = async () => {
    setSending(true);
    setLastResult(null);
    try {
      const token = localStorage.getItem("sf_token") || "";
      const res = await fetch("/api/users/test-sms", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ phone_number: phone.trim() || undefined }),
      });
      const data = await res.json();
      setLastResult(data);
      if (data.success) {
        toast({ title: "Test SMS sent!", description: data.message });
      } else {
        toast({ title: "SMS not sent", description: data.message, variant: "destructive" });
      }
    } catch {
      toast({ title: "Request failed", description: "Could not reach the server.", variant: "destructive" });
    } finally {
      setSending(false);
    }
  };

  return (
    <Card className="glass-panel border-white/5 rounded-2xl overflow-hidden">
      <div className="px-6 py-4 border-b border-white/5 flex items-center gap-3">
        <Smartphone className="w-4 h-4 text-primary" />
        <h2 className="font-semibold text-white">SMS Diagnostics</h2>
        <span className="ml-auto text-xs text-muted-foreground">Test notification delivery</span>
      </div>
      <div className="p-6 space-y-4">
        <p className="text-sm text-muted-foreground">
          Send a test SMS to verify Twilio is configured and phone numbers are being formatted correctly. Leave the phone field blank to send to your own number on file.
        </p>
        <div className="flex gap-3 items-end">
          <div className="flex-1 space-y-1.5">
            <Label className="text-white/80 text-xs">Phone Number <span className="text-muted-foreground">(blank = use your profile phone)</span></Label>
            <Input
              type="tel"
              placeholder="+1 (555) 000-0000"
              value={phone}
              onChange={e => setPhone(e.target.value)}
              className="bg-white/5 border-white/10 text-white placeholder:text-white/30 rounded-xl focus-visible:ring-primary"
            />
          </div>
          <Button
            onClick={handleTestSms}
            disabled={sending}
            className="bg-primary hover:bg-primary/90 text-white rounded-xl shrink-0"
          >
            {sending ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <MessageSquare className="w-4 h-4 mr-2" />}
            Send Test SMS
          </Button>
        </div>

        {lastResult && (
          <div className={`flex items-start gap-3 p-3 rounded-xl border text-sm ${
            lastResult.success
              ? "bg-green-500/10 border-green-500/20 text-green-300"
              : lastResult.configured === false
                ? "bg-yellow-500/10 border-yellow-500/20 text-yellow-300"
                : "bg-red-500/10 border-red-500/20 text-red-300"
          }`}>
            {lastResult.success
              ? <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              : <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />}
            <p>{lastResult.message}</p>
          </div>
        )}

        <div className="text-xs text-muted-foreground space-y-1 border-t border-white/5 pt-3">
          <p className="font-medium text-white/50 uppercase tracking-wide mb-2">Required Environment Variables</p>
          <p><code className="bg-white/5 px-1.5 py-0.5 rounded text-white/70">TWILIO_ACCOUNT_SID</code> — Your Twilio Account SID</p>
          <p><code className="bg-white/5 px-1.5 py-0.5 rounded text-white/70">TWILIO_AUTH_TOKEN</code> — Your Twilio Auth Token</p>
          <p><code className="bg-white/5 px-1.5 py-0.5 rounded text-white/70">TWILIO_PHONE_NUMBER</code> — Your Twilio phone number (E.164 format)</p>
        </div>
      </div>
    </Card>
  );
}

export default function UsersList() {
  const { data: users, isLoading } = useListUsers({});
  const { data: invites, isLoading: invitesLoading } = useListInvites();
  const [isInviteOpen, setIsInviteOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [createdInvite, setCreatedInvite] = useState<Invite | null>(null);
  const [showInvites, setShowInvites] = useState(true);

  const pendingCount = invites?.filter(i => i.status === "pending").length || 0;

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-display font-bold text-white">Team Management</h1>
          <p className="text-muted-foreground mt-1">Manage users, roles, and invite new members.</p>
        </div>
        <Button
          className="bg-primary hover:bg-primary/90 text-primary-foreground rounded-xl shadow-lg shadow-primary/20"
          onClick={() => setIsInviteOpen(true)}
        >
          <UserPlus className="w-4 h-4 mr-2" /> Invite User
        </Button>
      </div>

      {/* Active Users Table */}
      <Card className="glass-panel border-white/5 rounded-2xl overflow-hidden">
        <div className="px-6 py-4 border-b border-white/5 flex items-center gap-3">
          <Users className="w-4 h-4 text-primary" />
          <h2 className="font-semibold text-white">Active Users</h2>
          <span className="ml-auto text-xs text-muted-foreground">{users?.length || 0} members</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="text-xs uppercase bg-white/5 text-muted-foreground border-b border-white/10">
              <tr>
                <th className="px-6 py-4 font-medium">User</th>
                <th className="px-6 py-4 font-medium">Role</th>
                <th className="px-6 py-4 font-medium">Team</th>
                <th className="px-6 py-4 font-medium">Manager</th>
                <th className="px-6 py-4 font-medium">Team Lead</th>
                <th className="px-6 py-4 font-medium">Joined</th>
                <th className="px-6 py-4 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                Array(5).fill(0).map((_, i) => (
                  <tr key={i} className="border-b border-white/5">
                    <td colSpan={7} className="px-6 py-4">
                      <div className="h-6 bg-white/5 animate-pulse rounded" />
                    </td>
                  </tr>
                ))
              ) : (
                users?.map((u) => {
                  const manager = users.find(m => m.id === u.manager_id);
                  const teamLead = users.find(tl => tl.id === (u as any).team_lead_id);
                  return (
                    <tr key={u.id} className="border-b border-white/5 hover:bg-white/[0.02] transition-colors">
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-full bg-primary/10 border border-primary/20 flex items-center justify-center text-sm font-bold text-primary">
                            {u.name.substring(0, 2).toUpperCase()}
                          </div>
                          <div>
                            <div className="font-semibold text-white/90">{u.name}</div>
                            <div className="text-xs text-muted-foreground">{u.email}</div>
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4">{getRoleBadge(u.role)}</td>
                      <td className="px-6 py-4 text-muted-foreground">
                        {u.team_type ? TEAM_LABELS[u.team_type] || u.team_type : "—"}
                      </td>
                      <td className="px-6 py-4 text-muted-foreground text-sm">
                        {manager ? manager.name : "—"}
                      </td>
                      <td className="px-6 py-4 text-muted-foreground text-sm">
                        {teamLead ? teamLead.name : "—"}
                      </td>
                      <td className="px-6 py-4 text-muted-foreground">
                        {format(new Date(u.created_at), "MMM d, yyyy")}
                      </td>
                      <td className="px-6 py-4 text-right">
                        <Button
                          variant="ghost"
                          size="sm"
                          className="text-muted-foreground hover:text-white hover:bg-white/10 flex items-center gap-1"
                          onClick={() => setEditingUser(u)}
                        >
                          <Edit2 className="w-3.5 h-3.5" /> Edit
                        </Button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Invite Tracking Panel */}
      <Card className="glass-panel border-white/5 rounded-2xl overflow-hidden">
        <button
          className="w-full px-6 py-4 border-b border-white/5 flex items-center gap-3 hover:bg-white/[0.02] transition-colors text-left"
          onClick={() => setShowInvites(!showInvites)}
        >
          <Send className="w-4 h-4 text-accent" />
          <h2 className="font-semibold text-white">Invite Tracking</h2>
          {pendingCount > 0 && (
            <span className="px-2 py-0.5 rounded-full text-xs bg-yellow-500/15 text-yellow-300 border border-yellow-500/25">
              {pendingCount} pending
            </span>
          )}
          <span className="ml-auto">
            {showInvites ? <ChevronDown className="w-4 h-4 text-muted-foreground" /> : <ChevronRight className="w-4 h-4 text-muted-foreground" />}
          </span>
        </button>

        <AnimatePresence>
          {showInvites && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="overflow-hidden"
            >
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="text-xs uppercase bg-white/5 text-muted-foreground border-b border-white/10">
                    <tr>
                      <th className="px-6 py-3 font-medium">Invitee</th>
                      <th className="px-6 py-3 font-medium">Role</th>
                      <th className="px-6 py-3 font-medium">Team</th>
                      <th className="px-6 py-3 font-medium">Manager</th>
                      <th className="px-6 py-3 font-medium">Status</th>
                      <th className="px-6 py-3 font-medium">Expires</th>
                      <th className="px-6 py-3 font-medium text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {invitesLoading ? (
                      Array(3).fill(0).map((_, i) => (
                        <tr key={i} className="border-b border-white/5">
                          <td colSpan={7} className="px-6 py-3">
                            <div className="h-5 bg-white/5 animate-pulse rounded" />
                          </td>
                        </tr>
                      ))
                    ) : invites?.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="px-6 py-10 text-center text-muted-foreground">
                          No invites sent yet. Click <strong className="text-white">Invite User</strong> to get started.
                        </td>
                      </tr>
                    ) : (
                      invites?.map(inv => (
                        <InviteRow key={inv.id} invite={inv} />
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </Card>

      <SmsDiagnostics />

      {isInviteOpen && (
        <InviteDialog
          users={users || []}
          onClose={() => setIsInviteOpen(false)}
          onCreated={(inv) => { setIsInviteOpen(false); setCreatedInvite(inv); }}
        />
      )}
      {editingUser && (
        <EditUserDialog user={editingUser} users={users || []} onClose={() => setEditingUser(null)} />
      )}
      {createdInvite && (
        <InviteLinkDialog invite={createdInvite} onClose={() => setCreatedInvite(null)} />
      )}
    </div>
  );
}

function InviteRow({ invite }: { invite: Invite }) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const resendMutation = useResendInvite();
  const cancelMutation = useCancelInvite();
  const [showLink, setShowLink] = useState(false);

  const inviteLink = `${window.location.origin}${import.meta.env.BASE_URL}signup?token=${invite.token}`;

  const handleResend = async () => {
    try {
      await resendMutation.mutateAsync(invite.id);
      queryClient.invalidateQueries({ queryKey: ["invites"] });
      toast({ title: "Invite refreshed", description: "A new 48-hour link has been generated." });
    } catch {
      toast({ title: "Failed to resend", variant: "destructive" });
    }
  };

  const handleCancel = async () => {
    if (!confirm(`Cancel invite for ${invite.email}?`)) return;
    try {
      await cancelMutation.mutateAsync(invite.id);
      queryClient.invalidateQueries({ queryKey: ["invites"] });
      toast({ title: "Invite cancelled" });
    } catch {
      toast({ title: "Failed to cancel", variant: "destructive" });
    }
  };

  return (
    <>
      <tr className="border-b border-white/5 hover:bg-white/[0.02] transition-colors">
        <td className="px-6 py-3">
          <div className="flex items-center gap-2">
            <Mail className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
            <div>
              {(invite.first_name || invite.last_name) && (
                <div className="text-white/90 text-xs font-medium">{[invite.first_name, invite.last_name].filter(Boolean).join(" ")}</div>
              )}
              <div className="text-muted-foreground text-xs">{invite.email}</div>
            </div>
          </div>
        </td>
        <td className="px-6 py-3">{getRoleBadge(invite.role)}</td>
        <td className="px-6 py-3 text-muted-foreground text-xs">
          {invite.team_type ? TEAM_LABELS[invite.team_type] || invite.team_type : "—"}
        </td>
        <td className="px-6 py-3 text-muted-foreground text-xs">{invite.manager_name || "—"}</td>
        <td className="px-6 py-3">{getStatusBadge(invite.status)}</td>
        <td className="px-6 py-3 text-muted-foreground text-xs">
          {invite.status === "accepted" ? (
            <span className="flex items-center gap-1 text-green-400"><CheckCircle2 className="w-3 h-3" /> Used</span>
          ) : invite.status === "expired" ? (
            <span className="flex items-center gap-1 text-red-400"><AlertTriangle className="w-3 h-3" /> Expired</span>
          ) : (
            <span className="flex items-center gap-1 text-yellow-300/80"><Clock className="w-3 h-3" /> {format(new Date(invite.expires_at), "MMM d, h:mm a")}</span>
          )}
        </td>
        <td className="px-6 py-3 text-right">
          <div className="flex items-center justify-end gap-1">
            {invite.status !== "accepted" && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setShowLink(!showLink)}
                className="h-7 px-2 text-xs text-muted-foreground hover:text-primary hover:bg-primary/10"
              >
                <Link className="w-3.5 h-3.5" />
              </Button>
            )}
            {invite.status !== "accepted" && (
              <Button
                variant="ghost"
                size="sm"
                onClick={handleResend}
                disabled={resendMutation.isPending}
                className="h-7 px-2 text-xs text-muted-foreground hover:text-white hover:bg-white/10"
                title="Refresh invite link (48h)"
              >
                {resendMutation.isPending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
              </Button>
            )}
            {invite.status !== "accepted" && (
              <Button
                variant="ghost"
                size="sm"
                onClick={handleCancel}
                disabled={cancelMutation.isPending}
                className="h-7 px-2 text-xs text-muted-foreground hover:text-red-400 hover:bg-red-500/10"
                title="Cancel invite"
              >
                {cancelMutation.isPending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <XIcon className="w-3.5 h-3.5" />}
              </Button>
            )}
          </div>
        </td>
      </tr>
      <AnimatePresence>
        {showLink && (
          <motion.tr
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="border-b border-white/5 bg-primary/5"
          >
            <td colSpan={7} className="px-6 py-3">
              <div className="flex items-center gap-2">
                <Link className="w-3.5 h-3.5 text-primary shrink-0" />
                <span className="text-xs text-white/50 font-mono break-all flex-1 truncate">{inviteLink}</span>
                <CopyButton text={inviteLink} />
              </div>
            </td>
          </motion.tr>
        )}
      </AnimatePresence>
    </>
  );
}

function InviteDialog({
  users,
  onClose,
  onCreated,
}: {
  users: User[];
  onClose: () => void;
  onCreated: (inv: Invite) => void;
}) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const createInvite = useCreateInvite();

  const [form, setForm] = useState({
    email: "",
    first_name: "",
    last_name: "",
    role: "setter",
    team_type: "setter_team",
    manager_id: "none",
    team_lead_id: "none",
  });

  const managers = users.filter(u => u.role === "manager");
  const teamLeads = users.filter(u => u.role === "team_lead");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const invite = await createInvite.mutateAsync({
        email: form.email,
        first_name: form.first_name || undefined,
        last_name: form.last_name || undefined,
        role: form.role,
        team_type: form.team_type || undefined,
        manager_id: (form.manager_id && form.manager_id !== "none") ? parseInt(form.manager_id) : null,
        team_lead_id: (form.team_lead_id && form.team_lead_id !== "none") ? parseInt(form.team_lead_id) : null,
      });
      queryClient.invalidateQueries({ queryKey: ["invites"] });
      toast({ title: "Invite created!", description: `Invite link ready for ${form.email}` });
      onCreated(invite);
    } catch (err: any) {
      const msg = err?.message || "Failed to create invite";
      toast({ title: "Error", description: msg, variant: "destructive" });
    }
  };

  const inputCls = "bg-white/5 border-white/10 text-white placeholder:text-white/30 rounded-xl";
  const selectCls = "bg-white/5 border-white/10 text-white rounded-xl";

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="bg-background/95 backdrop-blur-2xl border border-white/10 rounded-2xl shadow-2xl max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-2xl font-display text-white flex items-center gap-2">
            <UserPlus className="w-5 h-5 text-primary" />
            Invite New User
          </DialogTitle>
          <DialogDescription className="text-muted-foreground">
            Set up their role and team before sending the invite link.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 mt-2">
          <div className="space-y-1.5">
            <Label className="text-white/80">Email Address <span className="text-red-400">*</span></Label>
            <Input
              type="email"
              required
              value={form.email}
              onChange={e => setForm({ ...form, email: e.target.value })}
              placeholder="jane@solarflow.com"
              className={inputCls}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label className="text-white/80">First Name</Label>
              <Input
                value={form.first_name}
                onChange={e => setForm({ ...form, first_name: e.target.value })}
                placeholder="Jane"
                className={inputCls}
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-white/80">Last Name</Label>
              <Input
                value={form.last_name}
                onChange={e => setForm({ ...form, last_name: e.target.value })}
                placeholder="Doe"
                className={inputCls}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label className="text-white/80">Role <span className="text-red-400">*</span></Label>
              <Select value={form.role} onValueChange={v => setForm({ ...form, role: v })}>
                <SelectTrigger className={selectCls}><SelectValue /></SelectTrigger>
                <SelectContent className="bg-popover border-white/10">
                  <SelectItem value="setter">Setter</SelectItem>
                  <SelectItem value="closer">Closer</SelectItem>
                  <SelectItem value="team_lead">Team Lead</SelectItem>
                  <SelectItem value="manager">Manager</SelectItem>
                  <SelectItem value="owner">Owner</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label className="text-white/80">Team Type</Label>
              <Select value={form.team_type} onValueChange={v => setForm({ ...form, team_type: v })}>
                <SelectTrigger className={selectCls}><SelectValue /></SelectTrigger>
                <SelectContent className="bg-popover border-white/10">
                  <SelectItem value="setter_team">Setter Team</SelectItem>
                  <SelectItem value="closer_team">Closer Team</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label className="text-white/80">Assign Manager</Label>
            <Select value={form.manager_id} onValueChange={v => setForm({ ...form, manager_id: v })}>
              <SelectTrigger className={selectCls}>
                <SelectValue placeholder="Select manager..." />
              </SelectTrigger>
              <SelectContent className="bg-popover border-white/10">
                <SelectItem value="none">None</SelectItem>
                {managers.map(m => (
                  <SelectItem key={m.id} value={String(m.id)}>{m.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label className="text-white/80">Assign Team Lead</Label>
            <Select value={form.team_lead_id} onValueChange={v => setForm({ ...form, team_lead_id: v })}>
              <SelectTrigger className={selectCls}>
                <SelectValue placeholder="Select team lead..." />
              </SelectTrigger>
              <SelectContent className="bg-popover border-white/10">
                <SelectItem value="none">None</SelectItem>
                {teamLeads.map(tl => (
                  <SelectItem key={tl.id} value={String(tl.id)}>{tl.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="p-3 rounded-xl bg-primary/10 border border-primary/20 flex gap-3 items-start">
            <Link className="w-4 h-4 text-primary shrink-0 mt-0.5" />
            <p className="text-xs text-primary/80">
              After creating the invite, you'll receive a unique link to share with the user. They'll complete their account setup using this link.
            </p>
          </div>

          <div className="flex gap-3 pt-2">
            <Button type="button" variant="ghost" onClick={onClose} className="text-white hover:bg-white/5 rounded-xl flex-1">
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={createInvite.isPending || !form.email}
              className="bg-primary hover:bg-primary/90 text-white rounded-xl flex-1"
            >
              {createInvite.isPending ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <Send className="w-4 h-4 mr-2" />}
              Create Invite
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function InviteLinkDialog({ invite, onClose }: { invite: Invite; onClose: () => void }) {
  const inviteLink = `${window.location.origin}${import.meta.env.BASE_URL}signup?token=${invite.token}`;
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    await navigator.clipboard.writeText(inviteLink);
    setCopied(true);
    setTimeout(() => setCopied(false), 3000);
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="bg-background/95 backdrop-blur-2xl border border-white/10 rounded-2xl shadow-2xl max-w-md">
        <DialogHeader>
          <DialogTitle className="text-xl font-display text-white flex items-center gap-2">
            <CheckCircle2 className="w-5 h-5 text-green-400" />
            Invite Ready!
          </DialogTitle>
          <DialogDescription className="text-muted-foreground">
            Share this link with {invite.email} to complete their account setup.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 mt-2">
          <div className="p-4 rounded-xl bg-white/5 border border-white/10 space-y-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-primary/15 border border-primary/25 flex items-center justify-center font-bold text-primary text-sm">
                {((invite.first_name || invite.email)[0]).toUpperCase()}
              </div>
              <div>
                {(invite.first_name || invite.last_name) && (
                  <p className="text-white font-semibold">{[invite.first_name, invite.last_name].filter(Boolean).join(" ")}</p>
                )}
                <p className="text-muted-foreground text-sm">{invite.email}</p>
              </div>
              <div className="ml-auto">{getRoleBadge(invite.role)}</div>
            </div>
            {(invite.manager_name || invite.team_type) && (
              <div className="flex gap-4 pl-1 text-xs text-muted-foreground">
                {invite.team_type && <span>Team: <span className="text-white/70">{TEAM_LABELS[invite.team_type] || invite.team_type}</span></span>}
                {invite.manager_name && <span>Manager: <span className="text-white/70">{invite.manager_name}</span></span>}
                {invite.team_lead_name && <span>Team Lead: <span className="text-white/70">{invite.team_lead_name}</span></span>}
              </div>
            )}
          </div>

          <div>
            <Label className="text-white/60 text-xs mb-2 block">Invite Link (expires in 48 hours)</Label>
            <div className="p-3 rounded-xl bg-black/20 border border-white/10 flex items-center gap-2">
              <span className="text-xs text-white/50 font-mono break-all flex-1 min-w-0 truncate">{inviteLink}</span>
            </div>
          </div>

          <Button
            onClick={handleCopy}
            className={`w-full rounded-xl h-11 font-semibold transition-colors ${copied ? "bg-green-500/20 text-green-300 border border-green-500/30" : "bg-primary hover:bg-primary/90 text-white"}`}
          >
            {copied ? (
              <><Check className="w-4 h-4 mr-2" /> Link Copied!</>
            ) : (
              <><Copy className="w-4 h-4 mr-2" /> Copy Invite Link</>
            )}
          </Button>

          <p className="text-center text-xs text-muted-foreground">
            Link expires: {format(new Date(invite.expires_at), "MMM d, yyyy 'at' h:mm a")}
          </p>

          <Button variant="ghost" onClick={onClose} className="w-full text-muted-foreground hover:text-white hover:bg-white/5 rounded-xl">
            Done
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function EditUserDialog({ user, users, onClose }: { user: User; users: User[]; onClose: () => void }) {
  const [form, setForm] = useState({
    name: user.name,
    role: user.role,
    team_type: user.team_type || "setter_team",
    manager_id: user.manager_id ? String(user.manager_id) : "none",
    team_lead_id: (user as any).team_lead_id ? String((user as any).team_lead_id) : "none",
    phone_number: (user as any).phone_number || "",
  });
  const mutation = useUpdateUser();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const managers = users.filter(u => u.role === "manager" && u.id !== user.id);
  const teamLeads = users.filter(u => u.role === "team_lead" && u.id !== user.id);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await mutation.mutateAsync({
        id: user.id,
        data: {
          name: form.name,
          role: form.role as any,
          team_type: form.team_type as any,
          manager_id: (form.manager_id && form.manager_id !== "none") ? parseInt(form.manager_id) : undefined,
          team_lead_id: (form.team_lead_id && form.team_lead_id !== "none") ? parseInt(form.team_lead_id) : undefined,
          phone_number: form.phone_number || undefined,
        } as any,
      });
      queryClient.invalidateQueries({ queryKey: ["users"] });
      toast({ title: "User Updated", description: `${form.name}'s profile has been updated.` });
      onClose();
    } catch {
      toast({ title: "Error", description: "Failed to update user.", variant: "destructive" });
    }
  };

  const inputCls = "bg-white/5 border-white/10 text-white rounded-xl";

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="bg-background/95 backdrop-blur-2xl border border-white/10 rounded-2xl shadow-2xl max-w-lg">
        <DialogHeader>
          <DialogTitle className="font-display text-2xl text-white">Edit User</DialogTitle>
          <DialogDescription className="text-muted-foreground">{user.email}</DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4 mt-2">
          <div className="space-y-1.5">
            <Label className="text-white/80">Full Name</Label>
            <Input value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} className={inputCls} />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label className="text-white/80">Role</Label>
              <Select value={form.role} onValueChange={v => setForm({ ...form, role: v })}>
                <SelectTrigger className={inputCls}><SelectValue /></SelectTrigger>
                <SelectContent className="bg-popover border-white/10">
                  <SelectItem value="setter">Setter</SelectItem>
                  <SelectItem value="closer">Closer</SelectItem>
                  <SelectItem value="team_lead">Team Lead</SelectItem>
                  <SelectItem value="manager">Manager</SelectItem>
                  <SelectItem value="owner">Owner</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label className="text-white/80">Team Type</Label>
              <Select value={form.team_type} onValueChange={v => setForm({ ...form, team_type: v })}>
                <SelectTrigger className={inputCls}><SelectValue /></SelectTrigger>
                <SelectContent className="bg-popover border-white/10">
                  <SelectItem value="setter_team">Setter Team</SelectItem>
                  <SelectItem value="closer_team">Closer Team</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label className="text-white/80">Assigned Manager</Label>
            <Select value={form.manager_id} onValueChange={v => setForm({ ...form, manager_id: v })}>
              <SelectTrigger className={inputCls}>
                <SelectValue placeholder="No manager assigned" />
              </SelectTrigger>
              <SelectContent className="bg-popover border-white/10">
                <SelectItem value="none">None</SelectItem>
                {managers.map(m => (
                  <SelectItem key={m.id} value={String(m.id)}>{m.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label className="text-white/80">Assigned Team Lead</Label>
            <Select value={form.team_lead_id} onValueChange={v => setForm({ ...form, team_lead_id: v })}>
              <SelectTrigger className={inputCls}>
                <SelectValue placeholder="No team lead assigned" />
              </SelectTrigger>
              <SelectContent className="bg-popover border-white/10">
                <SelectItem value="none">None</SelectItem>
                {teamLeads.map(tl => (
                  <SelectItem key={tl.id} value={String(tl.id)}>{tl.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label className="text-white/80">Phone Number <span className="text-muted-foreground text-xs">(for SMS notifications)</span></Label>
            <Input
              type="tel"
              placeholder="+1 (555) 000-0000"
              value={form.phone_number}
              onChange={e => setForm({ ...form, phone_number: e.target.value })}
              className={inputCls}
            />
          </div>

          <div className="p-3 rounded-xl bg-yellow-500/10 border border-yellow-500/20 text-xs text-yellow-200/80">
            Role and team changes take effect immediately. The user's permissions will update on their next page load.
          </div>

          <div className="flex gap-3 pt-2">
            <Button type="button" variant="ghost" onClick={onClose} className="text-white hover:bg-white/5 rounded-xl flex-1">Cancel</Button>
            <Button type="submit" disabled={mutation.isPending} className="bg-primary hover:bg-primary/90 rounded-xl flex-1">
              {mutation.isPending && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              Save Changes
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
