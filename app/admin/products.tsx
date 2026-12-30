import { useState, useEffect } from "react";
import {
  ArrowLeft,
  ArrowUpRight,
  CircleCheck,
  ImagePlus,
  PackageOpen,
  Pencil,
  Plus,
  Search,
  X,
} from "lucide-react";
import { api, categories, categoryName, slugify, type Product } from "@/lib/shop";
import { compress } from "@/lib/admin-utils";

function newProduct(): Product {
  const id = crypto.randomUUID();
  return {
    id,
    slug: "",
    name: "",
    category: "",
    code: "FT-" + id.slice(0, 8).toUpperCase(),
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
}
type Props = {
  products: Product[];
  busy: boolean;
  error: string;
  run: (fn: () => Promise<void>) => Promise<void>;
  refresh: () => Promise<void>;
  notify: (s: string) => void;
  clear: () => void;
};
export default function Products({
  products,
  busy,
  error,
  run,
  refresh,
  notify,
  clear,
}: Props) {
  const [product, edit] = useState<Product>();
  const [filter, select] = useState("All");
  const [q, query] = useState("");
  const [custom, setCustom] = useState(false);
  const [upload, setUpload] = useState("");
  const [dirty, setDirty] = useState(false);
  const [more, setMore] = useState(false);
  const p = product;
  const cats = Array.from(
    new Set([...categories, ...products.map((i) => i.category)]),
  );
  const existing = products.some((i) => i.id === p?.id);
  useEffect(() => {
    if (!dirty && !upload) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = true;
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty, upload]);
  function start(item?: Product) {
    clear();
    setCustom(false);
    setDirty(false);
    setMore(false);
    edit(item);
    window.scrollTo(0, 0);
  }
  function update(changes: Partial<Product>) {
    setDirty(true);
    edit((old) => (old ? { ...old, ...changes } : old));
  }
  function save(item: Product) {
    run(async () => {
      if (!item.images.length)
        throw Error("Add at least one photo before saving.");
      if (!item.name.trim()) throw Error("Enter a product name.");
      if (!slugify(item.category))
        throw Error("Enter a category in English so buyers can open its link.");
      const category = categoryName(item.category);
      const same = cats.find((c) => slugify(c) === slugify(category));
      const code =
        item.code.trim() || "FT-" + item.id.slice(0, 8).toUpperCase();
      if (products.some((i) => i.id !== item.id && i.code === code)) {
        if (p) setMore(true);
        throw Error(
          "That code is already in use. Choose a different product code under More details.",
        );
      }
      const slug = item.slug || slugify(item.name + "-" + item.id.slice(0, 8));
      await api("save", { ...item, category: same || category, code, slug });
      await refresh();
      if (p) {
        start();
        select("All");
        query("");
      }
      notify(
        item.name +
          " · " +
          (item.published ? "Live on your store" : "Saved as a private draft"),
      );
    });
  }
  if (p) {
    return (
      <form
        className="productEditor"
        onSubmit={(e) => {
          e.preventDefault();
          const action = (e.nativeEvent as SubmitEvent).submitter?.getAttribute(
            "value",
          );
          save({ ...p, published: action ? action === "live" : p.published });
        }}
      >
        <div className="editTop row">
          <button
            type="button"
            aria-label="Back to products"
            className="circle"
            disabled={busy}
            onClick={() => {
              if (!dirty || confirm("Discard unsaved changes?")) start();
            }}
          >
            <ArrowLeft size={20} />
          </button>
          <h1>{existing ? "Edit product" : "Add product"}</h1>
        </div>
        <fieldset disabled={busy}>
          <div className="panel photos">
            <div className="row between">
              <h2>Product photos</h2>
              <small>{p.images.length} / 6</small>
            </div>
            {p.images.length > 0 && (
              <div className="photoGrid">
                {p.images.map((url, i) => (
                  <div key={url}>
                    <img src={url} alt={"Photo " + (i + 1)} />
                    <button
                      type="button"
                      className="removePhoto"
                      aria-label={"Remove photo " + (i + 1)}
                      onClick={() =>
                        update({ images: p.images.filter((_, j) => i !== j) })
                      }
                    >
                      <X size={17} />
                    </button>
                    {i === 0 ? (
                      <strong>
                        <CircleCheck size={14} /> Cover
                      </strong>
                    ) : (
                      <button
                        type="button"
                        className="textLink"
                        onClick={() =>
                          update({
                            images: [url, ...p.images.filter((u) => u !== url)],
                          })
                        }
                      >
                        Make cover
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
            {p.images.length < 6 && (
              <label className="dropZone">
                <ImagePlus size={25} />
                <span>{upload || "Add photos"}</span>
                <small>JPG, PNG or WebP · Up to 16 MB each</small>
                <input
                  type="file"
                  aria-label="Add photos"
                  multiple
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(e) => {
                    const files = Array.from(e.target.files || []);
                    e.target.value = "";
                    run(async () => {
                      if (p.images.length + files.length > 6)
                        throw Error(
                          "Choose up to " +
                            (6 - p.images.length) +
                            " more photos.",
                        );
                      const images = [...p.images];
                      try {
                        for (const [i, file] of files.entries()) {
                          setUpload(
                            "Uploading " +
                              (i + 1) +
                              " of " +
                              files.length +
                              "…",
                          );
                          images.push(
                            (await api("upload", await compress(file))).url,
                          );
                          update({ images: [...images] });
                        }
                      } finally {
                        setUpload("");
                      }
                    });
                  }}
                />
              </label>
            )}
          </div>
          <div className="panel basics">
            <h2>Product details</h2>
            <label>
              Product name
              <input
                name="name"
                value={p.name}
                placeholder="e.g. Indigo check gamcha"
                required
                maxLength={100}
                onChange={(e) => update({ name: e.target.value })}
              />
            </label>
            <div>
              <div className="row between">
                <label htmlFor="productCategory">Category</label>
                {!custom && (
                  <button
                    type="button"
                    className="row textLink"
                    style={{ minHeight: 40 }}
                    onClick={() => {
                      setCustom(true);
                      update({ category: "" });
                    }}
                  >
                    <Plus size={17} /> New category
                  </button>
                )}
              </div>
              <select
                id="productCategory"
                name="category"
                aria-label="Category"
                value={custom ? "+" : p.category}
                required
                onChange={(e) => {
                  const value = e.target.value;
                  setCustom(value === "+");
                  update({ category: value === "+" ? "" : value });
                }}
              >
                <option disabled value="">
                  Choose a category
                </option>
                {cats.map((c) => (
                  <option key={c}>{c}</option>
                ))}
                <option value="+">+ New category</option>
              </select>
            </div>
            {custom && (
              <label>
                New category (English)
                <input
                  autoFocus
                  name="newCategory"
                  value={p.category}
                  required
                  maxLength={100}
                  onChange={(e) => update({ category: e.target.value })}
                />
              </label>
            )}
            <div className="priceFields">
              <label>
                Price (optional)
                <input
                  name="price"
                  placeholder="₹80 per piece"
                  maxLength={100}
                  value={p.price}
                  onChange={(e) => update({ price: e.target.value })}
                />
              </label>
              <label>
                Min. pieces
                <input
                  name="moq"
                  type="number"
                  inputMode="numeric"
                  required
                  min={1}
                  max={999999}
                  value={p.moq || ""}
                  onChange={(e) => update({ moq: Number(e.target.value) })}
                />
              </label>
            </div>
            <small>Leave the price blank to take enquiries for a quote.</small>
            <details
              open={more}
              onToggle={(e) => setMore(e.currentTarget.open)}
            >
              <summary>More details</summary>
              <div className="fields">
                {(["material", "size", "colours", "pack", "code"] as const).map(
                  (k, i) => (
                    <label key={k}>
                      {
                        [
                          "Material",
                          "Size",
                          "Colours",
                          "Packing",
                          "Product code (automatic)",
                        ][i]
                      }
                      <input
                        name={k}
                        value={p[k]}
                        maxLength={100}
                        onChange={(e) => update({ [k]: e.target.value })}
                      />
                    </label>
                  ),
                )}
                <label className="full">
                  Description
                  <textarea
                    name="description"
                    value={p.description}
                    maxLength={2000}
                    onChange={(e) => update({ description: e.target.value })}
                  />
                </label>
              </div>
            </details>
          </div>
          <div className="panel switches">
            {(["available", "featured"] as const).map((k) => (
              <label key={k} className="row between">
                <span>
                  {k === "available" ? "In stock" : "Feature on homepage"}
                  <small>
                    {k === "available"
                      ? "Buyers can add this to their bag."
                      : "Prioritise this in featured products."}
                  </small>
                </span>
                <input
                  type="checkbox"
                  aria-label={
                    k === "available" ? "In stock" : "Feature on homepage"
                  }
                  checked={p[k]}
                  onChange={(e) => update({ [k]: e.target.checked })}
                />
              </label>
            ))}
          </div>
        </fieldset>
        <div className="saveBar">
          {error && (
            <div role="alert" className="error">
              {error}
            </div>
          )}
          <div className="row between">
            <small>
              {p.published
                ? "Live on your store"
                : "Only published products are visible to buyers."}
            </small>
            <div className="row">
              {!p.published && (
                <button
                  disabled={busy}
                  className="btn outline"
                  type="submit"
                  value="draft"
                >
                  Save draft
                </button>
              )}
              <button
                disabled={busy}
                className="btn"
                type="submit"
                value="live"
              >
                {upload ||
                  (busy ? "Saving…" : p.published ? "Save changes" : "Publish")}
              </button>
            </div>
          </div>
        </div>
      </form>
    );
  }
  const views: Record<string, Product[]> = {
    All: products,
    Live: products.filter((i) => i.published),
    Drafts: products.filter((i) => !i.published),
    "Out of stock": products.filter((i) => !i.available),
  };
  const matches = views[filter].filter((i) =>
    [i.name, i.code, i.category]
      .join(" ")
      .toLowerCase()
      .includes(q.trim().toLowerCase()),
  );
  return (
    <>
      <div className="row between heading">
        <h1>Products</h1>
        <button
          className="btn"
          disabled={busy}
          onClick={() => start(newProduct())}
        >
          <Plus size={19} />
          Add product
        </button>
      </div>
      {error && (
        <div role="alert" className="error">
          {error}
        </div>
      )}
      <div className="inventoryTools">
        <div className="viewTabs">
          {Object.entries(views).map(([name, items]) => (
            <button
              key={name}
              aria-pressed={name === filter}
              onClick={() => select(name)}
            >
              {name} <span>{items.length}</span>
            </button>
          ))}
        </div>
        <label className="findProduct">
          <Search size={18} />
          <input
            type="search"
            aria-label="Search products"
            placeholder="Search name, category or code"
            value={q}
            onChange={(e) => query(e.target.value)}
          />
        </label>
      </div>
      {!matches.length && (
        <div className="panel blank">
          <PackageOpen size={44} />
          <h2>
            {!products.length ? "Add your first product" : "No products found"}
          </h2>
          {products.length ? (
            <button
              className="textLink"
              onClick={() => {
                query("");
                select("All");
              }}
            >
              Clear filters
            </button>
          ) : (
            <p>
              Start with a photo, a name and a category. Save a private draft or
              publish it to your store.
            </p>
          )}
        </div>
      )}
      <div className="inventory">
        {matches.map((i) => (
          <article key={i.id} className="inventoryItem panel">
            <img src={i.images[0]} loading="lazy" alt="" />
            <div className="itemInfo">
              <div className="row">
                <span className={i.published ? "live" : "draft"}>
                  {i.published ? "Live" : "Draft"}
                </span>
                {!i.available && <span className="out">Out of stock</span>}
              </div>
              <h3>{i.name}</h3>
              <small>
                {i.category} · {i.code}
              </small>
            </div>
            <div className="itemActions row">
              {i.published && (
                <a href={"/product/" + i.slug} target="_blank" rel="noreferrer">
                  View <ArrowUpRight size={16} />
                </a>
              )}
              <button
                disabled={busy}
                onClick={() => save({ ...i, published: !i.published })}
              >
                {i.published ? "Unpublish" : "Publish"}
              </button>
              <button
                className="editButton"
                disabled={busy}
                onClick={() => start(i)}
              >
                <Pencil size={16} /> Edit
              </button>
            </div>
          </article>
        ))}
      </div>
    </>
  );
}
