import { Link } from "@tanstack/react-router";
import { Wordmark } from "@/components/brand/Wordmark";
import { buttonVariants } from "@/components/ui/button";
import { useAuth } from "@/auth/AuthProvider";

/** Public marketing header (landing + templates), auth-aware. */
export function MarketingHeader() {
  const { session } = useAuth();
  const workspaceSlug = session?.workspaces[0]?.slug;

  return (
    <header className="mx-auto flex max-w-6xl items-center justify-between px-6 py-5">
      <Link to="/" aria-label="Qub-Forms home">
        <Wordmark />
      </Link>
      <nav className="flex items-center gap-2">
        <Link to="/templates" className={buttonVariants({ variant: "ghost", size: "sm" })}>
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
            <Link to="/login" className={buttonVariants({ variant: "ghost", size: "sm" })}>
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
