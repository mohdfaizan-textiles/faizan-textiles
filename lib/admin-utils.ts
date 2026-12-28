import type { Lead } from "./shop";
export async function compress(file: File) {
  if (
    file.size > 16000000 ||
    !["image/png", "image/jpeg", "image/webp"].includes(file.type)
  )
    throw Error("Choose a JPG, PNG or WebP under 16 MB.");
  const img = await createImageBitmap(file);
  const scale = Math.min(1, 1600 / Math.max(img.width, img.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(img.width * scale));
  canvas.height = Math.max(1, Math.round(img.height * scale));
  canvas.getContext("2d")!.drawImage(img, 0, 0, canvas.width, canvas.height);
  img.close();
  return new Promise<Blob>((ok, fail) =>
    canvas.toBlob(
      (b) => (b ? ok(b) : fail(Error("Cannot compress photo"))),
      "image/webp",
      0.86,
    ),
  );
}
export function exportLeads(leads: Lead[]) {
  const rows = [
    [
      "Reference",
      "Received",
      "Status",
      "Name",
      "Phone",
      "Business",
      "City",
      "State",
      "Products",
      "Note",
    ],
    ...leads.map(({ id, created, status, details: d }) => [
      id,
      new Date(created).toISOString(),
      status,
      d.name,
      d.phone,
      d.business,
      d.city,
      d.state,
      d.items.map((i) => i.code + " x " + i.qty).join(", "),
      d.note,
    ]),
  ];
  const body = rows
    .map((row) =>
      row
        .map(
          (s) =>
            '"' +
            (/^[\s]*[=+@-]/.test(s) ? "'" : "") +
            s.replaceAll('"', '""') +
            '"',
        )
        .join(","),
    )
    .join("\r\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob(["\uFEFF", body], { type: "text/csv" }),
  );
  a.download = "faizan-enquiries.csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
