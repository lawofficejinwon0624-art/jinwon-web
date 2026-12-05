"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { PhoneIcon } from "@/components/ContactIcons";
import { navLinks, site } from "@/data/site";

export default function Header() {
  const pathname = usePathname();
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);

  return (
    <>
      <header
        className={`fixed inset-x-0 top-0 z-50 transition-[background-color,border-color,backdrop-filter] duration-500 ${
          scrolled || open
            ? "bg-canvas/90 backdrop-blur-md border-b border-hairline"
            : "bg-transparent border-b border-transparent"
        }`}
      >
        <div className="mx-auto flex h-16 max-w-[1200px] items-center justify-between px-5 md:h-[72px] md:px-8">
          <Link href="/" aria-label="법률사무소 진원 홈" className="group flex items-center gap-2 sm:gap-3">
            <Image
              src="/images/logo-emblem.webp"
              alt="법률사무소 진원 로고"
              width={36}
              height={36}
              priority
              className="h-7 w-7 shrink-0 object-contain sm:h-8 sm:w-8 md:h-9 md:w-9"
            />
            <span className="flex items-baseline gap-2.5">
              <span className="serif-accent whitespace-nowrap text-[17px] leading-none tracking-[-0.01em] sm:text-[19px] md:text-[21px]">
                법률사무소 진원
              </span>
              <span className="hidden font-mono text-[10px] tracking-[0.2em] text-mute sm:inline">
                JINWON LAW FIRM
              </span>
            </span>
          </Link>

          <nav aria-label="주 메뉴" className="hidden items-center xl:flex">
            {navLinks.map((l) => {
              const active =
                l.href === "/" ? pathname === "/" : pathname.startsWith(l.href);
              return (
                <Link
                  key={l.href}
                  href={l.href}
                  aria-current={active ? "page" : undefined}
                  className={`rounded-sm px-2.5 py-2.5 text-[14px] font-medium transition-colors duration-200 ${
                    active ? "text-ink" : "text-body hover:text-ink"
                  }`}
                >
                  {l.label}
                </Link>
              );
            })}
            <Link
              href="/consult"
              className="ml-3 rounded-sm bg-ink px-4 py-2 text-[14px] font-medium text-on-primary transition-opacity duration-200 hover:opacity-85"
            >
              빠른 상담신청
            </Link>
          </nav>

          <div className="flex items-center gap-2 xl:hidden">
            <a
              href={`tel:${site.phone}`}
              data-phone-position="mobile-header"
              aria-label={`24시간 전화상담 ${site.phone}`}
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-sm bg-contact-ivory font-mono text-[13px] font-medium text-on-primary sm:h-auto sm:w-auto sm:px-3.5 sm:py-2"
            >
              <PhoneIcon className="h-[18px] w-[18px] sm:hidden" />
              <span className="hidden sm:inline">{site.phone}</span>
            </a>
            <button
              aria-label={open ? "메뉴 닫기" : "메뉴 열기"}
              aria-expanded={open}
              onClick={() => setOpen((v) => !v)}
              className="flex h-11 w-11 flex-col items-center justify-center gap-[5px]"
            >
              <span
                className={`block h-px w-5 bg-ink transition-transform duration-300 ${
                  open ? "translate-y-[3px] rotate-45" : ""
                }`}
              />
              <span
                className={`block h-px w-5 bg-ink transition-transform duration-300 ${
                  open ? "-translate-y-[3px] -rotate-45" : ""
                }`}
              />
            </button>
          </div>
        </div>
      </header>

      {/* 모바일 전체화면 메뉴 */}
      <div
        aria-hidden={!open}
        inert={!open}
        className={`fixed inset-0 z-[45] bg-canvas transition-opacity duration-400 xl:hidden ${
          open ? "opacity-100" : "pointer-events-none opacity-0"
        }`}
      >
        <nav aria-label="모바일 메뉴" className="flex h-full flex-col overflow-y-auto px-8 pb-10 pt-24">
          {[...navLinks, { href: "/consult", label: "빠른 상담신청" }].map(
            (l, i) => (
              <Link
                key={l.href}
                href={l.href}
                onClick={() => setOpen(false)}
                className={`hairline-b flex shrink-0 items-center justify-between py-3.5 transition-[opacity,transform] duration-500 ${
                  open ? "translate-y-0 opacity-100" : "translate-y-4 opacity-0"
                }`}
                style={{ transitionDelay: open ? `${80 + i * 60}ms` : "0ms" }}
              >
                <span className="display text-[24px]">{l.label}</span>
                <span className="font-mono text-[11px] text-mute">
                  0{i + 1}
                </span>
              </Link>
            ),
          )}
          <div
            className={`mt-10 transition-opacity duration-500 ${open ? "opacity-100" : "opacity-0"}`}
            style={{ transitionDelay: open ? "480ms" : "0ms" }}
          >
            <p className="eyebrow mb-2">24시간 상담</p>
            <a href={`tel:${site.phone}`} data-phone-position="navigation-menu" className="font-mono text-[32px] text-ink">
              {site.phone}
            </a>
          </div>
        </nav>
      </div>
    </>
  );
}
