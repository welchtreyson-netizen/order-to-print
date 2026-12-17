import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  Stack,
  Tray,
  Printer,
  UploadSimple,
  ArrowsCounterClockwise,
  CheckCircle,
  CircleDashed,
  MagnifyingGlass,
  CaretLeft,
  CaretRight,
  ArrowRight,
  Check,
  FadersHorizontal,
  Minus,
  Plus,
  FrameCorners,
  ArrowsOutSimple,
  ArrowCounterClockwise,
  FloppyDisk,
  FilePlus,
  Queue,
  Eye,
} from "@phosphor-icons/react";
import {
  type Badge,
  type Batch,
  type Order,
  themes,
  sizes,
  roles,
} from "../shared/model.ts";
import { api, svgUrl } from "./api";
import { ImportDialog, Sheets, ResetDialog } from "./panels";
import "@fontsource-variable/dm-sans/index.css";
import "./style.css";

function QueuePanel({
  batch,
  active,
  pick,
  reset,
}: {
  batch: Batch;
  active: number;
  pick: (o: Order) => void;
  reset: () => void;
}) {
  const [query, search] = useState("");
  const [filter, setFilter] = useState("All");
  const approved = batch.orders.filter((o) => o.approved).length;
  const visible = batch.orders.filter(
    (o) =>
      (filter === "All" || o.approved === (filter === "Approved")) &&
      [o.badge.name, o.badge.organization, String(o.id)]
        .join(" ")
        .toLowerCase()
        .includes(query.toLowerCase()),
  );
  return (
    <aside className="queue">
      <div className="queueTop">
        <div className="row">
          <h2>
            Orders <span className="count">{batch.orders.length}</span>
          </h2>
          <span className="small">{approved} approved</span>
        </div>
        <div className="progress">
          <i
            style={{
              width: (100 * approved) / (batch.orders.length || 1) + "%",
            }}
          />
        </div>
        <label className="search">
          <MagnifyingGlass />
          <input
            type="search"
            aria-label="Search orders"
            placeholder="Search orders…"
            value={query}
            onChange={(e) => search(e.target.value)}
          />
        </label>
        <div className="filters">
          {["All", "Review", "Approved"].map((f) => (
            <button
              key={f}
              aria-pressed={filter === f}
              onClick={() => setFilter(f)}
            >
              {f}
            </button>
          ))}
        </div>
      </div>
      <div className="list">
        {visible.map((o) => (
          <button
            className="order"
            key={o.id}
            aria-current={o.id === active}
            onClick={() => pick(o)}
          >
            <span className={"avatar " + o.badge.theme}>
              {o.badge.name
                .split(/\s+/)
                .slice(0, 2)
                .map((s) => s[0])
                .join("")}
            </span>
            <span className="identity">
              <strong>{o.badge.name}</strong>
              <small>
                #{o.id} · {o.badge.quantity}{" "}
                {o.badge.quantity === 1 ? "badge" : "badges"}
              </small>
            </span>
            {o.approved ? (
              <CheckCircle
                aria-label="Approved"
                weight="fill"
                className="green"
              />
            ) : (
              <CircleDashed aria-label="Needs review" className="pending" />
            )}
          </button>
        ))}
        {!visible.length && <p className="muted">No matching orders</p>}
      </div>
      <button className="reset" onClick={reset}>
        <ArrowsCounterClockwise /> Manage batch
      </button>
    </aside>
  );
}

