import { createFileRoute } from "@tanstack/react-router";
import {
  ErrorPage,
  isErrorStatusCode,
} from "@/components/errors/ErrorPage";

export const Route = createFileRoute("/errors/$status")({
  component: StatusErrorPage,
});

function StatusErrorPage() {
  const { status: statusParam } = Route.useParams();
  const status = Number(statusParam);

  return (
    <ErrorPage
      status={isErrorStatusCode(status) ? status : 404}
      onRetry={
        status >= 500 && status !== 501
          ? () => window.location.reload()
          : undefined
      }
    />
  );
}
