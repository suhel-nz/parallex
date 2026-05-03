"use client";

import { useState } from "react";

function CopyIcon({ copied = false }: { copied?: boolean }) {
  if (copied) {
    return (
      <svg aria-hidden="true" viewBox="0 0 24 24">
        <path
          d="M20 6L9 17l-5-5"
          fill="none"
          stroke="currentColor"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth="2"
        />
      </svg>
    );
  }

  return (
    <svg aria-hidden="true" viewBox="0 0 24 24">
      <rect x="9" y="9" width="11" height="11" rx="2" ry="2" fill="none" stroke="currentColor" strokeWidth="2" />
      <path d="M5 15V6a2 2 0 0 1 2-2h9" fill="none" stroke="currentColor" strokeWidth="2" />
    </svg>
  );
}

export function CopyMarkdownButton({
  markdown,
  label,
  fetchUrl,
}: {
  markdown?: string;
  label: string;
  fetchUrl?: string;
}) {
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  async function copy() {
    setError("");
    try {
      setIsLoading(true);
      let text = markdown;
      if (!text && fetchUrl) {
        const response = await fetch(fetchUrl, { method: "GET" });
        if (!response.ok) {
          throw new Error((await response.text()) || "Unable to load markdown.");
        }
        const payload = (await response.json()) as { markdown?: string };
        text = payload.markdown;
      }
      if (!text) throw new Error("No markdown available to copy.");

      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch (copyError) {
      setError(copyError instanceof Error ? copyError.message : "Unable to copy markdown right now.");
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <>
      <button className="secondary copy-all-button" type="button" onClick={() => void copy()} disabled={copied || isLoading}>
        <span>{isLoading ? "Loading..." : copied ? "Copied" : label}</span>
        <CopyIcon copied={copied} />
      </button>
      {error ? <p className="error">{error}</p> : null}
    </>
  );
}
