import { Suspense } from "react";
import { connection } from "next/server";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { HeaderAuth } from "@/components/HeaderAuth";

async function ArtworkFeed() {
  await connection();
  const supabase = await createClient();
  const { data: artworks, error: artworksError } = await supabase
    .from("artworks")
    .select("id, title, preview_url, copyright_notice, license_type")
    .eq("is_published", true)
    .order("created_at", { ascending: false })
    .limit(6);

  if (artworksError) {
    return (
      <p className="mt-3 text-sm text-amber-300">
        Supabase error: <code>{artworksError.message}</code>
        Database tables aren&apos;t live yet—run{" "}
        <code>supabase/schema.sql</code> in the Supabase SQL Editor to load
        artworks.
      </p>
    );
  }

  if (!artworks || artworks.length === 0) {
    return (
      <p className="mt-3 text-sm text-zinc-400">
        No published artworks yet. Once you run the SQL schema, your portfolio
        feed will appear here.
      </p>
    );
  }

  return (
    <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {artworks.map((art) => (
        <article
          key={art.id}
          className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-4"
        >
          <img
            src={art.preview_url}
            alt={art.title}
            className="h-44 w-full rounded-lg object-cover bg-zinc-950"
          />
          <h3 className="mt-3 font-medium">{art.title}</h3>
          <p className="mt-1 text-xs text-zinc-400">
            {art.license_type} · {art.copyright_notice}
          </p>
        </article>
      ))}
    </div>
  );
}

export default function HomePage() {
  return (
    <main className="min-h-screen bg-zinc-950 text-zinc-100">
      <header className="mx-auto flex max-w-5xl items-center justify-between px-6 py-6">
        <div className="flex items-center gap-3">
          <span className="text-lg font-bold tracking-tight">ICARUS</span>
          <span className="rounded-full border border-zinc-800 px-2.5 py-0.5 text-xs text-zinc-400">
            AGPLv3 · Ad-Free
          </span>
        </div>

        <nav className="flex items-center gap-4 text-sm">
          <HeaderAuth />
        </nav>
      </header>

      <section className="mx-auto max-w-5xl px-6 py-16">
        <h1 className="max-w-2xl text-4xl font-bold tracking-tight sm:text-5xl">
          An open-source commission marketplace with zero platform cuts.
        </h1>
        <p className="mt-4 max-w-xl text-zinc-400">
          Protect artist copyright, keep previews separate from full-res files,
          and coordinate direct payments without ads or middlemen.
        </p>

        <div className="mt-8 flex flex-wrap gap-3">
          <Link
            href="/login"
            className="rounded-lg bg-white px-5 py-2.5 text-sm font-semibold text-zinc-950 hover:bg-zinc-200"
          >
            Get Started
          </Link>
          <a
            href="https://github.com/WitherTheRose/icarus"
            target="_blank"
            rel="noreferrer"
            className="rounded-lg border border-zinc-800 px-5 py-2.5 text-sm font-medium text-zinc-200 hover:bg-zinc-900"
          >
            View Source
          </a>
        </div>
      </section>

      <section className="mx-auto max-w-5xl px-6 pb-20">
        <h2 className="text-lg font-semibold">Published Artworks</h2>
        <Suspense
          fallback={
            <p className="mt-3 text-sm text-zinc-400">Loading artworks...</p>
          }
        >
          <ArtworkFeed />
        </Suspense>
      </section>
    </main>
  );
}
