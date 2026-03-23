import { useMutation, useQuery } from "@tanstack/react-query";
import { customFetch } from "./custom-fetch";

export type Invite = {
  id: number;
  email: string;
  token: string;
  role: string;
  team_type: string | null;
  manager_id: number | null;
  manager_name: string | null;
  team_lead_id: number | null;
  team_lead_name: string | null;
  first_name: string | null;
  last_name: string | null;
  expires_at: string;
  used: boolean;
  status: "pending" | "accepted" | "expired";
  created_at: string;
};

export type CreateInviteRequest = {
  email: string;
  first_name?: string;
  last_name?: string;
  role: string;
  team_type?: string;
  manager_id?: number | null;
  team_lead_id?: number | null;
};

export type SignupRequest = {
  token: string;
  password: string;
};

export type InvitePreview = {
  email: string;
  first_name: string | null;
  last_name: string | null;
  role: string;
  team_type: string | null;
};

export const useListInvites = () => {
  return useQuery<Invite[]>({
    queryKey: ["invites"],
    queryFn: () => customFetch<Invite[]>("/api/invites", { method: "GET" }),
  });
};

export const useGetInviteByToken = (token: string | null) => {
  return useQuery<InvitePreview>({
    queryKey: ["invite", token],
    queryFn: () => customFetch<InvitePreview>(`/api/invites/${token}`, { method: "GET" }),
    enabled: Boolean(token),
    retry: false,
  });
};

export const useCreateInvite = () => {
  return useMutation<Invite, Error, CreateInviteRequest>({
    mutationFn: (data) =>
      customFetch<Invite>("/api/invites", {
        method: "POST",
        body: JSON.stringify(data),
      }),
  });
};

export const useResendInvite = () => {
  return useMutation<Invite, Error, number>({
    mutationFn: (id) =>
      customFetch<Invite>(`/api/invites/${id}/resend`, { method: "POST" }),
  });
};

export const useCancelInvite = () => {
  return useMutation<void, Error, number>({
    mutationFn: (id) =>
      customFetch<void>(`/api/invites/${id}`, { method: "DELETE" }),
  });
};

export const useSignup = () => {
  return useMutation<
    { token: string; user: { id: number; name: string; email: string; role: string; team_type: string | null } },
    Error,
    SignupRequest
  >({
    mutationFn: (data) =>
      customFetch("/api/auth/signup", {
        method: "POST",
        body: JSON.stringify(data),
      }),
  });
};
