import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { BACKEND_URL, getTokenFromCookie } from "@/lib/backend";

async function DocumentBody({ params }: { params: Promise<{ id: string }> }) {
    const { id } = await params;
    const token = await getTokenFromCookie();

    const res = await fetch(`${BACKEND_URL}/api/documents/${encodeURIComponent(id)}`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        cache: "no-store",
    });

    if (!res.ok) {
        notFound();
    }

    const { document, chunks } = await res.json();

    return (
        <>
            <div className="rounded-xl bg-slate-900 border border-slate-800 p-5">
                <h1 className="text-xl font-bold">{document.filename}</h1>
                <p className="text-xs text-slate-400 mt-1">
                    {document.file_type} · {document.total_pages} page(s) · {chunks.length} chunk(s)
                </p>
            </div>

            <div className="space-y-3">
                {chunks.map((c: { id: string; content: string; page_number: number }, idx: number) => (
                    <div key={c.id} className="rounded-xl bg-slate-900 border border-slate-800 p-4">
                        <div className="text-xs font-semibold text-emerald-400 mb-2">
                            Chunk #{idx + 1} · Page {c.page_number}
                        </div>
                        <p className="text-sm text-slate-200 whitespace-pre-wrap">{c.content}</p>
                    </div>
                ))}
            </div>
        </>
    );
}

export default function DocumentDetailPage({
    params,
}: {
    params: Promise<{ id: string }>;
}) {
    return (
        <div className="min-h-screen bg-slate-950 text-slate-100 p-6">
            <div className="max-w-4xl mx-auto space-y-5">
                <Link
                    href="/admin"
                    className="inline-flex items-center gap-1.5 text-sm text-emerald-400 hover:underline"
                >
                    <ArrowLeft className="w-4 h-4" /> Back to Admin
                </Link>

                <Suspense
                    fallback={
                        <div className="rounded-xl bg-slate-900 border border-slate-800 p-5 text-sm text-slate-400">
                            Loading document chunks...
                        </div>
                    }
                >
                    <DocumentBody params={params} />
                </Suspense>
            </div>
        </div>
    );
}