import { useState } from "react";
import { useListUsers, useCreateUser, useUpdateUser } from "@workspace/api-client-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { UserPlus, ShieldAlert, Loader2, Edit2 } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { useQueryClient } from "@tanstack/react-query";
import { Skeleton } from "@/components/ui/skeleton";
import { format } from "date-fns";

type User = NonNullable<ReturnType<typeof useListUsers>["data"]>[number];

function getRoleBadge(role: string) {
  switch (role) {
    case "manager": return <Badge className="bg-red-500/20 text-red-300 border-red-500/30">Manager</Badge>;
    case "team_lead": return <Badge className="bg-purple-500/20 text-purple-300 border-purple-500/30">Team Lead</Badge>;
    case "closer": return <Badge className="bg-blue-500/20 text-blue-300 border-blue-500/30">Closer</Badge>;
    default: return <Badge className="bg-green-500/20 text-green-300 border-green-500/30">Setter</Badge>;
  }
}

export default function UsersList() {
  const { data: users, isLoading } = useListUsers({});
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<User | null>(null);

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-display font-bold text-white">Team Management</h1>
          <p className="text-muted-foreground mt-1">Manage user roles and access.</p>
        </div>
        <Button
          className="bg-primary hover:bg-primary/90 text-primary-foreground rounded-xl shadow-lg shadow-primary/20"
          onClick={() => setIsCreateOpen(true)}
        >
          <UserPlus className="w-4 h-4 mr-2" /> Invite User
        </Button>
      </div>

      <Card className="glass-panel border-white/5 rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="text-xs uppercase bg-white/5 text-muted-foreground border-b border-white/10">
              <tr>
                <th className="px-6 py-4 font-medium">User</th>
                <th className="px-6 py-4 font-medium">Role</th>
                <th className="px-6 py-4 font-medium">Team Type</th>
                <th className="px-6 py-4 font-medium">Joined</th>
                <th className="px-6 py-4 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                Array(5).fill(0).map((_, i) => (
                  <tr key={i} className="border-b border-white/5">
                    <td colSpan={5} className="px-6 py-4">
                      <div className="h-6 bg-white/5 animate-pulse rounded" />
                    </td>
                  </tr>
                ))
              ) : (
                users?.map((u) => (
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
                      {u.team_type ? (
                        <span className="capitalize">{u.team_type.replace("_", " ")}</span>
                      ) : "—"}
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
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {isCreateOpen && <CreateUserDialog onClose={() => setIsCreateOpen(false)} />}
      {editingUser && <EditUserDialog user={editingUser} onClose={() => setEditingUser(null)} />}
    </div>
  );
}

function CreateUserDialog({ onClose }: { onClose: () => void }) {
  const [formData, setFormData] = useState({
    name: "", email: "", password: "", role: "setter", team_type: "setter_team",
  });
  const mutation = useCreateUser();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await mutation.mutateAsync({ data: formData as any });
      queryClient.invalidateQueries();
      toast({ title: "User Created", description: `${formData.name} has been added to the system.` });
      onClose();
    } catch {
      toast({ title: "Error", description: "Failed to create user.", variant: "destructive" });
    }
  };

  const inputCls = "bg-white/5 border-white/10 text-white rounded-xl";

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-[425px] bg-background/95 backdrop-blur-xl border-white/10 text-white rounded-2xl">
        <DialogHeader>
          <DialogTitle className="font-display text-2xl">Invite User</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4 py-4">
          <div className="space-y-2">
            <Label>Full Name *</Label>
            <Input required value={formData.name} onChange={e => setFormData({ ...formData, name: e.target.value })} className={inputCls} placeholder="Jane Doe" />
          </div>
          <div className="space-y-2">
            <Label>Email *</Label>
            <Input type="email" required value={formData.email} onChange={e => setFormData({ ...formData, email: e.target.value })} className={inputCls} placeholder="jane@solarflow.com" />
          </div>
          <div className="space-y-2">
            <Label>Initial Password *</Label>
            <Input type="password" required value={formData.password} onChange={e => setFormData({ ...formData, password: e.target.value })} className={inputCls} />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Role *</Label>
              <Select value={formData.role} onValueChange={v => setFormData({ ...formData, role: v })}>
                <SelectTrigger className={inputCls}><SelectValue /></SelectTrigger>
                <SelectContent className="bg-popover border-white/10">
                  <SelectItem value="setter">Setter</SelectItem>
                  <SelectItem value="closer">Closer</SelectItem>
                  <SelectItem value="team_lead">Team Lead</SelectItem>
                  <SelectItem value="manager">Manager</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Team Type</Label>
              <Select value={formData.team_type} onValueChange={v => setFormData({ ...formData, team_type: v })}>
                <SelectTrigger className={inputCls}><SelectValue /></SelectTrigger>
                <SelectContent className="bg-popover border-white/10">
                  <SelectItem value="setter_team">Setter Team</SelectItem>
                  <SelectItem value="closer_team">Closer Team</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="bg-yellow-500/10 border border-yellow-500/20 p-3 rounded-xl flex gap-3 items-start">
            <ShieldAlert className="w-5 h-5 text-yellow-500 shrink-0 mt-0.5" />
            <p className="text-xs text-yellow-200/80">Share the initial password securely — the user should change it on first login.</p>
          </div>
          <DialogFooter className="mt-6">
            <Button type="button" variant="ghost" onClick={onClose} className="hover:bg-white/5 text-white rounded-xl">Cancel</Button>
            <Button type="submit" disabled={mutation.isPending} className="bg-primary hover:bg-primary/90 rounded-xl">
              {mutation.isPending && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              Create Account
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function EditUserDialog({ user, onClose }: { user: User; onClose: () => void }) {
  const [formData, setFormData] = useState({
    name: user.name,
    role: user.role,
    team_type: user.team_type || "setter_team",
  });
  const mutation = useUpdateUser();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await mutation.mutateAsync({ id: user.id, data: formData as any });
      queryClient.invalidateQueries();
      toast({ title: "User Updated", description: `${formData.name}'s profile has been updated.` });
      onClose();
    } catch {
      toast({ title: "Error", description: "Failed to update user.", variant: "destructive" });
    }
  };

  const inputCls = "bg-white/5 border-white/10 text-white rounded-xl";

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-[425px] bg-background/95 backdrop-blur-xl border-white/10 text-white rounded-2xl">
        <DialogHeader>
          <DialogTitle className="font-display text-2xl">Edit User</DialogTitle>
          <p className="text-sm text-muted-foreground">{user.email}</p>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4 py-4">
          <div className="space-y-2">
            <Label>Full Name</Label>
            <Input value={formData.name} onChange={e => setFormData({ ...formData, name: e.target.value })} className={inputCls} />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Role</Label>
              <Select value={formData.role} onValueChange={v => setFormData({ ...formData, role: v })}>
                <SelectTrigger className={inputCls}><SelectValue /></SelectTrigger>
                <SelectContent className="bg-popover border-white/10">
                  <SelectItem value="setter">Setter</SelectItem>
                  <SelectItem value="closer">Closer</SelectItem>
                  <SelectItem value="team_lead">Team Lead</SelectItem>
                  <SelectItem value="manager">Manager</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Team Type</Label>
              <Select value={formData.team_type} onValueChange={v => setFormData({ ...formData, team_type: v })}>
                <SelectTrigger className={inputCls}><SelectValue /></SelectTrigger>
                <SelectContent className="bg-popover border-white/10">
                  <SelectItem value="setter_team">Setter Team</SelectItem>
                  <SelectItem value="closer_team">Closer Team</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter className="mt-6">
            <Button type="button" variant="ghost" onClick={onClose} className="hover:bg-white/5 text-white rounded-xl">Cancel</Button>
            <Button type="submit" disabled={mutation.isPending} className="bg-primary hover:bg-primary/90 rounded-xl">
              {mutation.isPending && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              Save Changes
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
