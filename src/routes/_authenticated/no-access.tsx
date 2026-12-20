import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { ShieldX } from "lucide-react";
import { accessQuery } from "@/lib/access.functions";
import { Panel } from "@/components/page-bits";

export const Route = createFileRoute("/_authenticated/no-access")({
  head: () => ({
    meta: [
      { title: "No access yet — Asset Management System" },
      {
        name: "description",
        content: "Request app access and region assignments from a Super Admin.",
      },
      { property: "og:title", content: "No access yet — Asset Management System" },
      {
        property: "og:description",
        content: "Request app access and region assignments from a Super Admin.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: NoAccessPage,
});

function NoAccessPage() {
  const { data: access } = useSuspenseQuery(accessQuery);
  return (
    <main className="mx-auto flex max-w-xl items-center px-4 py-16">
      <Panel className="w-full text-center">
        <ShieldX className="mx-auto mb-4 size-10 text-primary" />
        <h1 className="text-2xl font-semibold">No access yet</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {access && !access.active
            ? "Your app access is currently inactive."
            : "Your sign-in account works, but this email has not been given app access."}
        </p>
        <div className="mt-6 rounded-md bg-accent/50 p-4 text-left text-sm">
          <p className="font-medium">What happens next</p>
          <ol className="mt-2 list-decimal space-y-1 pl-5 text-muted-foreground">
            <li>Ask a Super Admin to open Users.</li>
            <li>They add your sign-in email, role, regions, and set Active on.</li>
          </ol>
        </div>
      </Panel>
    </main>
  );
}
