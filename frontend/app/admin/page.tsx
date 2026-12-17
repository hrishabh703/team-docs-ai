"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ExternalLink, FileText, Trash2, Upload } from "lucide-react";

interface DocItem {
    id: number;
    filename: string;
    file_type: string;
    total_pages: number;
    chunk_count: number;
    uploaded_at: string;
}

interface RecentQuestion {
    id: number;
    user_email: string;
    question: string;
    citation_count: number;
    latency_ms: number;
}

interface AdminStats {
    totalDocuments: number;
    totalChunks: number;
    totalQuestions: number;
    avgLatencyMs: number;
    recentQuestions: RecentQuestion[];
}

export default function AdminPage() {
    const [docs, setDocs] = useState<DocItem[]>([]);
    const [stats, setStats] = useState<AdminStats | null>(null);
    const [file, setFile] = useState<File | null>(null);
    const [uploading, setUploading] = useState(false);
    const [message, setMessage] = useState<string>("");

    const loadAll = useCallback(async () => {
        const [docsRes, statsRes] = await Promise.all([
            fetch("/api/documents"),
            fetch("/api/admin/stats"),
        ]);
        if (docsRes.ok) setDocs(await docsRes.json());
        if (statsRes.ok) setStats(await statsRes.json());
    }, []);

    useEffect(() => {
        loadAll();
    }, [loadAll]);

    const handleUpload = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!file) return;
        setUploading(true);
        setMessage("");
        try {
            const fd = new FormData();
            fd.append("file", file);
            const res = await fetch("/api/documents", { method: "POST", body: fd });
            const data = await res.json();
            if (!res.ok) {
                setMessage(data.error || "Upload failed");
            } else {
                setMessage(`Uploaded "${data.filename}" (${data.chunkCount} chunks indexed)`);
                setFile(null);
                await loadAll();
            }
        } finally {
            setUploading(false);
        }
    };

    const handleDelete = async (id: number) => {
        const res = await fetch(`/api/documents/${id}`, { method: "DELETE" });
        if (res.ok) await loadAll();
    };

    return (
        <div className="min-h-screen bg-slate-950 text-slate-100 p-6">
            <div className="max-w-5xl mx-auto space-y-6">
                <div className="flex items-center justify-between">
                    <div>
                        <h1 className="text-2xl font-bold">Admin Dashboard</h1>
                        <p className="text-sm text-slate-400">Manage indexed documents and monitor AI usage</p>
                    </div>
                    <Link
                        href="/chat"
                        className="flex items-center gap-1.5 text-sm px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700"
                    >
                        <ArrowLeft className="w-4 h-4" />
                        Back to Chat
                    </Link>
                </div>

                {/* 4 KPI Cards */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    {[
                        { label: "Documents", value: stats?.totalDocuments ?? 0 },
                        { label: "Vector Chunks", value: stats?.totalChunks ?? 0 },
                        { label: "Questions Asked", value: stats?.totalQuestions ?? 0 },
                        { label: "Avg Latency", value: `${stats?.avgLatencyMs ?? 0} ms` },
                    ].map((card) => (
                        <div key={card.label} className="rounded-xl bg-slate-900 border border-slate-800 p-4">
                            <div className="text-xs text-slate-400">{card.label}</div>
                            <div className="text-2xl font-bold text-emerald-400 mt-1">{card.value}</div>
                        </div>
                    ))}
                </div>

                {/* Upload Box */}
                <form
                    onSubmit={handleUpload}
                    className="rounded-xl bg-slate-900 border border-slate-800 p-5 flex flex-wrap items-center gap-4"
                >
                    <input
                        type="file"
                        accept=".pdf,.md,.markdown,.txt"
                        onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                        className="text-sm text-slate-300 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:bg-slate-800 file:text-slate-200 hover:file:bg-slate-700"
                    />
                    <button
                        type="submit"
                        disabled={!file || uploading}
                        className="ml-auto flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-sm font-semibold cursor-pointer"
                    >
                        <Upload className="w-4 h-4" />
                        {uploading ? "Indexing..." : "Upload & Embed"}
                    </button>
                    {message && <p className="w-full text-xs text-emerald-300">{message}</p>}
                </form>

                {/* Documents Table */}
                <div className="rounded-xl bg-slate-900 border border-slate-800 overflow-hidden">
                    <div className="px-5 py-3 border-b border-slate-800 font-semibold text-sm">
                        Uploaded Documents
                    </div>
                    <table className="w-full text-sm">
                        <thead className="bg-slate-950/60 text-slate-400 text-xs">
                            <tr>
                                <th className="text-left px-4 py-2.5">File</th>
                                <th className="text-left px-4 py-2.5">Type</th>
                                <th className="text-right px-4 py-2.5">Pages</th>
                                <th className="text-right px-4 py-2.5">Chunks</th>
                                <th className="text-right px-4 py-2.5">Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            {docs.map((d) => (
                                <tr key={d.id} className="border-t border-slate-800">
                                    <td className="px-4 py-2.5 font-medium flex items-center gap-2">
                                        <FileText className="w-4 h-4 text-emerald-400" />
                                        {d.filename}
                                    </td>
                                    <td className="px-4 py-2.5 text-slate-400">{d.file_type}</td>
                                    <td className="px-4 py-2.5 text-right">{d.total_pages}</td>
                                    <td className="px-4 py-2.5 text-right">{d.chunk_count}</td>
                                    <td className="px-4 py-2.5 text-right space-x-3">
                                        <Link
                                            href={`/admin/docs/${d.id}`}
                                            className="inline-flex items-center gap-1 text-xs text-emerald-400 hover:underline"
                                        >
                                            Inspect <ExternalLink className="w-3 h-3" />
                                        </Link>
                                        <button
                                            onClick={() => handleDelete(d.id)}
                                            className="inline-flex items-center gap-1 text-xs text-rose-400 hover:underline cursor-pointer"
                                        >
                                            <Trash2 className="w-3 h-3" /> Delete
                                        </button>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>

                {/* Recent Questions */}
                <div className="rounded-xl bg-slate-900 border border-slate-800 overflow-hidden">
                    <div className="px-5 py-3 border-b border-slate-800 font-semibold text-sm">
                        Recent Questions
                    </div>
                    <div className="divide-y divide-slate-800">
                        {(stats?.recentQuestions ?? []).map((q) => (
                            <div key={q.id} className="px-5 py-3 flex items-center justify-between gap-4 text-sm">
                                <div>
                                    <div className="text-slate-100">{q.question}</div>
                                    <div className="text-xs text-slate-400">Asked by {q.user_email}</div>
                                </div>
                                <div className="text-xs text-slate-400 text-right shrink-0">
                                    <div>{q.citation_count} citation(s)</div>
                                    <div>{q.latency_ms} ms</div>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            </div>
        </div>
    );
}