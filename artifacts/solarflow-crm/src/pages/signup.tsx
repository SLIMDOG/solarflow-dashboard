import { useState, useEffect } from "react";
import { useLocation, useSearch } from "wouter";
import { useGetInviteByToken, useSignup } from "@workspace/api-client-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { Loader2, Sun, CheckCircle2, AlertTriangle, Eye, EyeOff } from "lucide-react";
import { motion } from "framer-motion";

const ROLE_LABELS: Record<string, string> = {
  setter: "Setter",
  closer: "Closer",
  team_lead: "Team Lead",
  manager: "Manager",
};

const TEAM_LABELS: Record<string, string> = {
  setter_team: "Setter Team",
  closer_team: "Closer Team",
};

export default function SignupPage() {
  const search = useSearch();
  const [, navigate] = useLocation();
  const { toast } = useToast();

  const params = new URLSearchParams(search);
  const token = params.get("token");

  const { data: invite, isLoading: inviteLoading, error: inviteError } = useGetInviteByToken(token);
  const signupMutation = useSignup();

  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  useEffect(() => {
    if (invite) {
      setFirstName(invite.first_name || "");
      setLastName(invite.last_name || "");
    }
  }, [invite]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    if (password !== confirmPassword) {
      toast({ title: "Passwords don't match", variant: "destructive" });
      return;
    }
    if (password.length < 8) {
      toast({ title: "Password too short", description: "Must be at least 8 characters.", variant: "destructive" });
      return;
    }

    try {
      const result = await signupMutation.mutateAsync({ token, password });
      localStorage.setItem("sf_token", result.token);
      toast({ title: "Welcome to SolarFlow!", description: `Account created for ${result.user.name}` });
      window.location.href = import.meta.env.BASE_URL + "dashboard";
    } catch (err: any) {
      const msg = err?.message || "Account creation failed. Please try again.";
      toast({ title: "Signup failed", description: msg, variant: "destructive" });
    }
  };

  const inputCls = "bg-white/5 border-white/10 text-white placeholder:text-white/30 rounded-xl h-11 focus-visible:ring-primary/50";

  if (!token) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background p-4">
        <div className="text-center max-w-sm">
          <AlertTriangle className="w-16 h-16 mx-auto text-yellow-400 mb-4" />
          <h1 className="text-2xl font-display font-bold text-white mb-2">Invalid Invite Link</h1>
          <p className="text-muted-foreground mb-6">This invite link is missing a token. Please check the link and try again.</p>
          <Button onClick={() => navigate("/login")} className="bg-primary hover:bg-primary/90 rounded-xl">
            Go to Login
          </Button>
        </div>
      </div>
    );
  }

  if (inviteLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Loader2 className="w-10 h-10 text-primary animate-spin" />
      </div>
    );
  }

  if (inviteError || !invite) {
    const errMsg = (inviteError as any)?.message || "This invite link is invalid or has expired.";
    return (
      <div className="min-h-screen flex items-center justify-center bg-background p-4">
        <div className="text-center max-w-sm">
          <AlertTriangle className="w-16 h-16 mx-auto text-red-400 mb-4" />
          <h1 className="text-2xl font-display font-bold text-white mb-2">Invite Unavailable</h1>
          <p className="text-muted-foreground mb-6">{errMsg}</p>
          <Button onClick={() => navigate("/login")} className="bg-primary hover:bg-primary/90 rounded-xl">
            Go to Login
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-background p-4">
      <div
        className="fixed inset-0 z-0 pointer-events-none"
        style={{
          background: `
            radial-gradient(ellipse 70% 50% at 10% 10%, rgba(14,165,233,0.07) 0%, transparent 60%),
            radial-gradient(ellipse 60% 40% at 90% 90%, rgba(139,92,246,0.05) 0%, transparent 60%)
          `,
        }}
      />

      <motion.div
        initial={{ opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="relative z-10 w-full max-w-md"
      >
        <div className="bg-card/70 backdrop-blur-2xl border border-white/10 rounded-3xl shadow-2xl p-8">
          <div className="text-center mb-8">
            <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-primary to-accent flex items-center justify-center shadow-lg shadow-primary/30 mx-auto mb-4">
              <Sun className="w-8 h-8 text-white" />
            </div>
            <h1 className="text-3xl font-display font-bold text-white">SolarFlow CRM</h1>
            <p className="text-muted-foreground mt-1">Complete your account setup</p>
          </div>

          <div className="p-4 rounded-xl bg-primary/10 border border-primary/20 mb-6 space-y-2">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-primary shrink-0" />
              <span className="text-sm text-white/90">
                <span className="font-semibold">{invite.email}</span>
              </span>
            </div>
            <div className="flex items-center gap-4 pl-6">
              <span className="text-xs text-muted-foreground">
                Role: <span className="text-primary font-medium">{ROLE_LABELS[invite.role] || invite.role}</span>
              </span>
              {invite.team_type && (
                <span className="text-xs text-muted-foreground">
                  Team: <span className="text-primary font-medium">{TEAM_LABELS[invite.team_type] || invite.team_type}</span>
                </span>
              )}
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-white/70 text-sm">First Name</Label>
                <Input
                  value={firstName}
                  onChange={e => setFirstName(e.target.value)}
                  placeholder="Jane"
                  className={inputCls}
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-white/70 text-sm">Last Name</Label>
                <Input
                  value={lastName}
                  onChange={e => setLastName(e.target.value)}
                  placeholder="Doe"
                  className={inputCls}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label className="text-white/70 text-sm">Email</Label>
              <Input
                value={invite.email}
                disabled
                className="bg-white/5 border-white/5 text-white/50 rounded-xl h-11 cursor-not-allowed"
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-white/70 text-sm">Password <span className="text-red-400">*</span></Label>
              <div className="relative">
                <Input
                  type={showPassword ? "text" : "password"}
                  required
                  minLength={8}
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  placeholder="At least 8 characters"
                  className={`${inputCls} pr-10`}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-white/40 hover:text-white/70 transition-colors"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              {password.length > 0 && password.length < 8 && (
                <p className="text-xs text-red-400">Password must be at least 8 characters</p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label className="text-white/70 text-sm">Confirm Password <span className="text-red-400">*</span></Label>
              <div className="relative">
                <Input
                  type={showConfirm ? "text" : "password"}
                  required
                  value={confirmPassword}
                  onChange={e => setConfirmPassword(e.target.value)}
                  placeholder="Repeat your password"
                  className={`${inputCls} pr-10`}
                />
                <button
                  type="button"
                  onClick={() => setShowConfirm(!showConfirm)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-white/40 hover:text-white/70 transition-colors"
                >
                  {showConfirm ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              {confirmPassword.length > 0 && password !== confirmPassword && (
                <p className="text-xs text-red-400">Passwords do not match</p>
              )}
            </div>

            <Button
              type="submit"
              disabled={signupMutation.isPending || !password || password !== confirmPassword || password.length < 8}
              className="w-full bg-primary hover:bg-primary/90 text-white rounded-xl h-12 text-base font-semibold mt-2 shadow-lg shadow-primary/20"
            >
              {signupMutation.isPending ? (
                <><Loader2 className="w-5 h-5 mr-2 animate-spin" /> Creating Account...</>
              ) : (
                "Create Account & Sign In"
              )}
            </Button>
          </form>

          <p className="text-center text-xs text-muted-foreground mt-6">
            Already have an account?{" "}
            <button onClick={() => navigate("/login")} className="text-primary hover:underline">
              Sign in
            </button>
          </p>
        </div>
      </motion.div>
    </div>
  );
}