function Proof({
  draft,
  valid,
}: {
  draft: Badge;
  valid: (b: Badge | null) => void;
}) {
  const [zoom, setZoom] = useState(100);
  const [guides, toggle] = useState(false);
  const [url, setUrl] = useState("");
  const [message, error] = useState("");
  useEffect(() => {
    let live = true,
      blob = "";
    valid(null);
    error("");
    const timer = setTimeout(
      () =>
        api<{ svg: string }>("proof", draft)
          .then(async ({ svg }) => {
            if (!live) return;
            blob = svgUrl(svg);
            const image = new Image();
            image.src = blob;
            await image.decode();
            if (live) {
              setUrl(blob);
              valid(draft);
            }
          })
          .catch((e) => {
            if (live) {
              setUrl("");
              error(e.message);
              valid(null);
            }
          }),
      90,
    );
    return () => {
      live = false;
      clearTimeout(timer);
      if (blob) URL.revokeObjectURL(blob);
    };
  }, [draft, valid]);
  const [w, h] = sizes[draft.size];
  return (
    <div className="canvas">
      <div className="canvasTop">
        <span>
          <Eye /> Live preview
        </span>
        <button aria-pressed={guides} onClick={() => toggle(!guides)}>
          <FrameCorners /> Guides
        </button>
      </div>
      <div className="artboard">
        {message ? (
          <p role="alert" className="error">
            {message}
          </p>
        ) : (
          url && (
            <div
              className="proof"
              style={{ width: zoom * 0.76 + "%", aspectRatio: w + "/" + h }}
            >
              <img src={url} alt="Badge proof" />
              {guides && <div className="safe" />}
              <span className="dimension horizontal">{w} mm</span>
              <span className="dimension vertical">{h} mm</span>
            </div>
          )
        )}
      </div>
      <div className="zoom">
        <button
          aria-label="Zoom out"
          onClick={() => setZoom(zoom - 10)}
          disabled={zoom === 60}
        >
          <Minus />
        </button>
        <span>{zoom}%</span>
        <button
          aria-label="Zoom in"
          onClick={() => setZoom(zoom + 10)}
          disabled={zoom === 110}
        >
          <Plus />
        </button>
        <button
          title="Fit preview"
          aria-label="Fit preview"
          onClick={() => setZoom(100)}
        >
          <ArrowsOutSimple />
        </button>
      </div>
    </div>
  );
}

function Inspector({
  order,
  draft,
  edit,
  save,
  busy,
  dirty,
  ready,
}: {
  order: Order;
  draft: Badge;
  edit: (b: Badge) => void;
  save: (approve: boolean) => void;
  busy: boolean;
  dirty: boolean;
  ready: boolean;
}) {
  const change = (patch: Partial<Badge>) => edit({ ...draft, ...patch });
  const approved = order.approved && !dirty;
  return (
    <aside className="inspector">
      <div className="panelTitle">
        <h2>
          <FadersHorizontal /> Badge details
        </h2>
        <button
          disabled={busy}
          title="Restore imported values"
          aria-label="Restore imported values"
          onClick={() => edit(order.original)}
        >
          <ArrowCounterClockwise />
        </button>
      </div>
      <fieldset className="form" disabled={busy}>
        {order.source.startsWith("AI note") && (
          <p className="source">{order.source}</p>
        )}
        {(
          [
            ["name", "Full name"],
            ["organization", "Organization"],
            ["event", "Event"],
          ] as const
        ).map(([field, title]) => (
          <label key={field}>
            {title}
            <input
              value={draft[field]}
              onChange={(e) => change({ [field]: e.target.value })}
            />
          </label>
        ))}
        <label>
          Role
          <select
            value={draft.role}
            onChange={(e) => change({ role: e.target.value as Badge["role"] })}
          >
            {roles.map((r) => (
              <option key={r}>{r}</option>
            ))}
          </select>
        </label>
        <hr />
        <div className="label">
          Color theme <span>{draft.theme}</span>
        </div>
        <div className="swatches">
          {themes.map((t) => (
            <button
              key={t}
              title={t}
              aria-label={t}
              aria-pressed={t === draft.theme}
              className={"swatch " + t}
              onClick={() => change({ theme: t })}
            >
              {t === draft.theme && <Check weight="bold" />}
            </button>
          ))}
        </div>
        <div className="split">
          <label>
            Badge size
            <select
              value={draft.size}
              onChange={(e) =>
                change({ size: e.target.value as Badge["size"] })
              }
            >
              {Object.entries(sizes).map(([s, [w, h]]) => (
                <option key={s} value={s}>
                  {w} × {h} mm
                </option>
              ))}
            </select>
          </label>
          <div>
            <div className="label">Quantity</div>
            <div className="stepper">
              <button
                aria-label="Decrease quantity"
                onClick={() => change({ quantity: draft.quantity - 1 })}
                disabled={draft.quantity === 1}
              >
                <Minus />
              </button>
              {draft.quantity}
              <button
                aria-label="Increase quantity"
                disabled={draft.quantity === 12}
                onClick={() => change({ quantity: draft.quantity + 1 })}
              >
                <Plus />
              </button>
            </div>
          </div>
        </div>
        {!order.source.startsWith("AI note") && (
          <details>
            <summary>Original order</summary>
            <p>
              {order.source} · {order.original.name},{" "}
              {order.original.organization}, {order.original.event},{" "}
              {order.original.role}, {order.original.theme},{" "}
              {order.original.size} × {order.original.quantity}
            </p>
          </details>
        )}
      </fieldset>
      <div className="actions">
        {dirty && (
          <button disabled={busy || !ready} onClick={() => save(false)}>
            <FloppyDisk /> Save draft
          </button>
        )}
        {approved ? (
          <button
            disabled={busy || !ready}
            className="secondary"
            onClick={() => save(false)}
          >
            <ArrowCounterClockwise /> Reopen for review
          </button>
        ) : (
          <button
            disabled={busy || !ready}
            className="primary"
            onClick={() => save(true)}
          >
            <Check weight="bold" /> Approve &amp; next <ArrowRight />
          </button>
        )}
      </div>
    </aside>
  );
}

