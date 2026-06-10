import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { qk, type PublicFormDto } from "@qub/shared";
import { publicApi } from "@/features/public/api";
import { useResponsePipeline } from "@/features/public/useResponsePipeline";
import { FormFlow } from "@/renderer/FormFlow";
import { FullPageSpinner } from "@/components/ui/spinner";
import { Wordmark } from "@/components/brand/Wordmark";

export const Route = createFileRoute("/to/$slug")({
  component: PublicFormPage,
});

function PublicFormPage() {
  const { slug } = Route.useParams();
  const { data, isLoading, isError } = useQuery({
    queryKey: qk.publicForm(slug),
    queryFn: () => publicApi.getForm(slug),
    retry: false,
    staleTime: 5 * 60 * 1000,
  });

  if (isLoading) return <FullPageSpinner />;
  if (isError || !data) return <StatePage title="Form not found" message="This form doesn't exist or isn't published." />;
  if (data.state === "closed")
    return <StatePage title="This form is closed" message="It's no longer accepting responses." />;
  if (data.state === "limit_reached")
    return <StatePage title="This form is full" message="It has reached its response limit." />;

  return <LiveForm form={data.form} />;
}

function LiveForm({ form }: { form: PublicFormDto }) {
  const handlers = useResponsePipeline(form, "live");
  return (
    <div className="h-screen w-screen">
      <FormFlow form={form} mode="live" handlers={handlers} />
    </div>
  );
}

function StatePage({ title, message }: { title: string; message: string }) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-canvas px-6 text-center">
      <Wordmark className="mb-4" />
      <h1 className="text-2xl font-bold text-ink">{title}</h1>
      <p className="max-w-sm text-muted">{message}</p>
    </div>
  );
}
