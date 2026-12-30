export function Brand() {
  return (
    <a className="brand" href="/" aria-label="Faizan Textile home">
      <img src="/monogram.png" width="52" height="52" alt="" />
      <span>
        Faizan<small>TEXTILE</small>
      </span>
    </a>
  );
}
export function WhatsApp() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      width="20"
      height="20"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
    >
      <path d="M4 17a10 10 0 1 1 3 3L2 22z" />
      <path
        fill="currentColor"
        stroke="none"
        d="M8 6.5q-.6 0-1.2 1c-2 3.6 5.5 11 9 9.6q2.1-.7 1.7-2.7l-3-1.5-1.4 1.5q-2.5-1-3.8-3.8l1.2-1.3-1.3-2.8z"
      />
    </svg>
  );
}
