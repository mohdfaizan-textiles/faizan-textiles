import "@fontsource-variable/dm-sans";
import "@fontsource-variable/source-serif-4";
import "./shop.css";
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-IN">
      <body>{children}</body>
    </html>
  );
}