function App() {
  const [batch, setBatch] = useState<Batch>();
  const [id, setId] = useState(0);
  const [draft, edit] = useState<Badge>();
  const [validated, valid] = useState<Badge | null>(null);
  const [page, navigate] = useState<"review" | "sheets">("review");
  const [modal, show] = useState<"import" | "reset" | null>(null);
  const [busy, working] = useState(false);
  const [message, error] = useState("");
  const [drawer, setDrawer] = useState(false);
  function select(o?: Order) {
    setId(o?.id || 0);
    edit(o?.badge);
    setDrawer(false);
    error("");
  }
  function load(b: Batch) {
    setBatch(b);
    select(b.orders[0]);
    show(null);
    navigate("review");
  }
  useEffect(() => {
    api("batch")
      .then(load)
      .catch((e) => error(e.message));
  }, []);
  const order = batch?.orders.find((o) => o.id === id);
  const dirty = JSON.stringify(order?.badge) !== JSON.stringify(draft);
  useEffect(() => {
    if (!dirty) return;
    const prevent = (e: BeforeUnloadEvent) => {
      e.preventDefault();
    };
    window.addEventListener("beforeunload", prevent);
    return () => window.removeEventListener("beforeunload", prevent);
  }, [dirty]);
  function leave() {
    return (
      !busy &&
      (!dirty ||
        confirm("Discard unsaved edits? Save a draft first to keep them."))
    );
  }
  function pick(o: Order) {
    if (leave()) select(o);
  }
  if (!batch) return <p className="empty">{message || "Opening batch…"}</p>;
  const { orders, session } = batch;
  const index = orders.indexOf(order!);
  async function save(approve: boolean) {
    if (busy || !order || draft !== validated) return;
    working(true);
    try {
      const result = await api("review", {
        session,
        id,
        revision: order.revision,
        badge: draft,
        approve,
      });
      setBatch(result);
      const following = [
        ...result.orders.slice(index + 1),
        ...result.orders.slice(0, index),
      ];
      const next = following.find((o) => !o.approved);
      select(approve && next ? next : result.orders[index]);
      if (approve && !next) navigate("sheets");
      if (approve && window.matchMedia("(max-width:730px)").matches)
        window.scrollTo(0, 0);
    } catch (e) {
      error((e as Error).message);
    } finally {
      working(false);
    }
  }
  const status = dirty
    ? "Unsaved"
    : order?.approved
      ? "Approved"
      : "Needs review";
  return (
    <>
      <header>
        <div className="brand">
          <Stack weight="fill" />
          Order to Print
        </div>
        <nav>
          <button
            aria-pressed={page === "review"}
            onClick={() => navigate("review")}
          >
            <Tray /> Review queue
          </button>
          <button
            aria-pressed={page === "sheets"}
            onClick={() => {
              if (leave()) {
                edit(order?.badge);
                navigate("sheets");
              }
            }}
          >
            <Printer /> Print sheets
          </button>
        </nav>
        <button
          className="secondary"
          onClick={() => {
            if (leave()) {
              edit(order?.badge);
              show("import");
            }
          }}
        >
          <UploadSimple />
          Import orders
        </button>
      </header>
      {message && (
        <div role="alert" className="error">
          {message}
        </div>
      )}
      {page === "review" ? (
        <main className={drawer ? "open" : ""}>
          <QueuePanel
            key={session + "-" + orders.length}
            batch={batch}
            active={id}
            pick={pick}
            reset={() => show("reset")}
          />
          {drawer && (
            <button
              aria-label="Close queue"
              className="scrim"
              onClick={() => setDrawer(false)}
            />
          )}
          {order && draft ? (
            <>
              <section className="workspace">
                <div className="toolbar">
                  <button
                    className="mobile"
                    aria-label="Show orders"
                    onClick={() => setDrawer(true)}
                  >
                    <Queue />
                  </button>
                  <h2>Order #{order.id}</h2>
                  <span
                    className={
                      "status " + (status === "Approved" ? "done" : "")
                    }
                  >
                    {status}
                  </span>
                  <div className="pager">
                    <span>
                      {index + 1} of {orders.length}
                    </span>
                    <button
                      aria-label="Previous order"
                      disabled={!index}
                      onClick={() => pick(orders[index - 1])}
                    >
                      <CaretLeft />
                    </button>
                    <button
                      aria-label="Next order"
                      disabled={index === orders.length - 1}
                      onClick={() => pick(orders[index + 1])}
                    >
                      <CaretRight />
                    </button>
                  </div>
                </div>
                <Proof key={order.id} draft={draft} valid={valid} />
              </section>
              <Inspector
                key={order.id}
                order={order}
                draft={draft}
                edit={edit}
                save={save}
                busy={busy}
                dirty={dirty}
                ready={validated === draft}
              />
            </>
          ) : (
            <div className="empty">
              <FilePlus size={40} />
              <h2>Start your batch</h2>
              <p>Import an order or restore the sample badges.</p>
              <button className="primary" onClick={() => show("import")}>
                Import orders
              </button>
              <button onClick={() => show("reset")}>Manage batch</button>
            </div>
          )}
        </main>
      ) : (
        <Sheets batch={batch} back={() => navigate("review")} />
      )}
      {modal === "import" && (
        <ImportDialog batch={batch} close={() => show(null)} load={load} />
      )}
      {modal === "reset" && (
        <ResetDialog batch={batch} close={() => show(null)} load={load} />
      )}
    </>
  );
}
createRoot(document.getElementById("root")!).render(
  <>
    {import.meta.env.MODE === "demo" && (
      <div className="demo-notice">
        <a href="/demos/">← All demos</a>
        <span>Interactive demo · Fictional data · Changes reset on reload</span>
        <a href="https://github.com/welchtreyson-netizen/order-to-print">
          Source ↗
        </a>
      </div>
    )}
    <App />
  </>,
);
