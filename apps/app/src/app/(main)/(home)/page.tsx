import { PageBody } from "@bandcoin/ui/patterns/page-header";

import { Hero } from "~/features/home/hero";
import { HomeView } from "~/features/home/home-view";
import { cachedHome } from "~/server/home";

/**
 * Home. Its data is the same for everyone and comes from a short shared cache (`cachedHome`), and
 * `loading.tsx` beside it is prefetched, so clicking Home from another page shows the skeleton at
 * once instead of waiting on the server.
 */
export default async function HomePage() {
  const home = await cachedHome();
  return (
    <>
      <Hero items={home.hero} />
      <PageBody wide>
        <HomeView home={home} />
      </PageBody>
    </>
  );
}
