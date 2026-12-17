import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  X,
  DownloadSimple,
  FileCsv,
  Sparkle,
  ArrowLeft,
  CaretLeft,
  CaretRight,
} from "@phosphor-icons/react";
import type { Batch, Paper, Sheet } from "../shared/model.ts";
import { api, svgUrl } from "./api";
type Props = { batch: Batch; close: () => void; load: (batch: Batch) => void };
function Dialog({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    dialog.current?.showModal();
  }, []);
  return (
    <dialog
      aria-label={title}
      ref={dialog}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
    >
      <div className="row">
        <h2>{title}</h2>
        <button aria-label="Close" onClick={close}>
          <X />
        </button>
      </div>
      {children}
    </dialog>
  );
}
export function ResetDialog({ batch, close, load }: Props) {
  const [message, error] = useState("");
  function reset(demo: boolean) {
    api("reset", { session: batch.session, demo })
      .then(load)
      .catch((e) => error(e.message));
  }
  return (
    <Dialog title="Manage batch" close={close}>
      <p>
        Orders live in memory until the server stops. Both actions below replace
        the entire batch and discard edits in all tabs. Download any finished
        sheets first.
      </p>
      {message && (
        <p role="alert" className="error">
          {message}
        </p>
      )}
      <div className="row">
        <button className="secondary" onClick={() => reset(false)}>
          Start empty batch
        </button>
        <button className="primary" onClick={() => reset(true)}>
          Restore demo
        </button>
      </div>
    </Dialog>
  );
}
export function ImportDialog({ batch, close, load }: Props) {
  const [mode, set] = useState<"csv" | "ai">("csv");
  const [text, write] = useState("");
  const [message, error] = useState("");
  const [busy, working] = useState(false);
  function switchTo(m: "csv" | "ai") {
    set(m);
    write("");
    error("");
  }
  async function submit() {
    working(true);
    error("");
    try {
      load(await api("import", { session: batch.session, mode, text }));
    } catch (e) {
      error((e as Error).message);
      working(false);
    }
  }
  return (
    <Dialog
      title="Import orders"
      close={() => {
        if (!busy) close();
      }}
    >
      <div className="filters">
        <button
          disabled={busy}
          aria-pressed={mode === "csv"}
          onClick={() => switchTo("csv")}
        >
          <FileCsv /> CSV
        </button>
        <button
          disabled={busy}
          aria-pressed={mode === "ai"}
          onClick={() => switchTo("ai")}
        >
          <Sparkle /> Local AI
        </button>
      </div>
      {mode === "csv" ? (
        <>
          <p>
            Choose a file or paste up to 50 rows. Use the headers and values in
            the{" "}
            <a href="/example.csv" download>
              example CSV
            </a>
            . Orders clear when the server stops.
          </p>
          <input
            type="file"
            aria-label="CSV file"
            accept=".csv"
            disabled={busy}
            onChange={async (e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              write("");
              error("");
              if (file.size > 64000) return error("Choose a file under 64 KB.");
              try {
                write(await file.text());
              } catch {
                error("Could not read the file.");
              }
            }}
          />
        </>
      ) : batch.ai ? (
        <p>
          Include a name, organization, role and quantity. The local model
          suggests fields for one order. Check all values and set the event
          before approval.
        </p>
      ) : (
        <p>
          Local AI is off. Start a local model server and set{" "}
          <code>LOCAL_MODEL</code> as described in the README. CSV import works
          without a model.
        </p>
      )}
      {(mode === "csv" || batch.ai) && (
        <>
          <textarea
            aria-label={mode === "csv" ? "CSV orders" : "Order note"}
            disabled={busy}
            value={text}
            maxLength={mode === "ai" ? 1500 : 64000}
            onChange={(e) => write(e.target.value)}
            placeholder={
              mode === "csv"
                ? "name,organization,event,role,theme,size,quantity"
                : "Please make 2 Speaker badges for Rowan Hale from Blue Finch."
            }
          />
          {message && (
            <p role="alert" className="error">
              {message}
            </p>
          )}
          <button
            className="primary"
            disabled={!text.trim() || busy}
            onClick={submit}
          >
            {busy
              ? "Processing…"
              : mode === "csv"
                ? "Add to queue"
                : "Extract for review"}
          </button>
        </>
      )}
    </Dialog>
  );
}
export function Sheets({ batch, back }: { batch: Batch; back: () => void }) {
  const [paper, set] = useState<Paper>("A4");
  const [pages, update] = useState<(Sheet & { url: string })[]>([]);
  const [index, go] = useState(0);
  const [message, error] = useState("");
  const [loading, wait] = useState(true);
  useEffect(() => {
    let active = true;
    const urls: string[] = [];
    go(0);
    wait(true);
    error("");
    update([]);
    api<Sheet[]>("sheets", { session: batch.session, paper })
      .then((result) => {
        if (active)
          update(
            result.map((p) => {
              const url = svgUrl(p.svg);
              urls.push(url);
              return { ...p, url };
            }),
          );
      })
      .catch((e) => {
        if (active) error(e.message);
      })
      .finally(() => {
        if (active) wait(false);
      });
    return () => {
      active = false;
      urls.forEach((u) => URL.revokeObjectURL(u));
    };
  }, [paper, batch]);
  const page = pages[index];
  return (
    <section className="sheets">
      <div className="paper canvas">
        {page ? (
          <img src={page.url} alt="Print sheet" />
        ) : (
          <p>
            {message ||
              (loading
                ? "Composing sheets…"
                : "Approve a badge to build your first sheet.")}
          </p>
        )}
      </div>
      <aside className="sheetOptions">
        <h2>Print sheets</h2>
        <p>
          Only approved badges are included. Download each page and print at
          actual size.
        </p>
        <label>
          Paper size
          <select value={paper} onChange={(e) => set(e.target.value as Paper)}>
            <option value="A4">A4 · 210 × 297 mm</option>
            <option value="Letter">US Letter · 8.5 × 11 in</option>
          </select>
        </label>
        {page && (
          <>
            <div className="row">
              <button
                aria-label="Previous page"
                disabled={!index}
                onClick={() => go(index - 1)}
              >
                <CaretLeft />
              </button>
              <strong>
                Sheet {index + 1} of {pages.length}
              </strong>
              <button
                aria-label="Next page"
                disabled={index === pages.length - 1}
                onClick={() => go(index + 1)}
              >
                <CaretRight />
              </button>
            </div>
            <div className="row">
              <span>Badges on sheet</span>
              <strong>{page.count}</strong>
            </div>
            <div className="row">
              <span>Paper coverage</span>
              <strong>{page.coverage}%</strong>
            </div>
            <a
              className="primary"
              href={page.url}
              download={"badges-" + paper + "-" + (index + 1) + ".svg"}
            >
              <DownloadSimple />
              Download SVG
            </a>
          </>
        )}
        <button onClick={back}>
          <ArrowLeft /> Back to review
        </button>
      </aside>
    </section>
  );
}
