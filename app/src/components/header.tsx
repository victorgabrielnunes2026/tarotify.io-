"use client";
import Link from "next/link";
import { useState } from "react";
import { usePathname } from "next/navigation";
import { Menu, X, Moon, UserRound } from "lucide-react";

import { Button } from "./ui/button";
export function Logo() {
  return (
    <Link className="logo" href="/" aria-label="Tarotify — início">
      <span className="logo-mark">
        <Moon size={26} strokeWidth={1} />
        <i>✦</i>
      </span>
      <span>
        TAROTIFY<small>A SABEDORIA DOS ARCANOS</small>
      </span>
    </Link>
  );
}
export function Header() {
  const [open, setOpen] = useState(false);
  const path = usePathname();
  const links = [
    { label: "Início", href: "/" },
    { label: "Consultas", href: "/consultas" },
    { label: "Como funciona", href: "/#como-funciona" },
    { label: "Sobre", href: "/sobre" },
    { label: "Contato", href: "/contato" },
  ];
  return (
    <header className="site-header">
      <div className="container header-inner">
        <Logo />
        <nav className="desktop-nav" aria-label="Navegação principal">
          {links.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              aria-current={path === l.href ? "page" : undefined}
            >
              {l.label}
            </Link>
          ))}
        </nav>
        <Button asChild variant="outline" size="sm" className="header-cta">
          <Link href="/conta">
            <UserRound size={15} /> Minha conta
          </Link>
        </Button>
        <button
          className="menu-toggle"
          aria-label={open ? "Fechar menu" : "Abrir menu"}
          aria-expanded={open}
          aria-controls="mobile-menu"
          onClick={() => setOpen(!open)}
        >
          {open ? <X /> : <Menu />}
        </button>
      </div>
      {open && (
        <nav
          id="mobile-menu"
          className="mobile-nav"
          aria-label="Navegação mobile"
        >
          {links.map((l) => (
            <Link key={l.href} href={l.href} onClick={() => setOpen(false)}>
              {l.label}
            </Link>
          ))}
          <Link
            href="/conta"

            rel="noopener noreferrer"
            onClick={() => setOpen(false)}
          >
            Minha conta
          </Link>
        </nav>
      )}
    </header>
  );
}
