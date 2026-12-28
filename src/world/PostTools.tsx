import { useEffect, useRef, useState } from "react";
import { EMAIL, GITHUB_URL, LINKEDIN_URL, RESUME_URL } from "../data";
import { BRANDS, type Brand } from "./brands";
import type { Engine } from "./engine";

export type PostToolId = "letter" | "links" | "files" | "bell";

function Letter({ engine }: { engine: Engine }) {
  const [name, setName] = useState("");
  const [text, setText] = useState("");
  const [sent, setSent] = useState(false);
  const subject = name.trim() ? `Hello from ${name.trim()}` : "Hello from your portfolio";
  const href = `mailto:${EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(text)}`;
  return (
    <>
      <h2>Write me a letter</h2>
      <p className="w-meta">This page sends nothing. The button opens your own email app with the letter filled in, and you send it from there.</p>
      <label className="w-field">Your name<input value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" /></label>
      <label className="w-field">Your letter<textarea rows={5} value={text} onChange={(e) => setText(e.target.value)} /></label>
      <div className="w-actions">
        <a className="w-btn main" href={href} onClick={() => { engine.post?.fly(); setSent(true); }}>Open in my email app</a>
      </div>
      <div role="status">{sent && <p>No email app opened? Write to <b>{EMAIL}</b>.</p>}</div>
    </>
  );
}

const Logo = ({ of }: { of: Brand }) => (
  <svg className="w-brand" viewBox="0 0 24 24" aria-hidden="true"><path d={BRANDS[of]} /></svg>
);

function Links({ picked }: { picked: { item: string } | null }) {
  useEffect(() => {
    if (picked) window.open(picked.item === "github" ? GITHUB_URL : LINKEDIN_URL, "_blank", "noopener");
  }, [picked]);
  return (
    <>
      <h2>Find me online</h2>
      <p>Click a gate, or use a button. Both open in a new tab.</p>
      <div className="w-actions">
        <a className="w-btn main" href={GITHUB_URL} target="_blank" rel="noopener noreferrer"><Logo of="github" />GitHub</a>
        <a className="w-btn main" href={LINKEDIN_URL} target="_blank" rel="noopener noreferrer"><Logo of="linkedin" />LinkedIn</a>
      </div>
    </>
  );
}

function Bell({ engine, picked }: { engine: Engine; picked: { item: string } | null }) {
  const [copied, setCopied] = useState<"yes" | "no" | null>(null);
  useEffect(() => engine.post?.ring(), [engine, picked]);
  return (
    <>
      <h2>How can I help?</h2>
      <p>I'm looking for a fresher Java developer job in Ho Chi Minh City.</p>
      <button type="button" className="w-mail" onClick={() => navigator.clipboard.writeText(EMAIL).then(() => setCopied("yes"), () => setCopied("no"))}>{copied === "yes" ? "Email copied ✓" : EMAIL}</button>
      {copied === "no" && <p role="status">Your browser did not allow copying. Select the address above instead.</p>}
      <div className="w-actions">
        <a className="w-btn main" href={`mailto:${EMAIL}`}>Write an email</a>
        <a className="w-btn" href="tel:+84903915722">+84 903 915 722</a>
      </div>
    </>
  );
}

/** The panel for whatever the visitor is using inside the post office. */
export function PostTool({ tool, engine, picked, onClose }: { tool: PostToolId; engine: Engine; picked: { item: string } | null; onClose: () => void }) {
  const box = useRef<HTMLElement>(null);
  useEffect(() => box.current?.focus(), []);
  return (
    <aside ref={box} className="w-panel at-contact" role="dialog" aria-label={{ letter: "Write me a letter", links: "Find me online", files: "My résumé", bell: "Contact" }[tool]} tabIndex={-1}>
      <button type="button" className="w-close" onClick={onClose} aria-label="Stop and keep walking">✕</button>
      {tool === "letter" && <Letter engine={engine} />}
      {tool === "links" && <Links picked={picked} />}
      {tool === "bell" && <Bell engine={engine} picked={picked} />}
      {tool === "files" && (
        <>
          <h2>Take my résumé</h2>
          <p>One page: education, internship, MAIFit, Organic Food and skills.</p>
          <div className="w-actions">
            <a className="w-btn main" href={RESUME_URL} target="_blank" rel="noopener noreferrer">View résumé</a>
            <a className="w-btn" href={RESUME_URL} download>Download PDF</a>
          </div>
        </>
      )}
    </aside>
  );
}
