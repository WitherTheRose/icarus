"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";

export function HeaderAuth() {
  const [email, setEmail] = useState<string | null>(null);

  useEffect(() => {
    const supabase = createClient();
    supabase.auth.getUser().then(({ data }) => {
      setEmail(data.user?.email ?? null);
    });
  }, []);

  if (email) {
    return (
      <div className="flex items-center gap-4 text-sm">
        <Link href="/upload" className="text-zinc-300 hover:text-white">
          Upload
        </Link>
        <Link href="/profile" className="text-zinc-300 hover:text-white">
          Profile
        </Link>
        <span className="text-zinc-400">{email}</span>
      </div>
    );
  }

  return (
    <Link
      href="/login"
      className="rounded-lg bg-white px-4 py-2 font-medium text-zinc-950 hover:bg-zinc-200"
    >
      Sign In
    </Link>
  );
}
