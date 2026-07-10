import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Download, Copy, Trash2, RefreshCcw, CheckCircle2 } from "lucide-react";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { useCanonical } from "@/hooks/useCanonical";
import { useNoindex } from "@/hooks/useNoindex";
import {
  clearEntries,
  copySnapshotToClipboard,
  downloadSnapshot,
  getEntries,
  getSnapshot,
  type DiagEntry,
} from "@/lib/diagnostics";

const levelColor: Record<string, string> = {
  error: "text-red-600",
  warn: "text-amber-600",
  shopify: "text-blue-700",
  redirect: "text-purple-700",
  info: "text-muted-foreground",
};

const DebugExport = () => {
  useCanonical();
  useNoindex();
  const [entries, setEntries] = useState<DiagEntry[]>([]);
  const [copied, setCopied] = useState(false);
  const snapshot = getSnapshot();

  const refresh = () => setEntries(getEntries().slice().reverse());

  useEffect(() => { refresh(); }, []);

  const onCopy = async () => {
    const ok = await copySnapshotToClipboard();
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    }
  };

  return (
    <div className="min-h-screen flex flex-col">
      <Header />
      <main className="flex-1 max-w-4xl mx-auto w-full px-4 py-10">
        <h1 className="font-heading text-3xl md:text-4xl font-bold mb-2">
          Integration Diagnostics
        </h1>
        <p className="text-muted-foreground mb-6">
          One-click export of Shopify integration activity, redirect decisions,
          and runtime errors captured in this browser session. Attach the
          downloaded file to a support or refund request.
        </p>

        <Card className="p-5 mb-6">
          <div className="grid grid-cols-2 md:grid-cols-5 gap-4 text-sm mb-5">
            <Stat label="Total" value={snapshot.counts.total} />
            <Stat label="Errors" value={snapshot.counts.errors} tone="error" />
            <Stat label="Warnings" value={snapshot.counts.warnings} tone="warn" />
            <Stat label="Shopify events" value={snapshot.counts.shopify} tone="shopify" />
            <Stat label="Redirects" value={snapshot.counts.redirects} tone="redirect" />
          </div>
          <div className="flex flex-wrap gap-2">
            <Button onClick={downloadSnapshot} className="gap-2">
              <Download className="h-4 w-4" />
              Download logs (JSON)
            </Button>
            <Button variant="secondary" onClick={onCopy} className="gap-2">
              {copied ? <CheckCircle2 className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
              {copied ? "Copied" : "Copy to clipboard"}
            </Button>
            <Button variant="ghost" onClick={refresh} className="gap-2">
              <RefreshCcw className="h-4 w-4" />
              Refresh
            </Button>
            <Button
              variant="ghost"
              onClick={() => { clearEntries(); refresh(); }}
              className="gap-2 text-red-600 hover:text-red-700"
            >
              <Trash2 className="h-4 w-4" />
              Clear
            </Button>
          </div>
          <p className="text-xs text-muted-foreground mt-4">
            Captured client-side only. To reproduce a Shopify issue: return to{" "}
            <a href="/shop/" className="underline">/shop</a>, click the failing
            product button, then come back here and download.
          </p>
        </Card>

        <h2 className="font-heading text-xl font-semibold mb-3">
          Recent events ({entries.length})
        </h2>
        <div className="space-y-2">
          {entries.length === 0 && (
            <p className="text-sm text-muted-foreground">
              No events captured yet in this session.
            </p>
          )}
          {entries.slice(0, 50).map((e, i) => (
            <Card key={i} className="p-3 text-xs font-mono">
              <div className="flex items-baseline gap-3 mb-1">
                <span className="text-muted-foreground">{e.t}</span>
                <span className={`uppercase font-semibold ${levelColor[e.level] ?? ""}`}>
                  {e.level}
                </span>
                <span className="text-muted-foreground">{e.source}</span>
              </div>
              <div className="break-words">{e.message}</div>
              {e.data !== undefined && (
                <pre className="mt-2 text-[11px] bg-muted/50 p-2 rounded overflow-x-auto max-h-40">
                  {JSON.stringify(e.data, null, 2)}
                </pre>
              )}
            </Card>
          ))}
          {entries.length > 50 && (
            <p className="text-xs text-muted-foreground">
              Showing 50 most recent of {entries.length}. The download includes them all.
            </p>
          )}
        </div>
      </main>
      <Footer />
    </div>
  );
};

const Stat = ({ label, value, tone }: { label: string; value: number; tone?: string }) => (
  <div>
    <div className={`text-2xl font-bold ${tone ? levelColor[tone] : ""}`}>{value}</div>
    <div className="text-xs text-muted-foreground uppercase tracking-wide">{label}</div>
  </div>
);

export default DebugExport;
