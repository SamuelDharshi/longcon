"use client";

import { useEffect, useState } from "react";

/** 18+ gate. The game shows simulated scam messages and never moves real money. */
export default function AgeGate() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    // Development only: ?adult=1 records the answer so automated screenshots can get past the gate.
    if (process.env.NODE_ENV !== "production" && new URLSearchParams(window.location.search).get("adult") === "1") {
      localStorage.setItem("longcon:18", "yes");
    }
    setOpen(localStorage.getItem("longcon:18") !== "yes");
  }, []);

  // Nothing behind the dialog scrolls while it is open.
  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);

  if (!open) return null;

  // Inline styles on purpose: this must sit above the 3D canvas and hero no matter what the stylesheet does.
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="age"
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 2147483000,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "1.5rem",
        background: "rgba(14, 13, 12, 0.96)",
      }}
    >
      <div
        style={{
          width: "100%",
          maxWidth: "28rem",
          background: "#171513",
          border: "1px solid #2a2622",
          borderRadius: "1rem",
          padding: "2rem",
        }}
      >
        <h2 id="age" className="font-hero" style={{ fontSize: "2.5rem", lineHeight: 1.05 }}>
          Are you 18 or older?
        </h2>
        <p className="font-sub" style={{ marginTop: "1rem", color: "#c9c4bc", lineHeight: 1.5 }}>
          This game shows simulated scam messages. No real money moves.
        </p>
        <div style={{ marginTop: "1.5rem", display: "flex", gap: "0.75rem" }}>
          <button
            className="btn btn-primary"
            onClick={() => {
              localStorage.setItem("longcon:18", "yes");
              setOpen(false);
            }}
          >
            Yes, continue
          </button>
          <a className="btn btn-ghost" href="https://www.ftc.gov/scams">
            Leave
          </a>
        </div>
      </div>
    </div>
  );
}
