export function DashboardEntrySkeleton({ status }: { status: string }) {
  return (
    <main className="public-flow-column mx-auto pt-8 sm:pt-16" data-training-design="true">
      <p role="status" className="subtitle">{status}</p>
      <div aria-hidden="true" className="mt-4 grid gap-3">
        <div className="motion-skeleton h-7 w-32 rounded-md" />
        <div className="motion-skeleton h-5 w-3/4 rounded-md" />
        <div className="motion-skeleton h-16 rounded-(--app-radius)" />
        <div className="motion-skeleton h-24 rounded-(--app-radius)" />
      </div>
    </main>
  );
}
