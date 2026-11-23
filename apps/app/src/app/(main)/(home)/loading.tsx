import { PageBody } from "@bandcoin/ui/patterns/page-header";
import { Skeleton } from "@bandcoin/ui/patterns/skeleton";

/** Home while its data loads: the hero's shape, then three carousel rows. In its own route group
 * so only Home gets it; the other pages already render their frame at once. */
export default function HomeLoading() {
  return (
    <div role="status" aria-label="Loading">
      <section className="bleed relative isolate overflow-hidden border-b">
        <div className="grid max-w-[var(--page-max,96rem)] px-4 pt-6 pb-6 sm:px-8 lg:pt-8">
          <div className="grid items-center gap-8 md:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)] md:gap-10">
            <div className="flex justify-center md:order-last">
              <Skeleton className="aspect-square w-[min(52vw,12rem)] rotate-3 rounded-[1.6rem] sm:w-[14rem] md:w-full md:max-w-[17rem]" />
            </div>
            <div className="grid content-center gap-4">
              <Skeleton className="h-5 w-40" />
              <Skeleton className="h-14 w-full max-w-md" />
              <Skeleton className="h-4 w-full max-w-xl" />
              <Skeleton className="h-16 w-36 rounded-2xl" />
              <div className="flex gap-3">
                <Skeleton className="h-12 w-36 rounded-2xl" />
                <Skeleton className="h-12 w-40 rounded-2xl" />
              </div>
            </div>
          </div>
        </div>
      </section>

      <PageBody wide>
        <div className="grid gap-9">
          {[0, 1, 2].map((row) => (
            <div key={row} className="grid gap-3">
              <div className="flex items-end justify-between">
                <div className="grid gap-1.5">
                  <Skeleton className="h-6 w-48" />
                  <Skeleton className="h-3.5 w-36" />
                </div>
                <Skeleton className="h-3.5 w-12" />
              </div>
              <div className="flex gap-4 overflow-hidden">
                {[0, 1, 2, 3, 4, 5].map((card) => (
                  <div key={card} className="grid w-[190px] shrink-0 content-start gap-2">
                    <Skeleton className="aspect-square w-full rounded-2xl" />
                    <Skeleton className="h-3.5 w-3/4" />
                    <Skeleton className="h-3 w-1/2" />
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </PageBody>
    </div>
  );
}
