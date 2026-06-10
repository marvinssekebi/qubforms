import * as React from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { qk } from "@qub/shared";
import { useAuth } from "@/auth/AuthProvider";
import { settingsApi } from "@/features/settings/api";
import { Wordmark } from "@/components/brand/Wordmark";
import { Button, buttonVariants } from "@/components/ui/button";
import { FullPageSpinner } from "@/components/ui/spinner";
import { toast } from "sonner";

export const Route = createFileRoute("/invites/$token")({
  component: AcceptInvitePage,
});

function AcceptInvitePage() {
  const { token } = Route.useParams();
  const { session, isLoading: authLoading } = useAuth();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [accepting, setAccepting] = React.useState(false);

  const { data: preview, isLoading, isError } = useQuery({
    queryKey: ["invite", token],
    queryFn: () => settingsApi.previewInvite(token),
    retry: false,
  });

  if (isLoading || authLoading) return <FullPageSpinner />;

  async function accept() {
    setAccepting(true);
    try {
      const { workspaceSlug } = await settingsApi.acceptInvite(token);
      await qc.invalidateQueries({ queryKey: qk.me() });
      toast.success("You've joined the workspace.");
      navigate({ to: "/workspaces/$wsSlug", params: { wsSlug: workspaceSlug } });
    } catch (e) {
      toast.error((e as Error).message);
      setAccepting(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-canvas px-6 text-center">
      <Wordmark className="mb-2" />
      {isError || !preview ? (
        <>
          <h1 className="text-2xl font-bold text-ink">Invite not found</h1>
          <p className="max-w-sm text-muted">This invite is invalid or has already been used.</p>
          <Link to="/" className={buttonVariants({ variant: "outline" })}>
            Go home
          </Link>
        </>
      ) : preview.expired ? (
        <>
          <h1 className="text-2xl font-bold text-ink">This invite has expired</h1>
          <p className="max-w-sm text-muted">Ask an admin of {preview.workspaceName} to send a new one.</p>
        </>
      ) : (
        <>
          <h1 className="text-2xl font-bold text-ink">Join {preview.workspaceName}</h1>
          <p className="max-w-sm text-muted">
            You've been invited as a <strong>{preview.role}</strong> ({preview.email}).
          </p>
          {!session ? (
            <div className="flex flex-col items-center gap-2">
              <p className="text-sm text-muted">Sign in with {preview.email} to accept.</p>
              <div className="flex gap-2">
                <Link to="/login" className={buttonVariants({ variant: "brand" })}>
                  Log in
                </Link>
                <Link to="/signup" className={buttonVariants({ variant: "outline" })}>
                  Sign up
                </Link>
              </div>
            </div>
          ) : session.user.email.toLowerCase() !== preview.email.toLowerCase() ? (
            <p className="max-w-sm text-sm text-amber-700">
              You're signed in as {session.user.email}, but this invite is for {preview.email}.
              Log in with the right account to accept.
            </p>
          ) : (
            <Button variant="brand" onClick={accept} disabled={accepting}>
              {accepting ? "Joining…" : "Accept invite"}
            </Button>
          )}
        </>
      )}
    </div>
  );
}
