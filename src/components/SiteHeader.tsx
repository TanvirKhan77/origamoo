"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, X } from "lucide-react";
import { useState } from "react";

const navItems = [
  { label: "Studio", href: "/studio" },
  { label: "Learn", href: "/learn" },
  { label: "Gallery", href: "/#gallery" },
  { label: "Philosophy", href: "/#philosophy" },
];

export function SiteHeader({ studio = false }: { studio?: boolean }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  return (
    <header className={`site-header ${studio ? "site-header--studio" : ""}`}>
      <div className="header-inner">
        <Link className="brand" href="/" aria-label="Origamoo home">
          <span className="brand-mark" aria-hidden="true">
            <i />
          </span>
          <span>Origamoo</span>
        </Link>

        <nav className={`main-nav ${open ? "main-nav--open" : ""}`} aria-label="Main navigation">
          {navItems.map((item) => {
            const active = item.href.startsWith("/#")
              ? false
              : pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                className={active ? "is-active" : ""}
                href={item.href}
                onClick={() => setOpen(false)}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="header-actions">
          {!studio && (
            <Link className="header-cta" href="/studio">
              Start folding
            </Link>
          )}
          <button
            className="menu-button"
            type="button"
            aria-label={open ? "Close navigation" : "Open navigation"}
            aria-expanded={open}
            onClick={() => setOpen((value) => !value)}
          >
            {open ? <X size={21} /> : <Menu size={21} />}
          </button>
        </div>
      </div>
    </header>
  );
}
