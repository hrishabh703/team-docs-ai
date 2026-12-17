"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { BookOpen, FileText, LogOut, Send, Shield } from "lucide-react";

interface Citation {
    filename: string;
    pageNumber: number;
    snippet: string;
}

interface Message {
    role: "user" | "assistant";
    content: string;
    citations?: Citation[];
}

export default function ChatPage() {
    const router = useRouter();
    const [role, setRole] = useState<string>("MEMBER");
    const [input, setInput] = useState("");
    const [messages, setMessages] = useState<Message[]>([]);
    const [streaming, setStreaming] = useState(false);
    const [openSnippet, setOpenSnippet] = useState<string | null>(null);

    useEffect(() => {
        const match = document.cookie.match(/(?:^|; )teamdocs_role=([^;]+)/);
        if (match) setRole(decodeURIComponent(match[1]));
    }, []);

    const handleLogout = async () => {
        await fetch("/api/auth/logout", { method: "POST" });
        router.push("/login");
        router.refresh();
    };

    const handleSend = async (e: React.FormEvent) => {
        e.preventDefault();
        const question = input.trim();
        if (!question || streaming) return;

        setInput("");
        setStreaming(true);
        setMessages((prev) => [
            ...prev,
            { role: "user", content: question },
            { role: "assistant", content: "", citations: [] },
        ]);

        try {
            const res = await fetch("/api/chat", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ question }),
            });

            if (res.status === 401) {
                router.push("/login");
                return;
            }
            if (!res.body) throw new Error("No stream");

            const reader = res.body.getReader();
            const decoder = new TextDecoder();
            let buffer = "";

            while (true) {
                const { value, done } = await reader.read();
                if (done) break;

                buffer += decoder.decode(value, { stream: true });
                const events = buffer.split("\n\n");
                buffer = events.pop() || "";

                for (const block of events) {
                    let eventType = "message";
                    const dataLines: string[] = [];

                    for (const line of block.split("\n")) {
                        if (line.startsWith("event:")) eventType = line.slice(6).trim();
                        else if (line.startsWith("data:")) dataLines.push(line.slice(5));
                    }

                    const payload = dataLines.join("\n");
                    if (eventType === "citations") {
                        const parsed: Citation[] = JSON.parse(payload || "[]");
                        setMessages((prev) => {
                            const copy = [...prev];
                            copy[copy.length - 1] = { ...copy[copy.length - 1], citations: parsed };
                            return copy;
                        });
                    } else if (eventType === "token") {
                        setMessages((prev) => {
                            const copy = [...prev];
                            const last = copy[copy.length - 1];
                            copy[copy.length - 1] = { ...last, content: last.content + payload };
                            return copy;
                        });
                    }
                }
            }
        } catch {
            setMessages((prev) => {
                const copy = [...prev];
                copy[copy.length - 1] = {
                    role: "assistant",
                    content: "Sorry, something went wrong while talking to the backend.",
                };
                return copy;
            });
        } finally {
            setStreaming(false);
        }
    };

    return (
        <div className="min-h-screen flex flex-col bg-slate-950 text-slate-100">
            {/* Top Bar */}
            <header className="border-b border-slate-800 bg-slate-900/80 px-6 py-3 flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                    <BookOpen className="w-5 h-5 text-emerald-400" />
                    <span className="font-bold">TeamDocs AI</span>
                    <span className="text-xs px-2 py-0.5 rounded-full bg-slate-800 text-slate-300 border border-slate-700">
                        {role}
                    </span>
                </div>

                <div className="flex items-center gap-3">
                    {role === "ADMIN" && (
                        <Link
                            href="/admin"
                            className="flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-lg bg-emerald-600/20 text-emerald-300 border border-emerald-500/30 hover:bg-emerald-600/30"
                        >
                            <Shield className="w-3.5 h-3.5" />
                            Admin Docs
                        </Link>
                    )}
                    <button
                        onClick={handleLogout}
                        className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
                    >
                        <LogOut className="w-3.5 h-3.5" />
                        Sign out
                    </button>
                </div>
            </header>

            {/* Messages */}
            <main className="flex-1 max-w-3xl w-full mx-auto p-6 space-y-4 overflow-y-auto">
                {messages.length === 0 && (
                    <div className="text-center py-16 text-slate-400 space-y-2">
                        <p className="text-lg font-medium text-slate-200">
                            Ask anything about your team&apos;s documents
                        </p>
                        <p className="text-sm">
                            Try: &ldquo;What should we do for a Severity 1 incident?&rdquo;
                        </p>
                    </div>
                )}

                {messages.map((m, idx) => (
                    <div
                        key={idx}
                        className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}
                    >
                        <div
                            className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm whitespace-pre-wrap ${m.role === "user"
                                    ? "bg-emerald-600 text-white"
                                    : "bg-slate-900 border border-slate-800 text-slate-100"
                                }`}
                        >
                            {m.content || (streaming && m.role === "assistant" ? "Thinking..." : "")}

                            {m.citations && m.citations.length > 0 && (
                                <div className="mt-3 pt-2.5 border-t border-slate-800 space-y-2">
                                    <div className="flex flex-wrap gap-1.5">
                                        {m.citations.map((c, cIdx) => {
                                            const key = `${idx}-${cIdx}`;
                                            return (
                                                <button
                                                    key={key}
                                                    type="button"
                                                    onClick={() => setOpenSnippet(openSnippet === key ? null : key)}
                                                    className="inline-flex items-center gap-1 text-xs px-2 py-1 rounded-md bg-slate-800 hover:bg-slate-700 text-emerald-300 border border-slate-700 cursor-pointer"
                                                >
                                                    <FileText className="w-3 h-3" />
                                                    {c.filename} (p. {c.pageNumber})
                                                </button>
                                            );
                                        })}
                                    </div>

                                    {m.citations.map((c, cIdx) => {
                                        const key = `${idx}-${cIdx}`;
                                        if (openSnippet !== key) return null;
                                        return (
                                            <div
                                                key={`snip-${key}`}
                                                className="text-xs text-slate-300 bg-slate-950 border border-slate-800 rounded-lg p-2.5"
                                            >
                                                {c.snippet}
                                            </div>
                                        );
                                    })}
                                </div>
                            )}
                        </div>
                    </div>
                ))}
            </main>

            {/* Input Bar */}
            <form
                onSubmit={handleSend}
                className="border-t border-slate-800 bg-slate-900/80 p-4"
            >
                <div className="max-w-3xl mx-auto flex gap-2">
                    <input
                        type="text"
                        value={input}
                        onChange={(e) => setInput(e.target.value)}
                        placeholder="Ask a question about your docs..."
                        className="flex-1 rounded-xl bg-slate-800 border border-slate-700 px-4 py-2.5 text-sm focus:outline-none focus:border-emerald-500"
                    />
                    <button
                        type="submit"
                        disabled={streaming || !input.trim()}
                        className="rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 px-4 py-2.5 text-sm font-semibold flex items-center gap-1.5 cursor-pointer"
                    >
                        <Send className="w-4 h-4" />
                        Ask
                    </button>
                </div>
            </form>
        </div>
    );
}