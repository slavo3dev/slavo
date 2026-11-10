"use client";

/** Last-resort boundary when the root layout itself fails. Must render <html>. */
export default function GlobalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="en">
      <body style={{ fontFamily: "system-ui, sans-serif", background: "#F7F9FC", color: "#0F1E3D", padding: "4rem 1.5rem", textAlign: "center" }}>
        <h1>Something went wrong.</h1>
        <p>Please try again.</p>
        <button type="button" onClick={reset} style={{ marginTop: "1rem", padding: "0.6rem 1.2rem", borderRadius: "9999px", border: "none", background: "#0F1E3D", color: "#FFFFFF" }}>
          Try again
        </button>
      </body>
    </html>
  );
}
