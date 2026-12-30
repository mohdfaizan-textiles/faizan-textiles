"use client";
import { useEffect, useState } from "react";
import { Brand } from "@/lib/brand";
import { api, derive, states, type Product, type Lead } from "@/lib/shop";
import { exportLeads } from "@/lib/admin-utils";
import {
  LogOut,
  LockKeyhole,
  Package,
  MessagesSquare,
  Cloud,
  ShieldCheck,
  ArrowUpRight,
  Download,
} from "lucide-react";
import Products from "./products";
import "./admin.css";

const pages = {
  Products: Package,
  Enquiries: MessagesSquare,
  Storage: Cloud,
  Security: ShieldCheck,
};

type Data = { products: Product[]; leads: Lead[] };
type Challenge = { setup: boolean; salt: string };
export default function Admin() {
  const [data, setData] = useState<Data>(),
    [challenge, setChallenge] = useState<Challenge>(),
    [tab, setTab] = useState("Products");
  const [busy, working] = useState(false),
    [error, report] = useState(""),
    [msg, notify] = useState("");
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
      <LockKeyhole className="lock" />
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
      notify(
        "Storage settings saved. Upload a product photo to verify write access.",
      );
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
        <div className="authWindow">
          <div className="authAside">
            <Brand />
            <img src="/studio-sm.webp" alt="" />
          </div>
          <div className="authBody">
            {challenge ? auth : <p>Loading store…</p>}
            {feedback}
            <a className="textLink" href="/">
              Back to store
            </a>
          </div>
        </div>
      </main>
    );
  const { products, leads } = data;
  const newLeads = leads.filter((l) => l.status === "New").length;
  return (
    <main className="manager">
      <aside>
        <Brand />
        <div className="adminTabs" aria-label="Store management">
          {Object.entries(pages).map(([name, Icon]) => (
            <button
              key={name}
              disabled={busy}
              aria-label={name}
              aria-current={name === tab ? "page" : undefined}
              onClick={() => go(name)}
            >
              <Icon size={21} />
              {name}
              {name === "Enquiries" && newLeads > 0 && <b>{newLeads}</b>}
            </button>
          ))}
        </div>
        <div className="adminLinks">
          <a href="/" target="_blank" rel="noreferrer">
            View store <ArrowUpRight size={17} />
          </a>
          <button
            disabled={busy}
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
      </aside>
      <div className="workspace">
        {tab !== "Products" && tab !== "Enquiries" && <h1>{tab}</h1>}
        {tab === "Products"
          ? msg && (
              <div className="success" role="status">
                {msg}
              </div>
            )
          : feedback}
        {tab === "Security" ? (
          auth
        ) : tab === "Storage" ? (
          <form className="login" onSubmit={saveStorage} autoComplete="off">
            <h2>Product photo storage</h2>
            <p>
              Photos upload from the product editor. Only fill this form to
              change your storage provider or credentials. Saved keys stay
              hidden.
            </p>
            <label>
              S3 endpoint
              <input
                name="AWS_ENDPOINT_URL_S3"
                type="url"
                placeholder="https://s3.us-east-1.amazonaws.com"
                required
                maxLength={500}
              />
            </label>
            <label>
              Bucket name
              <input name="AWS_S3_BUCKET" required maxLength={63} />
            </label>
            <label>
              Signing region
              <input
                name="AWS_REGION"
                placeholder="us-east-1"
                required
                maxLength={63}
              />
            </label>
            <label>
              Access key ID
              <input name="AWS_ACCESS_KEY_ID" required maxLength={512} />
            </label>
            <label>
              Secret access key
              <input
                name="AWS_SECRET_ACCESS_KEY"
                type="password"
                autoComplete="new-password"
                required
                maxLength={512}
              />
            </label>
            <button className="btn" disabled={busy}>
              Check and save storage
            </button>
          </form>
        ) : tab === "Enquiries" ? (
          <>
            <div className="row between heading">
              <h1>Enquiries</h1>
              <button className="btn" onClick={() => exportLeads(leads)}>
                <Download size={17} /> Export CSV
              </button>
            </div>
            <p>
              {leads.length} recent requests · {newLeads} new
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
                  {d.business && d.business + " · "}
                  {d.city}, {d.state} ·{" "}
                  <a className="textLink" href={"tel:+91" + d.phone}>
                    {d.phone}
                  </a>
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
        ) : (
          <Products
            {...{ products, busy, error, run, refresh, notify }}
            clear={() => {
              notify("");
              report("");
            }}
          />
        )}
      </div>
    </main>
  );
}
