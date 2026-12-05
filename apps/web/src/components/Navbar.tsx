"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { ArrowUpRight } from "lucide-react";

export function Navbar() {
  const pathname = usePathname();
  const [storage, setStorage] = useState<"upstash-redis" | "memory-fallback">(
    "memory-fallback"
  );

  useEffect(() => {
    const apiBase =
      typeof window !== "undefined" && window.location.port === "3000"
        ? "http://localhost:4000"
        : "";

    fetch(`${apiBase}/health`)
      .then((res) => res.json())
      .then((data) => {
        if (data?.storage) setStorage(data.storage);
      })
      .catch(() => {
        // Offline static preview fallback
      });
  }, []);

  return (
    <header className="sticky top-0 z-40 border-b border-white/10 bg-black/92 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
        {/* Saffron-inspired crisp monogram + Apple/Uber clean wordmark */}
        <Link href="/" className="group flex items-center gap-3">
          <div className="flex h-8 w-8 items-center justify-center rounded-md bg-[#00223E] border border-[#2B85C9]/60 font-display text-sm font-extrabold text-white transition-transform group-hover:scale-105">
            V
          </div>
          <div className="flex items-center gap-2.5">
            <span className="font-display text-lg font-bold tracking-tight text-white">
              Vouch
            </span>
            <span className="hidden rounded border border-white/15 bg-white/[0.04] px-1.5 py-0.5 font-mono-tabular text-[10px] font-semibold uppercase tracking-wider text-zinc-400 sm:inline-block">
              REV 1.0
            </span>
          </div>
        </Link>

        {/* Clean center links */}
        <nav className="flex items-center gap-6 text-xs font-medium">
          <Link
            href="/"
            className={`transition-colors ${
              pathname === "/"
                ? "font-semibold text-white"
                : "text-zinc-400 hover:text-white"
            }`}
          >
            Platform
          </Link>
          <a
            href="/#execution"
            className="text-zinc-400 transition-colors hover:text-white"
          >
            How it works
          </a>
          <a
            href="/#invariants"
            className="text-zinc-400 transition-colors hover:text-white"
          >
            Trust &amp; control
          </a>
          <Link
            href="/control-room"
            className={`transition-colors ${
              pathname === "/control-room"
                ? "font-semibold text-[#499CD1]"
                : "text-zinc-400 hover:text-white"
            }`}
          >
            Control Deck
          </Link>
        </nav>

        {/* Right storage status badge + crisp white Apple/Uber CTA */}
        <div className="flex items-center gap-3">
          <div className="hidden items-center gap-2 rounded-md border border-white/15 bg-[#121214] px-2.5 py-1.5 font-mono-tabular text-[10px] font-semibold uppercase tracking-wider text-zinc-300 md:flex">
            <span
              className={`h-2 w-2 rounded-full ${
                storage === "upstash-redis" ? "bg-[#2B85C9]" : "bg-[#499CD1]"
              }`}
            />
            {storage === "upstash-redis" ? "UPSTASH LUA" : "LOCAL LUA"}
          </div>

          <Link
            href="/control-room"
            className="tactile-press inline-flex items-center gap-1.5 rounded-md bg-white px-3.5 py-2 text-xs font-semibold text-zinc-950 hover:bg-zinc-100"
          >
            Open Vouch
            <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>
    </header>
  );
}