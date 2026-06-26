import Image from "next/image";

export default function Home() {
  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[radial-gradient(circle_at_top,_#f5efe3_0%,_#efe6d6_42%,_#e8dcc8_100%)] px-6 py-20 text-stone-900">
      <div className="pointer-events-none absolute -left-24 top-16 h-64 w-64 rounded-full bg-amber-200/40 blur-3xl" />
      <div className="pointer-events-none absolute -right-20 bottom-16 h-72 w-72 rounded-full bg-orange-300/30 blur-3xl" />

      <section className="relative w-full max-w-xl rounded-3xl border border-white/60 bg-white/70 px-8 py-12 text-center shadow-[0_20px_60px_rgba(120,84,28,0.18)] backdrop-blur-sm sm:px-12 sm:py-14">
        <p className="mb-6 text-xs font-semibold uppercase tracking-[0.26em] text-stone-600">
          Coming Soon
        </p>
        <Image
          src="/logo.svg"
          alt="Co-working space logo"
          width={220}
          height={80}
          className="mx-auto h-auto w-48 sm:w-56"
          priority
        />
        <p className="mt-4 text-sm tracking-wide text-stone-700 sm:text-base">
          Hybrid Units for Business &amp; Study
        </p>
      </section>
    </main>
  );
}
