"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Logo } from "./Logo";

const NAV = [
  { href: "/explore", label: "Explore" },
  { href: "/parts", label: "Parts guide" },
  { href: "/assistant", label: "AI Assistant" },
  { href: "/workshops", label: "Workshops" },
  { href: "/garage", label: "My Garage" },
];

export function SiteHeader() {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const active = (href: string) => path === href || path.startsWith(href + "/") || (href === "/explore" && (path.startsWith("/bikes") || path.startsWith("/brands")));
  return (
    <header className="sticky top-0 z-40 border-b border-ink/[0.06] bg-bg/70 backdrop-blur-2xl backdrop-saturate-150">
      <div className="mx-auto flex h-16 w-full max-w-[1400px] items-center justify-between gap-4 px-5 sm:px-10">
        <Link href="/" className="flex items-center gap-2.5" onClick={() => setOpen(false)}>
          <Logo />
        </Link>
        <nav className="hidden items-center gap-1 md:flex" aria-label="Main">
          {NAV.map((n) => (
            <Link
              key={n.href}
              href={n.href}
              className={`relative px-3.5 py-2 text-sm transition ${active(n.href) ? "text-ink" : "text-muted hover:text-ink"}`}
            >
              {n.label}
              {active(n.href) && <span className="absolute inset-x-3.5 -bottom-[17px] h-px bg-ink" />}
            </Link>
          ))}
        </nav>
        <div className="flex items-center gap-2">
          <Link href="/explore" className="btn btn-light btn-sm hidden sm:inline-flex">Find my bike</Link>
          <button className="btn btn-icon md:hidden" aria-label="Menu" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d={open ? "M6 6l12 12M18 6L6 18" : "M4 7h16M4 12h16M4 17h16"} /></svg>
          </button>
        </div>
      </div>
      {open && (
        <nav className="border-t border-line bg-bg md:hidden" aria-label="Mobile">
          {NAV.map((n) => (
            <Link key={n.href} href={n.href} onClick={() => setOpen(false)} className={`block px-6 py-3 text-sm ${active(n.href) ? "text-accent" : "text-ink"}`}>
              {n.label}
            </Link>
          ))}
        </nav>
      )}
    </header>
  );
}
