import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { loginSchema, type LoginInput } from "@qub/shared";
import { toast } from "sonner";
import { AuthShell } from "@/components/auth/AuthShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FormField } from "@/components/ui/field";
import { useAuth } from "@/auth/AuthProvider";
import { ApiError } from "@/lib/api";
import { landingForSession } from "@/lib/nav";

const searchSchema = z.object({ redirect: z.string().optional() });

/**
 * Decide whether a `redirect` query value is safe to navigate to after login.
 *
 * This runs on attacker-influenceable input (anyone can craft a login link with
 * `?redirect=…`), so it must REJECT:
 *   - external / protocol-relative targets that would let a phishing link bounce
 *     a freshly-authenticated user off-site (e.g. "https://evil.com", "//evil.com")
 *   - auth routes themselves ("/login", "/signup", …), which would re-loop the user
 * and ACCEPT only internal, in-app paths.
 *
 */
const AUTH_ROUTES = ["/login", "/signup", "/forgot-password", "/reset-password", "/verify-email"];

function isSafeRedirect(redirect: string): boolean {
  // Single internal absolute path only: exactly one leading "/", ruling out
  // protocol-relative ("//evil.com") and absolute ("https://…") targets.
  if (!redirect.startsWith("/") || redirect.startsWith("//")) return false;
  // Backslashes and control chars (tab/newline) can be normalised by browsers
  // into a "//host" escape, so reject them outright. The control range is the
  // point of the check, so no-control-regex is suppressed deliberately.
  // eslint-disable-next-line no-control-regex
  if (/[\x00-\x1f\x5c]/.test(redirect)) return false;
  // Compare on the path alone, then refuse auth routes and their subpaths so a
  // just-authenticated user is never looped back to login/signup/etc.
  const path = redirect.split(/[?#]/, 1)[0]!;
  return !AUTH_ROUTES.some((route) => path === route || path.startsWith(`${route}/`));
}

export const Route = createFileRoute("/login")({
  validateSearch: searchSchema,
  component: LoginPage,
});

function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const { redirect } = Route.useSearch();
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<LoginInput>({ resolver: zodResolver(loginSchema) });

  async function onSubmit(values: LoginInput) {
    try {
      const session = await login(values);
      const target =
        redirect && isSafeRedirect(redirect) ? redirect : landingForSession(session);
      navigate({ to: target });
    } catch (err) {
      if (err instanceof ApiError && err.code === "unauthorized") {
        setError("password", { message: err.message });
      } else {
        toast.error(err instanceof Error ? err.message : "Something went wrong.");
      }
    }
  }

  return (
    <AuthShell
      title="Welcome back"
      subtitle="Log in to your Qub-Forms account."
      footer={
        <>
          New here?{" "}
          <Link to="/signup" className="font-semibold text-brand hover:underline">
            Create an account
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <FormField label="Email" htmlFor="email" error={errors.email?.message}>
          <Input
            id="email"
            type="email"
            autoComplete="email"
            autoFocus
            aria-invalid={!!errors.email}
            {...register("email")}
          />
        </FormField>
        <FormField label="Password" htmlFor="password" error={errors.password?.message}>
          <Input
            id="password"
            type="password"
            autoComplete="current-password"
            aria-invalid={!!errors.password}
            {...register("password")}
          />
        </FormField>
        <div className="text-right">
          <Link
            to="/forgot-password"
            className="text-sm text-muted hover:text-ink hover:underline"
          >
            Forgot password?
          </Link>
        </div>
        <Button type="submit" variant="brand" className="w-full" disabled={isSubmitting}>
          {isSubmitting ? "Logging in…" : "Log in"}
        </Button>
      </form>
    </AuthShell>
  );
}
