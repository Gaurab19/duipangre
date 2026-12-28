import Link from "next/link";
import { BIKES, MANUFACTURERS, getBike, getManufacturer, hasModel, toSummary } from "@/domain/catalog";
import { COMPONENTS } from "@/domain/components";
import { BikeCard } from "@/components/BikeCard";
import { BikeRow } from "@/components/BikeRow";
import { HeroSwitcher } from "@/components/HeroSwitcher";
import { Icon, type IconName } from "@/components/Icon";

const HERO = [
  ["ktm-1290-super-duke-r", "Super Duke R"],
  ["vespa-vxl-125", "Vespa"],
  ["open-cafe-racer", "Cafe racer"],
] as const;

const NEPAL_HIGHLIGHTS = [
  "bajaj-pulsar-ns200",
  "royal-enfield-classic-350",
  "hero-xpulse-200-4v",
  "yamaha-fzs-fi-v3",
  "honda-dio-125",
  "tvs-ntorq-125",
  "ktm-200-duke",
  "honda-shine-125",
] as const;

export default function Home() {
  const hero = HERO.map(([slug, label]) => {
    const bike = getBike(slug)!;
    return { bike, label, brand: getManufacturer(bike.brand)!.name };
  });
  const modelled = BIKES.filter(hasModel);
  const pending = BIKES.filter((b) => !hasModel(b));
  const featuredNepal = NEPAL_HIGHLIGHTS.map((slug) => getBike(slug)).filter((b): b is NonNullable<typeof b> => !!b && !hasModel(b));
  const nepalBrands = MANUFACTURERS.filter((m) => m.slug !== "open-models");

  return (
    <>
      <HeroSwitcher
        items={hero}
        stats={[
          [String(BIKES.length), "Bikes catalogued"],
          [String(nepalBrands.length), "Brands in Nepal"],
          [String(COMPONENTS.length), "Parts explained"],
          [String(modelled.length), "On a 3D stage"],
        ]}
      />

      {/* Interactive 3D bikes */}
      <section className="container-x pt-24">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div>
            <p className="eyebrow">3D Studio</p>
            <h2 className="display mt-2 text-4xl sm:text-5xl">Pull a bike apart in 3D.</h2>
          </div>
          <p className="max-w-sm text-sm leading-relaxed text-muted">
            {modelled.length} detailed 3D models on the stage — orbit, explode, x-ray and click any part.
          </p>
        </div>

        <div className="mt-10 grid gap-5 md:grid-cols-2">
          {modelled.map((b, i) => <BikeCard key={b.slug} bike={b} large={i < 2} priority={i === 0} />)}
        </div>

        {pending.length > 0 && (
          <div className="mt-20">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="eyebrow">Nepal lineup</p>
                <h3 className="display mt-2 text-3xl sm:text-4xl">Accurate to Nepal showrooms.</h3>
                <p className="mt-2 max-w-xl text-sm text-muted">
                  {pending.length} Nepal-market motorcycles and scooters with distributor-aligned specs, cooling-filtered parts, symptoms and AI support while their 3D meshes are pending.
                </p>
              </div>
              <Link href="/explore" className="btn shrink-0">
                Browse all {BIKES.length} bikes <Icon name="arrowRight" size={15} />
              </Link>
            </div>

            <div className="scroll-thin mt-6 flex gap-1.5 overflow-x-auto pb-1">
              {nepalBrands.map((m) => (
                <Link key={m.slug} href={`/brands/${m.slug}`} className="chip shrink-0">
                  <span className="h-1.5 w-1.5 rounded-full" style={{ background: m.accent }} />
                  {m.name}
                </Link>
              ))}
            </div>

            <div className="mt-4 divide-y divide-ink/[0.06] overflow-hidden rounded-[22px] border border-line bg-surface-2">
              {featuredNepal.map((b) => <BikeRow key={b.slug} bike={toSummary(b)} active={false} />)}
            </div>
          </div>
        )}
      </section>

      {/* How it works */}
      <section className="container-x pt-28">
        <h2 className="display max-w-3xl text-4xl sm:text-5xl">From “what is that noise?” to knowing what to ask.</h2>
        <div className="mt-14 grid gap-12 md:grid-cols-3">
          <Step n="01" title="Pick your bike" text="Open a 3D bike in the studio, or browse your exact Nepal-market model for its specs, parts and common faults." />
          <Step n="02" title="Touch every part" text="Click a part to see what it does, how it fails and what Nepali mechanics call it. Explode or x-ray the 3D bikes to look inside." />
          <Step n="03" title="Get help" text="Pick a symptom, ask the AI, log your services in NPR, then find a workshop near you on the map." />
        </div>
      </section>

      {/* Tools */}
      <section className="container-x grid gap-4 pb-8 pt-28 md:grid-cols-3">
        <Tool icon="spark" title="AI mechanic" text="Ask like you'd ask a mechanic friend. It flags safety-critical issues and links answers to parts in 3D." href="/assistant" cta="Ask a question" />
        <Tool icon="pin" title="Workshops nearby" text="Motorcycle workshops around you or any Nepali city. Location is optional and never stored." href="/workshops" cta="Find workshops" />
        <Tool icon="wrench" title="Service diary" text="Track services, parts and costs in NPR. Reminders use your manual's intervals, not our guesses." href="/garage" cta="Open my garage" />
      </section>
    </>
  );
}

function Step({ n, title, text }: { n: string; title: string; text: string }) {
  return (
    <div className="border-t border-ink/15 pt-6">
      <p className="font-mono text-sm text-accent">{n}</p>
      <h3 className="mt-6 text-2xl font-semibold tracking-tight">{title}</h3>
      <p className="mt-3 leading-relaxed text-muted">{text}</p>
    </div>
  );
}

function Tool({ icon, title, text, href, cta }: { icon: IconName; title: string; text: string; href: string; cta: string }) {
  return (
    <Link href={href} className="group card relative flex flex-col overflow-hidden p-7 transition hover:border-ink/20 hover:shadow-lift">
      <span className="grid h-11 w-11 place-items-center rounded-full bg-ink text-white"><Icon name={icon} size={20} /></span>
      <h3 className="mt-8 text-xl font-semibold tracking-tight">{title}</h3>
      <p className="mt-2 flex-1 text-sm leading-relaxed text-muted">{text}</p>
      <p className="mt-6 inline-flex items-center gap-1.5 text-sm font-medium text-ink">{cta} <Icon name="arrowRight" size={15} className="transition group-hover:translate-x-1" /></p>
    </Link>
  );
}
