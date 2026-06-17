import { Link } from "@tanstack/react-router";
import { Wordmark } from "@/components/brand/Wordmark";
import { buttonVariants } from "@/components/ui/button";
import { useAuth } from "@/auth/AuthProvider";

/** Public marketing header (landing + templates), auth-aware. */
export function MarketingHeader() {
  const { session } = useAuth();
  const workspaceSlug = session?.workspaces[0]?.slug;

  return (
    <header className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-4 sm:px-8 sm:py-5">
      <Link to="/" aria-label="Qub-Forms home">
        <Wordmark className="gap-2 sm:gap-2.5" logoClassName="h-8 w-8" />
      </Link>
      <nav className="flex min-w-0 items-center gap-0.5 sm:gap-2">
        <Link
          to="/templates"
          className={`!hidden sm:!inline-flex ${buttonVariants({ variant: "ghost", size: "sm" })}`}
        >
          Templates
        </Link>
        {session && workspaceSlug ? (
          <Link
            to="/workspaces/$wsSlug"
            params={{ wsSlug: workspaceSlug }}
            className={buttonVariants({ variant: "brand", size: "sm" })}
          >
            Dashboard
          </Link>
        ) : (
          <>
            <Link to="/login" className={`!hidden sm:!inline-flex ${buttonVariants({ variant: "ghost", size: "sm" })}`}>
              Log in
            </Link>
            <Link to="/signup" className={buttonVariants({ variant: "brand", size: "sm" })}>
              Get started
            </Link>
          </>
        )}
      </nav>
    </header>
  );
}
