"use client";
import { useEffect, useState } from "react";
import { Brand } from "@/lib/brand";
import {
  api,
  derive,
  states,
  slugify,
  categories,
  type Product,
  type Lead,
} from "@/lib/shop";
import { compress, exportLeads } from "@/lib/admin-utils";
import {
  Plus,
  LogOut,
  UploadCloud,
  ArrowLeft,
  LockKeyhole,
} from "lucide-react";
import "./admin.css";

const empty: Product = {
  id: "",
  slug: "",
  name: "",
  category: "",
  code: "",
  material: "",
  size: "",
  colours: "",
  price: "",
  pack: "",
  moq: 1,
  description: "",
  published: false,
  featured: false,
  available: true,
  images: [],
};
type Data = { products: Product[]; leads: Lead[] };
type Challenge = { setup: boolean; salt: string };
export default function Admin() {
  const [data, setData] = useState<Data>(),
    [challenge, setChallenge] = useState<Challenge>(),
    [tab, setTab] = useState("Products");
  const [busy, working] = useState(false),
    [error, report] = useState(""),
    [msg, notify] = useState(""),
    [q, query] = useState("");
  const [p, edit] = useState<Product>();
  const refresh = async () => setData(await api("dashboard"));
  async function run(fn: () => Promise<void>) {
    working(true);
    report("");
    notify("");
    try {
      await fn();
    } catch (e) {
      const m = (e as Error).message;
      report(m);
      if (m.startsWith("Access denied")) setData(undefined);
    } finally {
      working(false);
    }
  }
  useEffect(() => {
    run(async () => {
      const c = await api("challenge");
      setChallenge(c);
      if (!c.setup)
        try {
          await refresh();
        } catch {}
    });
  }, []);
  function go(name: string) {
    setTab(name);
    edit(undefined);
    query("");
    notify("");
    report("");
    window.scrollTo(0, 0);
  }
  async function login(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const get = (s: string) => String(form.get(s) || "");
    const changing = !!data;
    run(async () => {
      const c = await api("challenge");
      const password = get("password");
      if (
        (changing || c.setup) &&
        (password.length < 14 ||
          password === get("current") ||
          password !== get("confirm"))
      )
        throw Error(
          "Choose a different password of at least 14 characters and confirm it.",
        );
      if (changing) {
        const salt =
          crypto.randomUUID().replaceAll("-", "") +
          crypto.randomUUID().replaceAll("-", "");
        await api("password", {
          current: await derive(get("current"), c.salt),
          salt,
          proof: await derive(password, salt),
        });
        location.reload();
        return;
      }
      if (c.setup !== challenge?.setup) {
        setChallenge(c);
        throw Error("Account state changed. Sign in again.");
      }
      await api("login", {
        username: get("username"),
        temporary: get("temporary"),
        key: get("key"),
        proof: await derive(password, c.salt),
      });
      setChallenge(await api("challenge"));
      go("Products");
      await refresh();
    });
  }
  const setup = challenge?.setup && !data;
  const auth = (
    <form
      onSubmit={login}
      className="login"
      key={String(setup) + String(!!data)}
    >
      <LockKeyhole />
      <h3>
        {data
          ? "Change password"
          : setup
            ? "Activate your admin account"
            : "Admin sign in"}
      </h3>
      {data ? (
        <label>
          Current password
          <input
            required
            type="password"
            name="current"
            autoComplete="current-password"
          />
        </label>
      ) : (
        <label>
          Username
          <input
            required
            name="username"
            defaultValue="admin"
            autoComplete="username"
          />
        </label>
      )}
      {setup && (
        <>
          <label>
            Private activation key
            <input type="password" required name="key" autoComplete="off" />
          </label>
          <label>
            Temporary password
            <input
              required
              name="temporary"
              type="password"
              autoComplete="off"
            />
          </label>
        </>
      )}
      <label>
        {setup || data ? "New password (14+ characters)" : "Password"}
        <input
          required
          type="password"
          name="password"
          minLength={setup || data ? 14 : 1}
          maxLength={160}
          autoComplete={setup || data ? "new-password" : "current-password"}
        />
      </label>
      {(setup || data) && (
        <label>
          Confirm new password
          <input
            required
            name="confirm"
            type="password"
            autoComplete="new-password"
          />
        </label>
      )}
      <button className="btn" disabled={busy}>
        {busy
          ? "Please wait…"
          : data
            ? "Update and sign out"
            : setup
              ? "Set password & sign in"
              : "Sign in"}
      </button>
    </form>
  );
  function saveStorage(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const values = Object.fromEntries(new FormData(form));
    run(async () => {
      await api("storage", values);
      form.reset();
      notify("Storage settings saved. Upload a product photo to verify write access.");
    });
  }
  const feedback = (
    <>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      {msg && <p role="status">{msg}</p>}
    </>
  );
  if (!data)
    return (
      <main className="access">
        <Brand />
        {challenge ? auth : "Loading…"}
        {feedback}
      </main>
    );
  const { products, leads } = data;
  function update(changes: Partial<Product>) {
    if (p) edit({ ...p, ...changes });
  }
  function save(item: Product) {
    run(async () => {
      if (!item.images.length) throw Error("Upload at least one photo.");
      if (!slugify(item.category))
        throw Error("Use an English category name for the URL.");
      await api("save", item);
      await refresh();
      go("Products");
      notify("Product saved.");
    });
  }
  const cats = [
    ...new Set([...categories, ...products.map((i) => i.category)]),
  ];
  const matching = products.filter((i) =>
    [i.name, i.code, i.category]
      .join(" ")
      .toLowerCase()
      .includes(q.toLowerCase()),
  );
  return (
    <main className="admin wrap">
      <div className="row between">
        <Brand />
        <button
          className="row"
          onClick={() =>
            run(async () => {
              await api("logout");
              location.reload();
            })
          }
        >
          <LogOut size={17} /> Sign out
        </button>
      </div>
      <div className="row tabs">
        {["Products", "Enquiries", "Storage", "Security"].map((name) => (
          <button
            key={name}
            className={name === tab ? "chosen" : ""}
            onClick={() => go(name)}
          >
            {name}
          </button>
        ))}
      </div>
      {feedback}
      {tab === "Security" ? (
        auth
      ) : tab === "Storage" ? (
        <form className="login" onSubmit={saveStorage} autoComplete="off">
          <h2>Product photo storage</h2>
          <p>Enter the details for a private S3-compatible bucket. Saving checks bucket access and replaces the credentials used for new uploads.</p>
          <label>
            S3 endpoint
            <input name="AWS_ENDPOINT_URL_S3" type="url" placeholder="https://s3.us-east-1.amazonaws.com" required maxLength={500} />
          </label>
          <label>
            Bucket name
            <input name="AWS_S3_BUCKET" required maxLength={63} />
          </label>
          <label>
            Signing region
            <input name="AWS_REGION" placeholder="us-east-1" required maxLength={63} />
          </label>
          <label>
            Access key ID
            <input name="AWS_ACCESS_KEY_ID" required maxLength={512} />
          </label>
          <label>
            Secret access key
            <input name="AWS_SECRET_ACCESS_KEY" type="password" autoComplete="new-password" required maxLength={512} />
          </label>
          <button className="btn" disabled={busy}>Check and save storage</button>
        </form>
      ) : tab === "Enquiries" ? (
        <>
          <div className="row between heading">
            <h2>Enquiries ({leads.length})</h2>
            <button className="btn" onClick={() => exportLeads(leads)}>
              Export CSV
            </button>
          </div>
          <p>
            Latest 500 requests ·{" "}
            {leads.filter((l) => l.status === "New").length} new
          </p>
          {!leads.length && <div className="empty">No enquiries yet.</div>}
          {leads.map(({ id, details: d, status, created }) => (
            <article className="lead" key={id}>
              <div className="row between">
                <h3>{d.name}</h3>
                <select
                  aria-label="Enquiry status"
                  value={status}
                  disabled={busy}
                  onChange={(e) =>
                    run(async () => {
                      await api("status", { id, status: e.target.value });
                      await refresh();
                    })
                  }
                >
                  {states.map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
              </div>
              <small>
                #{id.slice(0, 8)} ·{" "}
                {new Date(created).toLocaleString("en-IN", {
                  timeZone: "Asia/Kolkata",
                })}{" "}
                IST
              </small>
              <p>
                {d.business} · {d.city}, {d.state} · {d.phone}
              </p>
              {d.items.map((i) => (
                <div key={i.code}>
                  {i.code} · {i.name} × {i.qty}
                </div>
              ))}
              <p>{d.note}</p>
              <div className="row between">
                <a
                  className="btn outline"
                  href={"https://wa.me/91" + d.phone}
                  target="_blank"
                  rel="noreferrer"
                >
                  WhatsApp buyer
                </a>
                <button
                  onClick={() => {
                    if (confirm("Permanently delete this enquiry?"))
                      run(async () => {
                        await api("delete-lead", { id });
                        await refresh();
                      });
                  }}
                >
                  Delete
                </button>
              </div>
            </article>
          ))}
        </>
      ) : p ? (
        <>
          <button className="row" onClick={() => edit(undefined)}>
            <ArrowLeft size={18} /> Back to products
          </button>
          <h2>Product details</h2>
          <form
            className="fields editor"
            onSubmit={(e) => {
              e.preventDefault();
              save({ ...p, slug: p.slug || slugify(p.name + "-" + p.code) });
            }}
          >
            <div className="full">
              <div className="row thumbs">
                {p.images.map((url, i) => (
                  <button
                    key={url}
                    type="button"
                    title="Remove photo"
                    onClick={() =>
                      update({ images: p.images.filter((_, j) => j !== i) })
                    }
                  >
                    <img src={url} alt={"Remove " + (i + 1)} />×
                  </button>
                ))}
              </div>
              <label className="upload">
                <UploadCloud /> Add photos · first image is cover · up to 6
                <input
                  type="file"
                  multiple
                  accept="image/jpeg,image/png,image/webp"
                  disabled={busy}
                  onChange={(e) => {
                    const files = Array.from(e.target.files || []);
                    e.target.value = "";
                    run(async () => {
                      if (files.length + p.images.length > 6)
                        throw Error("Choose up to 6 images.");
                      const urls = [...p.images];
                      for (const f of files)
                        urls.push((await api("upload", await compress(f))).url);
                      edit((old) =>
                        old && old.id === p.id ? { ...old, images: urls } : old,
                      );
                    });
                  }}
                />
              </label>
            </div>
            {(
              [
                "name",
                "code",
                "category",
                "material",
                "size",
                "colours",
                "pack",
                "moq",
                "price",
                "slug",
              ] as const
            ).map((k, i) => (
              <label key={k}>
                {
                  [
                    "Product name",
                    "Product code",
                    "Category (select or type a new one)",
                    "Material",
                    "Size",
                    "Colours",
                    "Packing",
                    "Minimum pieces",
                    "Price label (blank for quote only)",
                    "URL slug (auto if blank)",
                  ][i]
                }
                <input
                  name={k}
                  list={k === "category" ? "categories" : undefined}
                  type={k === "moq" ? "number" : "text"}
                  required={i < 3 || k === "moq"}
                  pattern={
                    k === "slug" ? "[a-z0-9]+(\\-[a-z0-9]+)*" : undefined
                  }
                  maxLength={100}
                  min={1}
                  max={999999}
                  value={p[k] || ""}
                  onChange={(e) =>
                    update({
                      [k]:
                        k === "moq" ? Number(e.target.value) : e.target.value,
                    })
                  }
                />
              </label>
            ))}
            <datalist id="categories">
              {cats.map((c) => (
                <option key={c} value={c} />
              ))}
            </datalist>
            <label className="full">
              Description
              <textarea
                name="description"
                maxLength={2000}
                value={p.description}
                onChange={(e) => update({ description: e.target.value })}
              />
            </label>
            <div className="row buttons full">
              {(["published", "featured", "available"] as const).map((k) => (
                <label key={k} className="row">
                  <input
                    type="checkbox"
                    checked={p[k]}
                    onChange={(e) => update({ [k]: e.target.checked })}
                  />
                  {k}
                </label>
              ))}
            </div>
            <button className="btn full" disabled={busy}>
              {busy ? "Working…" : "Save product"}
            </button>
            {error && <div className="error full">{error}</div>}
          </form>
        </>
      ) : (
        <>
          <div className="row between heading">
            <h2>Products ({products.length})</h2>
            <button
              className="btn"
              onClick={() => edit({ ...empty, id: crypto.randomUUID() })}
            >
              <Plus size={18} />
              Add product
            </button>
          </div>
          <input
            type="search"
            placeholder="Search by name, category or code"
            value={q}
            onChange={(e) => query(e.target.value)}
          />
          {matching.map((i) => (
            <div className="row line" key={i.id}>
              <img src={i.images[0]} alt="" />
              <span>
                {i.name}
                <small>
                  {i.code} · {i.published ? "Published" : "Draft"}
                </small>
              </span>
              <button
                onClick={() => save({ ...i, published: !i.published })}
                disabled={busy}
              >
                {i.published ? "Unpublish" : "Publish"}
              </button>
              <button className="btn outline" onClick={() => edit(i)}>
                Edit
              </button>
            </div>
          ))}
          {!matching.length && <p>No products to display.</p>}
        </>
      )}
    </main>
  );
}
