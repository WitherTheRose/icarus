"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export default function UploadPage() {
  const supabase = createClient();
  const router = useRouter();

  const [userId, setUserId] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [copyrightNotice, setCopyrightNotice] = useState(
    "© All Rights Reserved",
  );
  const [licenseType, setLicenseType] = useState("Personal Use Only");
  const [isPublished, setIsPublished] = useState(true);
  const [previewFile, setPreviewFile] = useState<File | null>(null);
  const [previewThumb, setPreviewThumb] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    async function checkAuth() {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        router.push("/login");
        return;
      }

      setUserId(user.id);
    }

    checkAuth();
  }, [supabase, router]);

  useEffect(() => {
    if (!previewFile) {
      setPreviewThumb(null);
      return;
    }

    let cancelled = false;
    const img = new Image();
    const objectUrl = URL.createObjectURL(previewFile);

    img.onload = () => {
      if (cancelled) return;
      const maxW = 480;
      const scale = Math.min(1, maxW / img.width);
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      const ctx = canvas.getContext("2d");
      ctx?.drawImage(img, 0, 0, canvas.width, canvas.height);
      setPreviewThumb(canvas.toDataURL("image/jpeg", 0.7));
      URL.revokeObjectURL(objectUrl);
    };

    img.src = objectUrl;
    return () => {
      cancelled = true;
      URL.revokeObjectURL(objectUrl);
    };
  }, [previewFile]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!userId || !previewFile) {
      setMessage("Please select a watermarked preview image.");
      return;
    }

    setSubmitting(true);
    setMessage("");

    try {
      const timestamp = Date.now();
      const previewExt = previewFile.name.split(".").pop() || "png";
      const previewPath = `${userId}/${timestamp}-preview.${previewExt}`;

      // 1. Upload public low-res / watermarked preview image
      const { error: previewError } = await supabase.storage
        .from("previews")
        .upload(previewPath, previewFile);

      if (previewError) throw previewError;

      const {
        data: { publicUrl: previewUrl },
      } = supabase.storage.from("previews").getPublicUrl(previewPath);

      // 2. Insert artwork record into Postgres (full_res_url stays null for commissions)
      const { error: dbError } = await supabase.from("artworks").insert({
        artist_id: userId,
        title: title.trim(),
        description: description.trim() || null,
        preview_url: previewUrl,
        full_res_url: null,
        copyright_notice: copyrightNotice.trim() || "© All Rights Reserved",
        license_type: licenseType,
        is_published: isPublished,
      });

      if (dbError) throw dbError;

      setMessage("Artwork published!");
      setTitle("");
      setDescription("");
      setPreviewFile(null);
      setPreviewThumb(null);
    } catch (err: any) {
      setMessage(`Error: ${err.message || "Upload failed"}`);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="mx-auto max-w-xl px-6 py-16">
      <h1 className="text-2xl font-semibold">Publish Artwork</h1>
      <p className="mt-1 text-sm text-zinc-400">
        Upload a low-res, watermarked preview for the public feed. High-res
        originals are reserved for commission delivery.
      </p>

      <form onSubmit={handleSubmit} className="mt-8 space-y-5">
        <div>
          <label className="block text-sm font-medium">Title</label>
          <input
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Artwork title"
            className="mt-1 w-full rounded-md border border-zinc-700 bg-zinc-900 px-3 py-2 text-sm text-white"
          />
        </div>

        <div>
          <label className="block text-sm font-medium">Description</label>
          <textarea
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Medium, dimensions, or notes..."
            className="mt-1 w-full rounded-md border border-zinc-700 bg-zinc-900 px-3 py-2 text-sm text-white"
          />
        </div>

        <div>
          <label className="block text-sm font-medium">
            Low-Res Watermarked Preview (Required)
          </label>
          <input
            type="file"
            required
            accept="image/jpeg,image/png,image/webp"
            onChange={(e) => setPreviewFile(e.target.files?.[0] ?? null)}
            className="mt-1 block w-full text-sm text-zinc-300 file:mr-4 file:rounded-md file:border-0 file:bg-zinc-800 file:px-3 file:py-2 file:text-sm file:text-white"
          />

          {previewThumb && (
            <div className="mt-3 overflow-hidden rounded-md border border-zinc-700 bg-zinc-900 p-2">
              <img
                src={previewThumb}
                alt="Low-res preview"
                className="max-h-64 w-auto rounded object-contain"
              />
            </div>
          )}
        </div>

        <div>
          <label className="block text-sm font-medium">Copyright Notice</label>
          <input
            type="text"
            value={copyrightNotice}
            onChange={(e) => setCopyrightNotice(e.target.value)}
            className="mt-1 w-full rounded-md border border-zinc-700 bg-zinc-900 px-3 py-2 text-sm text-white"
          />
        </div>

        <div>
          <label className="block text-sm font-medium">License Type</label>
          <select
            value={licenseType}
            onChange={(e) => setLicenseType(e.target.value)}
            className="mt-1 w-full rounded-md border border-zinc-700 bg-zinc-900 px-3 py-2 text-sm text-white"
          >
            <option value="Personal Use Only">Personal Use Only</option>
            <option value="Commercial Use Allowed">
              Commercial Use Allowed
            </option>
            <option value="No AI Training">No AI Training</option>
            <option value="All Rights Reserved">All Rights Reserved</option>
          </select>
        </div>

        <label className="flex items-center gap-2 text-sm text-zinc-300">
          <input
            type="checkbox"
            checked={isPublished}
            onChange={(e) => setIsPublished(e.target.checked)}
            className="rounded border-zinc-700 bg-zinc-900"
          />
          Publish immediately to homepage feed
        </label>

        <button
          type="submit"
          disabled={submitting}
          className="rounded-md bg-white px-4 py-2 text-sm font-medium text-black disabled:opacity-50"
        >
          {submitting ? "Uploading..." : "Publish Artwork"}
        </button>

        {message && <p className="text-sm text-zinc-300">{message}</p>}
      </form>
    </main>
  );
}
