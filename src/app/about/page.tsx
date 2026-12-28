import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "About" };

const ROADMAP: [string, string, boolean][] = [
  ["Prototype", "Catalogue, 3D explorer, parts guide, AI assistant, OSM workshop finder, local garage diary.", true],
  ["0 · Architecture", "Domain model, database schema (PostgreSQL + PostGIS + pgvector), API contracts, asset pipeline.", false],
  ["1 · Data foundation", "Verified specs with sources, manufacturer and model admin, versioned component data.", false],
  ["2 · Real 3D assets", "Licensed or commissioned GLB models in Blender with named meshes mapped to components.", false],
  ["3 · Parts catalogue", "Genuine part listings with verified OEM numbers and compatibility, only from trustworthy sources.", false],
  ["4 · Workshops", "Workshop profiles, brands serviced, verified reviews, geospatial search.", false],
  ["5 · Accounts & garage sync", "Sign-in, garage synced across devices, service history export.", false],
  ["6 · AI grounding", "Retrieval over verified manuals and data with citations; evaluation set for answer quality.", false],
  ["7 · Nepali language", "Full नेपाली UI and AI answers.", false],
  ["8 · Community", "Mechanic contributions, moderated corrections.", false],
  ["9 · Launch", "Performance, accessibility, observability, security review.", false],
];

export default function AboutPage() {
  return (
    <div className="container-x max-w-3xl py-12">
      <p className="eyebrow">About</p>
      <h1 className="display mt-4 text-5xl sm:text-6xl">Know your <span className="text-accent">दुईपाङ्ग्रे</span></h1>
      <p className="mt-4 text-lg text-muted">
        pangre (“two-wheeler” in Nepali) is for riders who don&apos;t speak mechanic. When someone at the workshop says your <em>chain set gayo</em> or your <em>shocker leak cha</em>, you should be able to find that part on your own bike, see what it does and know what to ask.
      </p>

      <h2 className="mt-12 text-xl font-semibold">What&apos;s real and what isn&apos;t (yet)</h2>
      <ul className="mt-4 space-y-3 text-muted">
        <li><strong className="text-ink">3D models are detailed, not exact.</strong> Each bike is a third-party 3D model. Part regions are assigned by pangre and may be approximate, and the models are not manufacturer CAD.</li>
        <li><strong className="text-ink">Specs are unverified.</strong> They are approximate public figures, marked “Unverified”. Always check your owner&apos;s manual.</li>
        <li><strong className="text-ink">No invented part numbers or prices.</strong> The parts guide explains what each part does. It doesn&apos;t sell anything yet.</li>
        <li><strong className="text-ink">Workshops come from OpenStreetMap.</strong> They are not ratings or endorsements. Your location is optional and never stored.</li>
        <li><strong className="text-ink">The AI can be wrong.</strong> It answers from pangre&apos;s own knowledge base, flags anything safety-critical and tells you when a mechanic should look. If the AI isn&apos;t configured, a simpler offline matcher answers instead.</li>
        <li><strong className="text-ink">Third-party models.</strong> The KTM Duke STL and Vespa OBJ from the first prototype are kept for private demos only. Their licence is unknown, so they are flagged in the explorer and must not ship publicly.</li>
      </ul>

      <h2 className="mt-12 text-xl font-semibold">Roadmap</h2>
      <ol className="mt-4 space-y-2">
        {ROADMAP.map(([name, text, done]) => (
          <li key={name} className="card flex gap-4 p-4">
            <span className={`mt-1 h-2.5 w-2.5 shrink-0 rounded-full ${done ? "bg-accent" : "bg-line"}`} />
            <div><p className="font-medium">{name}{done && <span className="badge ml-2 text-accent">here now</span>}</p><p className="text-sm text-muted">{text}</p></div>
          </li>
        ))}
      </ol>

      <div className="mt-12 flex flex-wrap gap-3">
        <Link href="/explore" className="btn btn-primary">Explore bikes</Link>
        <Link href="/assistant" className="btn">Ask the assistant</Link>
      </div>
    </div>
  );
}
