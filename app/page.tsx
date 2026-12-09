import Image from "next/image";

type PriceRow = {
  name: string;
  price: string;
  note?: string;
};

const priceList: PriceRow[] = [
  { name: "Hour Pass", price: "HKD 39" },
  { name: "Day Pass", price: "HKD 98" },
  {
    name: "Hot Desk · 3 days/week",
    price: "HKD 988/mo",
    note: "* Monday to Friday only",
  },
  {
    name: "Hot Desk · 5 days/week",
    price: "HKD 1588/mo",
    note: "* Monday to Friday only",
  },
];

export default function Home() {
  return (
    <main className="min-h-screen bg-[#f3f2f0] px-5 py-14 text-neutral-900 sm:px-8 sm:py-20">
      <div className="mx-auto w-full max-w-xl">
        <header className="text-center">
          <h1>
            <Image
              src="/logo.svg"
              alt="HUBS"
              width={257}
              height={105}
              preload
              className="mx-auto h-auto w-64 sm:w-[22rem]"
            />
          </h1>
          <p className="mt-3 text-base tracking-wide text-neutral-800 sm:mt-2 sm:text-lg">
            Hybrid Units for Business &amp; Study
          </p>
        </header>

        <dl className="mt-16 sm:mt-20">
          {priceList.map((row) => (
            <div
              key={row.name}
              className="border-t border-neutral-800 pt-3.5 pb-11 sm:pt-4 sm:pb-14"
            >
              <div className="flex items-baseline justify-between gap-4">
                <dt className="text-[15px] leading-snug sm:text-base">
                  {row.name}
                </dt>
                <dd className="shrink-0 text-[15px] leading-snug sm:text-base">
                  {row.price}
                </dd>
              </div>
              {row.note ? (
                <p className="mt-1 text-xs leading-relaxed text-neutral-800 sm:text-[13px]">
                  {row.note}
                </p>
              ) : null}
            </div>
          ))}
        </dl>
      </div>
    </main>
  );
}
