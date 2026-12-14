import Image from "next/image";
import Pricing from "@/models/pricing";
import { DEFAULT_PRICING_RULES, type PricingRules } from "@/types/pricing";
import { formatHkdPublic } from "@/utils/money";

export const dynamic = "force-dynamic";

type PriceRow = {
  name: string;
  price: string;
  note?: string;
};

async function readPricing(): Promise<PricingRules> {
  try {
    return await Pricing.getCurrent();
  } catch (error) {
    console.error(error);
    return DEFAULT_PRICING_RULES;
  }
}

export default async function Home() {
  const pricing = await readPricing();
  const priceList: PriceRow[] = [
    { name: "Hour Pass", price: `HKD ${formatHkdPublic(pricing.hourPassPriceCents)}` },
    { name: "Day Pass", price: `HKD ${formatHkdPublic(pricing.dayPassPriceCents)}` },
    {
      name: "Hot Desk · 3 days/week",
      price: `HKD ${formatHkdPublic(pricing.hotDesk3PriceCents)}/mo`,
      note: "* Monday to Friday only",
    },
    {
      name: "Hot Desk · 5 days/week",
      price: `HKD ${formatHkdPublic(pricing.hotDesk5PriceCents)}/mo`,
      note: "* Monday to Friday only",
    },
  ];
  return (
    <main className="relative flex min-h-screen flex-col overflow-x-hidden bg-[radial-gradient(circle_at_top,_#f5efe3_0%,_#efe6d6_42%,_#e8dcc8_100%)] text-stone-900">
      <div className="pointer-events-none absolute -left-24 top-16 h-64 w-64 rounded-full bg-amber-200/40 blur-3xl" />
      <div className="pointer-events-none absolute -right-20 bottom-16 h-72 w-72 rounded-full bg-orange-300/30 blur-3xl" />

      <div className="flex flex-1 items-center justify-center px-4 py-16 sm:px-6 sm:py-20">
        <section className="relative w-full max-w-xl rounded-3xl border border-white/60 bg-white/70 px-5 py-12 text-center shadow-[0_20px_60px_rgba(120,84,28,0.18)] backdrop-blur-sm sm:px-12 sm:py-14">
          <h1>
            <Image
              src="/logo.svg"
              alt="Co-working space logo"
              width={220}
              height={80}
              className="mx-auto h-auto w-48 sm:w-56"
              priority
            />
          </h1>
          <p className="mt-4 text-sm tracking-wide text-stone-700 sm:text-base">
            Hybrid Units for Business &amp; Study
          </p>

          <dl className="mt-8 text-left sm:mt-10">
            {priceList.map((row) => (
              <div
                key={row.name}
                className="border-t border-stone-400/80 pt-3 pb-4 sm:pt-3.5 sm:pb-5"
              >
                <div className="flex items-baseline justify-between gap-3">
                  <dt className="text-sm leading-snug text-stone-800 sm:text-base">
                    {row.name}
                  </dt>
                  <dd className="shrink-0 text-sm leading-snug text-stone-800 sm:text-base">
                    {row.price}
                  </dd>
                </div>
                {row.note ? (
                  <p className="mt-1 text-xs leading-relaxed text-stone-500">
                    {row.note}
                  </p>
                ) : null}
              </div>
            ))}
          </dl>
        </section>
      </div>
    </main>
  );
}
