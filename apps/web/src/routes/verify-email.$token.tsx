import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { AuthShell } from "@/components/auth/AuthShell";
import { buttonVariants } from "@/components/ui/button";
import { api } from "@/lib/api";

export const Route = createFileRoute("/verify-email/$token")({
  component: VerifyEmailPage,
});

function VerifyEmailPage() {
  const { token } = Route.useParams();
  const { isPending, isError } = useQuery({
    queryKey: ["verify-email", token],
    queryFn: () => api.get(`/auth/verify-email/${token}`),
    retry: false,
  });

  return (
    <AuthShell title="Email verification">
      {isPending ? (
        <p className="text-sm text-muted">Verifying your email…</p>
      ) : isError ? (
        <div className="space-y-4">
          <p className="text-sm text-red-600">
            This verification link is invalid or has expired.
          </p>
          <Link to="/login" className={buttonVariants({ variant: "outline" })}>
            Go to login
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          <p className="text-sm text-ink">
            ✅ Your email is verified. You're all set!
          </p>
          <Link to="/login" className={buttonVariants({ variant: "brand" })}>
            Continue to login
          </Link>
        </div>
      )}
    </AuthShell>
  );
}
