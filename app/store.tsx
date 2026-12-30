"use client";
import { useEffect, useState, useRef } from "react";
import {
  Languages,
  Search,
  ShoppingBag,
  ChevronDown,
  ArrowRight,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Menu,
  X,
  Plus,
  Trash2,
  Check,
  Printer,
  Copy,
  PackageOpen,
  SwatchBook,
  MessagesSquare,
  Box,
} from "lucide-react";
import {
  wa,
  phone,
  categories,
  collectionNotes,
  hindi,
  slugify,
  api,
  type Product,
} from "@/lib/shop";
import { Brand, WhatsApp } from "@/lib/brand";
type Cart = Record<string, number>;
export default function Store({
  list,
  path,
}: {
  list: Product[];
  path: string;
}) {
  const [hi, language] = useState(false),
    [slide, setSlide] = useState(0),
    [menu, setMenu] = useState(false),
    [drop, setDrop] = useState(false);
  const [q, setQ] = useState(""),
    [panel, show] = useState(""),
    [cart, setCart] = useState<Cart>({}),
    [ready, setReady] = useState(false);
  const [modalQuery, setModalQuery] = useState("");
  const [photo, setPhoto] = useState(0),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [sent, setSent] = useState(""),
    [copied, copy] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const t = (en: string, h: string) => (hi ? h : en);
  const cats = [...new Set([...categories, ...list.map((p) => p.category)])];
  const cat = cats.find((c) => path === "products/" + slugify(c));
  const label = (c: string) => (hi ? hindi[categories.indexOf(c)] || c : c);
  const item = list.find((p) => path === "product/" + p.slug);
  const home = !path;
  const catalogue = path === "products" || !!cat;
  const group = cat ? list.filter((p) => p.category === cat) : list;
  const cover = (c: string) => {
    const index = categories.indexOf(c);
    return index >= 0
      ? "/weave-" + index + ".webp"
      : list.find((p) => p.category === c)?.images[0];
  };
  const matchingCollections = cats.filter((c) =>
    (label(c) + " " + c)
      .toLowerCase()
      .includes(modalQuery.trim().toLowerCase()),
  );
  const entries = list.filter((p) => cart[p.id] && p.available);
  const matches = list.filter(
    (p) =>
      (panel === "search" || !cat || cat === p.category) &&
      [p.name, p.category, p.code, p.colours, p.material, label(p.category)]
        .join(" ")
        .toLowerCase()
        .includes((panel === "search" ? modalQuery : q).trim().toLowerCase()),
  );
  useEffect(() => {
    try {
      language(localStorage.lang === "hi");
      const data = JSON.parse(localStorage.basket || "{}");
      setCart(
        Object.fromEntries(
          list
            .filter(
              (p) =>
                p.available && Number.isInteger(data[p.id]) && data[p.id] > 0,
            )
            .map((p) => [p.id, Math.max(data[p.id], p.moq)]),
        ),
      );
    } catch {}
    setReady(true);
    if (location.hash === "#enquiry") show("quote");
  }, [list]);
  useEffect(() => {
    const close = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMenu(false);
        setDrop(false);
      }
    };
    document.addEventListener("keydown", close);
    return () => document.removeEventListener("keydown", close);
  }, []);
  useEffect(() => {
    if (!ready) return;
    document.documentElement.lang = hi ? "hi-IN" : "en-IN";
    try {
      localStorage.basket = JSON.stringify(cart);
      localStorage.lang = hi ? "hi" : "en";
    } catch {
      // The bag can still be used in memory when device storage is blocked.
    }
  }, [ready, cart, hi]);
  useEffect(() => {
    if (panel) dialog.current?.showModal();
    else dialog.current?.close();
    setError("");
  }, [panel]);
  function add(p: Product, open = true) {
    if (entries.length >= 24 && !cart[p.id]) {
      show("basket");
      return;
    }
    setCart({ ...cart, [p.id]: cart[p.id] || p.moq });
    if (open) show("basket");
  }
  function quote() {
    show("quote");
    setMenu(false);
  }
  function toggleLanguage() {
    language(!hi);
  }
  const links = [
    ["/", t("Home", "होम")],
    ["/products", t("Products", "उत्पाद")],
    ["/wholesale", t("Wholesale", "थोक")],
    ["/about", t("About Us", "हमारे बारे में")],
    ["/contact", t("Contact", "संपर्क")],
  ];
  const faq = [
    [
      t("What is the minimum order quantity?", "न्यूनतम ऑर्डर कितना है?"),
      t(
        "Minimum quantities vary by design. Each product page lists the minimum number of pieces for that item.",
        "हर डिज़ाइन की न्यूनतम मात्रा उसके पेज पर दी गई है।",
      ),
    ],
    [
      t(
        "Can I request different colours in one order?",
        "क्या अलग-अलग रंग ले सकते हैं?",
      ),
      t(
        "List the colours and quantities in your enquiry. We will confirm the available combinations on WhatsApp.",
        "पूछताछ में रंग और मात्रा लिखें। उपलब्ध रंगों की पुष्टि WhatsApp पर होगी।",
      ),
    ],
    [
      t("How do I check delivery charges?", "डिलीवरी शुल्क कितना है?"),
      t(
        "Share your city, PIN code and quantity so we can check shipping options and costs before you order.",
        "अपना शहर, पिन कोड और मात्रा भेजें। ऑर्डर से पहले किराया पता करें।",
      ),
    ],
    [
      t("Does an enquiry confirm an order?", "क्या पूछताछ से ऑर्डर पक्का होता है?"),
      t(
        "Your enquiry requests a quote. Confirm the final rate, packing, payment and dispatch details with us before placing an order.",
        "पूछताछ केवल भाव जानने के लिए है। ऑर्डर से पहले अंतिम दर, पैकिंग, भुगतान और डिलीवरी तय करें।",
      ),
    ],
  ];
  async function send(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const data = Object.fromEntries(new FormData(e.currentTarget));
      const result = await api("enquire", {
        ...data,
        consent: !!data.consent,
        items: entries.map((p) => ({ id: p.id, qty: cart[p.id] })),
      });
      setSent(result.url);
      setCart({});
      show("sent");
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }
  const contact = (
    <a className="btn outline" href={wa} target="_blank" rel="noreferrer">
      <WhatsApp />
      {t("Chat on WhatsApp", "WhatsApp पर बात करें")}
    </a>
  );
  const form = (
    <form onSubmit={send} className="fields">
      {entries.length > 0 && (
        <div className="full summary">
          {entries.map((p) => (
            <div key={p.id}>
              {p.name} × {cart[p.id]}
            </div>
          ))}
          <button
            type="button"
            className="textLink"
            onClick={() => show("basket")}
          >
            {t("Edit quantities", "मात्रा बदलें")}
          </button>
        </div>
      )}
      {["name", "phone", "business", "city", "state"].map((key, i) => (
        <label key={key} className={i === 2 ? "full" : ""}>
          {
            [
              t("Full name", "नाम"),
              t("Mobile number", "मोबाइल नंबर"),
              t("Shop or business (optional)", "दुकान का नाम (वैकल्पिक)"),
              t("City", "शहर"),
              t("State", "राज्य"),
            ][i]
          }
          <input
            name={key}
            maxLength={i === 1 ? 10 : 100}
            required={i !== 2}
            type={i === 1 ? "tel" : "text"}
            pattern={i === 1 ? "[6-9][0-9]{9}" : undefined}
            placeholder={i === 1 ? t("10 digits", "10 अंक") : ""}
          />
        </label>
      ))}
      <label className="full">
        {t("Products, colours or special requirements", "उत्पाद, रंग और मात्रा")}
        <textarea
          name="note"
          defaultValue={
            cat && !entries.length
              ? t("Please share wholesale prices for ", "थोक भाव बताएं – ") +
                label(cat) +
                ". "
              : ""
          }
          required={!entries.length}
          maxLength={500}
          placeholder={t("e.g. 100 red cotton gamchas", "जैसे 100 लाल सूती गमछे")}
        />
      </label>
      <label className="row full consent">
        <input name="consent" type="checkbox" required />
        <span>
          {t(
            "Faizan Textile may save these details and contact me about this quote.",
            "फ़ैज़ान टेक्सटाइल मेरी जानकारी सहेजकर इस पूछताछ के लिए मुझसे संपर्क कर सकता है।",
          )}{" "}
          <a href="/privacy" target="_blank">
            {t("Privacy", "गोपनीयता")}
          </a>
        </span>
      </label>
      {error && (
        <div role="alert" className="full error">
          {error}
        </div>
      )}
      <button className="btn full" disabled={busy}>
        <WhatsApp />
        {busy ? "…" : t("Save & continue to WhatsApp", "सेव करें और WhatsApp खोलें")}
      </button>
    </form>
  );
  function cards(items: Product[]) {
    return items.length ? (
      <div className="grid">
        {items.map((p) => (
          <article key={p.id} className="card">
            <a href={"/product/" + p.slug}>
              <img src={p.images[0]} alt={p.name} loading="lazy" />
              <small>
                {label(p.category)} · {p.code}
              </small>
              <h3>{p.name}</h3>
            </a>
            <div className="row between">
              <span>
                {p.available
                  ? p.price ||
                    t("Min. " + p.moq + " pieces", "न्यूनतम " + p.moq + " पीस")
                  : t("Out of stock", "स्टॉक में नहीं")}
              </span>
              {p.available && (
                <button
                  className="circle"
                  aria-label={"Add " + p.name}
                  disabled={!ready}
                  onClick={() => add(p)}
                >
                  {cart[p.id] ? <Check /> : <Plus />}
                </button>
              )}
            </div>
          </article>
        ))}
      </div>
    ) : (
      <div className="empty">
        <PackageOpen />
        <p>
          {t(
            "No matching products. Ask us for current designs and rates.",
            "उपलब्ध डिज़ाइन और दरें जानने के लिए संपर्क करें।",
          )}
        </p>
        <button className="btn" onClick={quote}>
          {t("Request a quote", "भाव पूछें")}
        </button>
      </div>
    );
  }
  const browse = (
    <a className="btn" href="/products">
      {t("Explore Products", "उत्पाद देखें")} <ArrowRight size={18} />
    </a>
  );
  const enquiry = (
    <button className="btn outline" onClick={quote}>
      <WhatsApp />
      {t("Bulk Enquiry", "थोक पूछताछ")}
    </button>
  );
  const steps = (
    <section className="section wrap" id="how">
      <div className="eyebrow">{t("Wholesale orders", "थोक ऑर्डर")}</div>
      <h2>{t("How to order", "ऑर्डर कैसे करें")}</h2>
      <div className="steps">
        {[SwatchBook, MessagesSquare, Box].map((Icon, i) => (
          <div key={i}>
            <Icon />
            <h3>
              {
                [
                  t("Choose your textiles", "उत्पाद चुनें"),
                  t("Request a quote", "भाव पूछें"),
                  t("Confirm your order", "ऑर्डर पक्का करें"),
                ][i]
              }
            </h3>
            <p>
              {
                [
                  t(
                    "Add designs to your enquiry bag and choose a quantity for each.",
                    "बैग में डिज़ाइन जोड़ें और मात्रा चुनें।",
                  ),
                  t(
                    "Share your shop details and send your list on WhatsApp.",
                    "दुकान की जानकारी और सूची WhatsApp पर भेजें।",
                  ),
                  t(
                    "Agree on colours, rates, packing and delivery directly with our team.",
                    "हमसे रंग, भाव, पैकिंग और डिलीवरी तय करें।",
                  ),
                ][i]
              }
            </p>
          </div>
        ))}
      </div>
    </section>
  );
  const slides = [
    [
      "Fine textiles,",
      "woven with care.",
      "बढ़िया कपड़े,",
      "हर बुनाई में अपनापन।",
      "Source gamchas, towels, lungis and stoles in bulk for your shop or business.",
      "अपनी दुकान के लिए गमछे, तौलिए, लुंगी और स्टोल थोक भाव पर देखें।",
      "/collection.webp",
    ],
    [
      "Everyday checks,",
      "timeless colour.",
      "देसी गमछे,",
      "खूबसूरत रंग।",
      "Explore checked gamchas and ask us about mixed colour bundles for your shop.",
      "चेकदार गमछे देखें और अलग-अलग रंगों के बंडल के बारे में पूछें।",
      "/weave-0.webp",
    ],
    [
      "Soft textures,",
      "natural tones.",
      "मुलायम तौलिए,",
      "सुकून भरे रंग।",
      "Choose towels for your store and request rates by size and quantity.",
      "अपनी दुकान के लिए तौलिए चुनें और साइज़ के अनुसार भाव पूछें।",
      "/weave-1.webp",
    ],
  ];
  const s = slides[slide];
  const collections = (
    <div className="grid collections">
      {cats.map((c) => (
        <a className="category" key={c} href={"/products/" + slugify(c)}>
          <img src={cover(c)} alt="" loading="lazy" />
          <span>{label(c)}</span>
          <ArrowUpRight aria-hidden />
        </a>
      ))}
    </div>
  );
  const AboutHeading = home ? "h2" : "h1";
  return (
    <>
      <header>
        <div className="wrap bar row between">
          <Brand />
          <nav aria-label="Main" className={menu ? "open" : ""}>
            {links.map(([url, title], i) => (
              <div className="navitem row" key={url}>
                <a
                  className={
                    url === "/" + path || (i === 1 && (catalogue || item))
                      ? "active"
                      : ""
                  }
                  href={url}
                >
                  {title}
                </a>
                {i === 1 && (
                  <>
                    <button
                      aria-label="Categories"
                      aria-expanded={drop}
                      onClick={() => setDrop(!drop)}
                    >
                      <ChevronDown size={15} />
                    </button>
                    {drop && (
                      <div className="dropdown">
                        {cats.map((c) => (
                          <a key={c} href={"/products/" + slugify(c)}>
                            {label(c)}
                          </a>
                        ))}
                      </div>
                    )}
                  </>
                )}
              </div>
            ))}
          </nav>
          <div className="row actions">
            <button className="language" onClick={toggleLanguage}>
              <Languages size={18} /> {hi ? "English" : "हिन्दी"}
            </button>
            <button
              aria-label="Search"
              onClick={() => {
                setModalQuery("");
                show("search");
              }}
            >
              <Search />
            </button>
            <button
              className="bag"
              aria-label="Enquiry bag"
              onClick={() => show("basket")}
            >
              <ShoppingBag />
              {entries.length > 0 && <b>{entries.length}</b>}
            </button>
            <a className="btn" href={wa} target="_blank" rel="noreferrer">
              <WhatsApp />
              WhatsApp
            </a>
            <button
              className="mobile"
              aria-label="Menu"
              aria-expanded={menu}
              onClick={() => setMenu(!menu)}
            >
              {menu ? <X /> : <Menu />}
            </button>
          </div>
        </div>
      </header>
      <main
        onClick={() => {
          setDrop(false);
          setMenu(false);
        }}
      >
        {(cat || item) && (
          <div className="wrap crumbs">
            <a href="/">{t("Home", "होम")}</a>
            <ChevronRight size={13} />
            <a href="/products">{t("Products", "उत्पाद")}</a>
            <ChevronRight size={13} />
            {item ? (
              <a href={"/products/" + slugify(item.category)}>
                {label(item.category)}
              </a>
            ) : (
              cat && label(cat)
            )}
          </div>
        )}
        {home && (
          <>
            <section
              className={"hero scene" + slide}
              aria-label={t("Textile highlights", "चुनिंदा कपड़े")}
            >
              <picture key={slide}>
                {slide === 0 && (
                  <source
                    media="(max-width: 700px)"
                    srcSet="/collection-mobile.webp"
                  />
                )}
                <img
                  className="heroimg"
                  src={s[6]}
                  alt={
                    [
                      "Indigo floral borders, natural tassels and rust checked fabric on a wooden loom",
                      "Red checked gamcha",
                      "Sage and ivory towels",
                    ][slide]
                  }
                  fetchPriority="high"
                />
              </picture>
              <div className="wrap herobody">
                <div className="eyebrow">
                  {t("Wholesale textiles", "थोक कपड़ा आपूर्तिकर्ता")}
                </div>
                <h1>
                  {t(s[0], s[2])}
                  <br />
                  <em>{t(s[1], s[3])}</em>
                </h1>
                <p>{t(s[4], s[5])}</p>
                <div className="row buttons">
                  {slide ? (
                    <a
                      className="btn"
                      href={"/products/" + slugify(categories[slide - 1])}
                    >
                      {label(categories[slide - 1])}
                      <ArrowRight />
                    </a>
                  ) : (
                    browse
                  )}
                  {enquiry}
                </div>
                <div className="slidebar row between">
                  <div className="dots row">
                    {slides.map((_, i) => (
                      <button
                        key={i}
                        aria-label={"Slide " + (i + 1)}
                        aria-current={slide === i}
                        onClick={() => setSlide(i)}
                      />
                    ))}
                  </div>
                  <div className="row">
                    <button
                      className="circle"
                      aria-label="Previous slide"
                      onClick={() => setSlide((slide + 2) % 3)}
                    >
                      <ChevronLeft />
                    </button>
                    <button
                      className="circle"
                      aria-label="Next slide"
                      onClick={() => setSlide((slide + 1) % 3)}
                    >
                      <ChevronRight />
                    </button>
                  </div>
                </div>
              </div>
            </section>
            <section className="wrap section categories">
              <div className="row between heading">
                <h2>{t("Our collections", "श्रेणी के अनुसार देखें")}</h2>
                <a href="/products" className="row textLink">
                  {t("View all products", "सभी उत्पाद")}{" "}
                  <ArrowUpRight size={18} />
                </a>
              </div>
              {collections}
            </section>
            {list.length > 0 && (
              <section className="wrap section topLine">
                <div className="eyebrow">{t("The catalogue", "कैटलॉग")}</div>
                <h2>{t("Featured products", "चुनिंदा उत्पाद")}</h2>
                {cards(
                  [...list]
                    .sort((a, b) => Number(b.featured) - Number(a.featured))
                    .slice(0, 4),
                )}
              </section>
            )}
          </>
        )}
        {catalogue && (
          <section className="wrap section catalogue">
            <div className="eyebrow">
              {t("Wholesale collection", "थोक संग्रह")}
            </div>
            <div className="row between heading">
              <h1>{cat ? label(cat) : t("All products", "सभी उत्पाद")}</h1>
              {group.length > 0 && (
                <button className="row textLink" onClick={() => window.print()}>
                  <Printer size={18} />
                  {t("Print / PDF", "प्रिंट / PDF")}
                </button>
              )}
            </div>
            {cat && group.length > 0 && collectionNotes[cat] && (
              <p>{t(...collectionNotes[cat])}</p>
            )}
            {list.length > 0 && (
              <div className="filters row">
                <a className={!cat ? "selected" : ""} href="/products">
                  {t("All", "सभी")}
                </a>
                {cats.map((c) => (
                  <a
                    className={cat === c ? "selected" : ""}
                    key={c}
                    href={"/products/" + slugify(c)}
                  >
                    {label(c)}
                  </a>
                ))}
                {group.length > 0 && (
                  <input
                    type="search"
                    aria-label={t("Search catalogue", "कैटलॉग खोजें")}
                    placeholder={t(
                      "Search by name, fabric or code",
                      "उत्पाद खोजें",
                    )}
                    value={q}
                    onChange={(e) => setQ(e.target.value)}
                  />
                )}
              </div>
            )}
            {group.length > 0 ? (
              cards(matches)
            ) : cat ? (
              <div className="duo preview">
                <img className="about" src={cover(cat)} alt={label(cat)} />
                <div>
                  <h2>{t("Request current designs", "नए डिज़ाइन मंगाएं")}</h2>
                  {collectionNotes[cat] && <p>{t(...collectionNotes[cat])}</p>}
                  <button className="btn" onClick={quote}>
                    <WhatsApp />
                    {t("Ask for designs & prices", "डिज़ाइन और भाव पूछें")}
                  </button>
                </div>
              </div>
            ) : (
              collections
            )}
          </section>
        )}
        {item && (
          <section className="wrap section duo">
            <div>
              <img
                className="detail"
                alt={item.name}
                src={item.images[photo]}
              />
              <div className="row thumbs">
                {item.images.map((img, i) => (
                  <button key={img} onClick={() => setPhoto(i)}>
                    <img src={img} alt={item.name + " " + (i + 1)} />
                  </button>
                ))}
              </div>
            </div>
            <div>
              <a
                className="eyebrow"
                href={"/products/" + slugify(item.category)}
              >
                {label(item.category)}
              </a>
              <h1>{item.name}</h1>
              <p>{item.description}</p>
              <dl>
                {[
                  [t("Product code", "कोड"), item.code],
                  [t("Material", "कपड़ा"), item.material],
                  [t("Colours", "रंग"), item.colours],
                  [t("Size", "साइज़"), item.size],
                  [t("Packaging", "पैकिंग"), item.pack],
                  [
                    t("Minimum order", "न्यूनतम ऑर्डर"),
                    item.moq + t(" pieces", " पीस"),
                  ],
                  [
                    t("Wholesale price", "थोक भाव"),
                    item.price || t("On request", "पूछताछ पर"),
                  ],
                ].map(([k, v]) =>
                  v ? (
                    <div key={k} className="row between">
                      <dt>{k}</dt>
                      <dd>{v}</dd>
                    </div>
                  ) : null,
                )}
              </dl>
              {item.available ? (
                <div className="buttons row">
                  <button
                    className="btn"
                    disabled={!ready}
                    onClick={() => {
                      if (entries.length >= 24 && !cart[item.id])
                        return show("basket");
                      add(item, false);
                      quote();
                    }}
                  >
                    <WhatsApp />
                    {t("Get wholesale price", "थोक भाव पूछें")}
                  </button>
                  <button
                    className="btn outline"
                    disabled={!ready}
                    onClick={() => add(item)}
                  >
                    <ShoppingBag />
                    {t("Add to bag", "बैग में जोड़ें")}
                  </button>
                </div>
              ) : (
                <p>{t("Out of stock", "स्टॉक में नहीं")}</p>
              )}
              <button
                className="row textLink share"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(location.href);
                    copy(true);
                  } catch {
                    window.prompt("Product URL", location.href);
                  }
                }}
              >
                <Copy size={16} />
                {copied
                  ? t("Link copied", "लिंक कॉपी हुआ")
                  : t("Copy product link", "लिंक कॉपी करें")}
              </button>
            </div>
          </section>
        )}
        {path === "wholesale" && (
          <section className="wrap section duo">
            <div>
              <div className="eyebrow">Faizan Textile</div>
              <h1>{t("Wholesale enquiry", "थोक पूछताछ")}</h1>
              <p>
                {t(
                  "Send your requirements for a quote. You can also choose products and quantities from our catalogue.",
                  "अपनी ज़रूरतें भेजें या कैटलॉग में उत्पाद और मात्रा चुनें।",
                )}
              </p>
              {browse}
            </div>
            {panel === "sent" ? null : form}
          </section>
        )}
        {(home || path === "about") && (
          <section className="soft">
            <div className="wrap section duo">
              <img
                className="about"
                src="/hero.webp"
                loading="lazy"
                alt="Woven cotton textiles"
              />
              <div>
                <div className="eyebrow">{t("About us", "हमारे बारे में")}</div>
                <AboutHeading>Faizan Textile</AboutHeading>
                <p>
                  {t(
                    "We supply gamchas, towels, lungis and stoles to retailers and wholesale buyers. Choose the designs that suit your customers and talk to us directly about colours, pack sizes and prices.",
                    "हम दुकानदारों और थोक ग्राहकों को गमछे, तौलिए, लुंगी और स्टोल की आपूर्ति करते हैं। डिज़ाइन चुनें और रंग, पैकिंग व भाव के लिए सीधे बात करें।",
                  )}
                </p>
                {contact}
              </div>
            </div>
          </section>
        )}
        {(home || path === "wholesale" || path === "about") && steps}
        {path === "contact" && (
          <section className="wrap section duo">
            <div>
              <h1>{t("Contact Faizan Textile", "फ़ैज़ान टेक्सटाइल से संपर्क करें")}</h1>
              <p>
                {t(
                  "For prices and delivery estimates, share your product, quantity and delivery PIN code.",
                  "भाव और डिलीवरी की जानकारी के लिए उत्पाद, मात्रा और पिन कोड बताएं।",
                )}
              </p>
              <div className="buttons row">
                <a className="btn" href={"tel:+" + phone}>
                  +91 79855 63189
                </a>
                {contact}
              </div>
            </div>
            <img
              className="about"
              src="/hero.webp"
              alt="Checked and striped textiles"
            />
          </section>
        )}
        {(home || path === "contact" || path === "wholesale") && (
          <section className="wrap section topLine duo">
            <div>
              <div className="eyebrow">{t("Buyer support", "सहायता")}</div>
              <h2>{t("Common questions", "अक्सर पूछे गए सवाल")}</h2>
            </div>
            <div>
              {faq.map(([question, a]) => (
                <details key={question}>
                  <summary>{question}</summary>
                  <p>{a}</p>
                </details>
              ))}
            </div>
          </section>
        )}
        {path === "privacy" && (
          <section className="wrap section prose">
            <h1>Privacy policy</h1>
            <p>
              We store the contact details, product selections and notes you
              submit to respond to wholesale enquiries. Our hosting provider is
              Cloudflare. We use temporary network identifiers to limit abuse.
              The enquiry bag and language preference are stored on your device.
              WhatsApp receives the prepared text when you open the chat. Review
              it before sending.
            </p>
            <p>
              Contact +91 7985563189 for access, corrections or deletion. Please
              do not submit payment credentials or sensitive documents.
            </p>
          </section>
        )}
        {path === "terms" && (
          <section className="wrap section prose">
            <h1>Wholesale terms</h1>
            <p>
              Images illustrate the collection. Confirm current colours, stock,
              quantity, pricing, freight, payment and return terms with Faizan
              Textile before ordering. Submitting an enquiry does not create a
              binding purchase or collect payment.
            </p>
          </section>
        )}
        {path !== "contact" && (
          <section className="soft">
            <div className="wrap section row between call">
              <div>
                <div className="eyebrow">{t("Contact us", "संपर्क करें")}</div>
                <h2>{t("Looking for bulk pricing?", "थोक भाव जानना है?")}</h2>
                <a href={"tel:+" + phone}>+91 79855 63189</a>
              </div>
              <div className="row buttons">
                <button className="btn" onClick={quote}>
                  {t("Request a quote", "भाव पूछें")} <ArrowRight size={18} />
                </button>
                {contact}
              </div>
            </div>
          </section>
        )}
      </main>
      <footer>
        <div className="wrap">
          <div className="row between">
            <Brand />
            <div className="row">
              {links.slice(1).map(([url, text]) => (
                <a key={url} href={url}>
                  {text}
                </a>
              ))}
            </div>
          </div>
          <div className="row between legal">
            <span>© Faizan Textile</span>
            <div className="row">
              <a href="/privacy">Privacy</a>
              <a href="/terms">Terms</a>
              <a href="/admin">Admin</a>
            </div>
          </div>
        </div>
      </footer>
      <dialog
        ref={dialog}
        onCancel={() => show("")}
        onClick={(e) => {
          if (e.target === dialog.current) show("");
        }}
      >
        <div className="modal">
          <div className="row between">
            <h3>
              {
                {
                  basket: t("Enquiry bag", "पूछताछ बैग"),
                  search: t("Search products", "उत्पाद खोजें"),
                  quote: t("Wholesale enquiry", "थोक पूछताछ"),
                  sent: t("Enquiry saved", "पूछताछ सेव हुई"),
                }[panel]
              }
            </h3>
            <button aria-label="Close" onClick={() => show("")}>
              <X />
            </button>
          </div>
          {panel === "search" && (
            <>
              <input
                autoFocus
                type="search"
                value={modalQuery}
                onChange={(e) => setModalQuery(e.target.value)}
                placeholder={t("Search by name, fabric or code", "उत्पाद खोजें")}
              />
              {matches.map((p) => (
                <a key={p.id} href={"/product/" + p.slug} className="row line">
                  <img src={p.images[0]} alt="" />
                  <span>
                    {p.name}
                    <small>{p.code}</small>
                  </span>
                  <ArrowUpRight />
                </a>
              ))}
              {matches.length === 0 &&
                (matchingCollections.length === 0 ? (
                  <p>{t("No matches", "कोई उत्पाद नहीं मिला")}</p>
                ) : (
                  matchingCollections.map((c) => (
                    <a
                      className="row line"
                      key={c}
                      href={"/products/" + slugify(c)}
                    >
                      <img src={cover(c)} alt="" />
                      <span>{label(c)}</span>
                      <ArrowUpRight />
                    </a>
                  ))
                ))}
            </>
          )}
          {panel === "basket" &&
            (entries.length ? (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  quote();
                }}
              >
                {entries.length >= 24 && <p>Maximum 24 designs per enquiry.</p>}
                {entries.map((p) => (
                  <div key={p.id} className="line row">
                    <img src={p.images[0]} alt="" />
                    <span>
                      {p.name}
                      <small>Min. {p.moq} pcs</small>
                    </span>
                    <input
                      aria-label={"Quantity " + p.name}
                      type="number"
                      min={p.moq}
                      max={999999}
                      required
                      defaultValue={cart[p.id]}
                      onChange={(e) =>
                        setCart({
                          ...cart,
                          [p.id]: Math.max(p.moq, +e.target.value),
                        })
                      }
                    />
                    <button
                      type="button"
                      aria-label="Remove"
                      onClick={() => setCart({ ...cart, [p.id]: 0 })}
                    >
                      <Trash2 size={18} />
                    </button>
                  </div>
                ))}
                <button className="btn">
                  {t("Continue to enquiry", "आगे बढ़ें")}
                  <ArrowRight />
                </button>{" "}
                <a className="textLink" href="/products">
                  {t("Add more", "और जोड़ें")}
                </a>
              </form>
            ) : (
              <>
                <p>{t("Your enquiry bag is empty.", "आपका बैग खाली है।")}</p>
                {browse}
              </>
            ))}
          {panel === "quote" && form}
          {panel === "sent" && (
            <>
              <p>
                {t(
                  "Your request is saved. Open WhatsApp, check the details and tap Send to start the conversation.",
                  "आपकी जानकारी सेव हुई। WhatsApp खोलें और संदेश भेजें।",
                )}
              </p>
              <a className="btn" href={sent} target="_blank" rel="noreferrer">
                <WhatsApp />
                {t("Open WhatsApp", "WhatsApp खोलें")}
              </a>
            </>
          )}
        </div>
      </dialog>
    </>
  );
}
