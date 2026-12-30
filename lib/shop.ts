export const phone = "917985563189";
export const wa = "https://wa.me/" + phone;
export const categories = ["Gamcha", "Towels", "Lungi", "Ryan Stole"];
export const hindi = ["गमछा", "तौलिया", "लुंगी", "रायन स्टोल"];
export const slugify = (s: string) =>
  s
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
export function categoryName(value: string) {
  return ["sayn-stole", "syan-stole", "ryan-stole"].includes(slugify(value))
    ? "Ryan Stole"
    : value.trim();
}
export const states = [
  "New",
  "Contacted",
  "Quoted",
  "Negotiating",
  "Confirmed",
  "Completed",
  "Closed",
] as const;
export type Product = {
  id: string;
  slug: string;
  code: string;
  name: string;
  category: string;
  images: string[];
  material: string;
  colours: string;
  size: string;
  description: string;
  moq: number;
  pack: string;
  price: string;
  published: boolean;
  featured: boolean;
  available: boolean;
};
export type Details = {
  name: string;
  business: string;
  phone: string;
  city: string;
  state: string;
  note: string;
  items: { code: string; name: string; qty: number }[];
};
export type Lead = {
  id: string;
  created: number;
  status: string;
  details: Details;
};
export async function api(action: string, data: unknown = {}) {
  const file = data instanceof Blob;
  const r = await fetch("/api/" + action, {
    method: "POST",
    headers: {
      "X-Shop": "ft",
      "Content-Type": file ? data.type : "application/json",
    },
    body: file ? data : JSON.stringify(data),
  });
  const result = await r.json().catch(() => ({ error: "Service unavailable" }));
  if (!r.ok) throw Error(result.error || "Please try again");
  return result;
}
export async function derive(password: string, salt: string) {
  const bytes = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    bytes.encode(password),
    "PBKDF2",
    false,
    ["deriveBits"],
  );
  const hash = await crypto.subtle.deriveBits(
    {
      name: "PBKDF2",
      salt: bytes.encode(salt),
      iterations: 600000,
      hash: "SHA-256",
    },
    key,
    256,
  );
  return Array.from(new Uint8Array(hash), (n) =>
    n.toString(16).padStart(2, "0"),
  ).join("");
}

export const collectionNotes: Record<string, [string, string]> = {
  Gamcha: [
    "Explore checked gamchas with striped borders and fringed edges. Ask about fabric weight, sizes and mixed-colour bundles for your shop.",
    "चेकदार गमछों में धारीदार किनारे और झालर के विकल्प देखें। कपड़े का वज़न, साइज़ और अलग-अलग रंगों के बंडल के बारे में पूछें।",
  ],
  Towels: [
    "Compare towels by size, texture and absorbency. Tell us your preferred weight and colours for a bulk quote.",
    "साइज़, बनावट और सोखने की क्षमता के अनुसार तौलिए चुनें। थोक भाव के लिए पसंद का वज़न और रंग बताएं।",
  ],
  Lungi: [
    "Browse lungis in classic checks and stripes. Ask about available lengths, colour combinations and pack sizes before ordering.",
    "चेक और धारीदार लुंगी देखें। ऑर्डर से पहले लंबाई, रंगों के मेल और पैकिंग के बारे में पूछें।",
  ],
  "Ryan Stole": [
    "Explore printed stoles with detailed borders and tassels. Share the prints, lengths and colour mix you need for wholesale pricing.",
    "बारीक किनारी और झालर वाले प्रिंटेड स्टोल देखें। थोक भाव के लिए अपनी पसंद के प्रिंट, लंबाई और रंग बताएं।",
  ],
};
