import Link from "next/link";
import { Logo } from "./Logo";

export function SiteFooter() {
  return (
    <footer className="mt-24 border-t border-line">
      <div className="container-x grid gap-10 py-12 md:grid-cols-[1.4fr_1fr_1fr_1fr]">
        <div className="space-y-3">
          <Logo />
          <p className="max-w-sm text-sm text-muted">Know your ride. Understand every part. A prototype built in Nepal for riders who want to understand their motorcycle or scooter.</p>
        </div>
        <FooterCol title="Explore" links={[["/explore", "All bikes"], ["/parts", "Parts guide"], ["/assistant", "AI assistant"]]} />
        <FooterCol title="Ride" links={[["/workshops", "Find a workshop"], ["/garage", "My garage"]]} />
        <FooterCol title="Project" links={[["/about", "About & roadmap"], ["/api/v1/vehicles", "API (v1)"]]} />
      </div>
      <div className="container-x border-t border-line py-6 text-xs leading-relaxed text-faint">
        Prototype. 3D models are third-party models, not manufacturer CAD. Specifications are unverified headline figures — always use your
        owner&apos;s manual for service work. Brand and model names belong to their owners and are used only to identify vehicles; pangre is not
        affiliated with any manufacturer. Map data © OpenStreetMap contributors.
      </div>
    </footer>
  );
}

function FooterCol({ title, links }: { title: string; links: [string, string][] }) {
  return (
    <div>
      <p className="mb-3 text-xs font-semibold uppercase tracking-widest text-faint">{title}</p>
      <ul className="space-y-2 text-sm">
        {links.map(([href, label]) => (
          <li key={href}><Link className="text-muted hover:text-ink" href={href}>{label}</Link></li>
        ))}
      </ul>
    </div>
  );
}
