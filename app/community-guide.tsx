"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import { ArrowRight, Bot, ChevronDown, MessageCircle, Send, Sparkles, X } from "lucide-react";

type Destination = "Your feed" | "Discover" | "Events" | "Messages" | "Campus discussions";
type Message = { from: "guide" | "you"; text: string; action?: { label: string; destination: Destination } };

const suggestions = ["How do campus discussions work?", "What's happening in Rajkot?", "How can I meet people?"];

function answerFor(input: string): Message {
  const q = input.toLowerCase();
  if (/event|happening|today|weekend|plan/.test(q)) return { from: "guide", text: "Find campus and neighbourhood plans in Events. You can tap the plus on an event to mark that you’re going.", action: { label: "Explore events", destination: "Events" } };
  if (/campus|marwadi|student|faculty|alumni|discussion|discuss/.test(q)) return { from: "guide", text: "The Marwadi University space brings students, faculty, and alumni together. Sign in to start a discussion, then everyone can join in with comments.", action: { label: "Campus discussions", destination: "Campus discussions" } };
  if (/chat|message|member|connect|people|meet/.test(q)) return { from: "guide", text: "Say hello directly to community members in Messages, or explore circles to find people with shared interests.", action: { label: "Open messages", destination: "Messages" } };
  if (/group|circle|join|discover|neighbour|neighbor/.test(q)) return { from: "guide", text: "Discover circles for Rajkot neighbours, food, creative projects, and Marwadi University. Join a circle to make it part of your community.", action: { label: "Discover circles", destination: "Discover" } };
  if (/post|feed|comment|share/.test(q)) return { from: "guide", text: "The neighbourhood board brings community posts and campus discussions together. Open a post’s discussion to read and add comments.", action: { label: "Go to your feed", destination: "Your feed" } };
  return { from: "guide", text: "I can help you find campus discussions, Rajkot events, member messages, and local circles. What would you like to explore?" };
}

export default function CommunityGuide({ onNavigate }: { onNavigate: (destination: Destination) => void }) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const [messages, setMessages] = useState<Message[]>([{ from: "guide", text: "Hi! I’m your Circle Guide ✨ Ask me about Marwadi University, Rajkot events, or finding your people." }]);
  const endRef = useRef<HTMLDivElement>(null);
  useEffect(() => { if (open) endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" }); }, [messages, open]);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") setOpen(false); };
    window.addEventListener("keydown", onKey); return () => window.removeEventListener("keydown", onKey);
  }, []);
  function send(text: string) {
    const value = text.trim(); if (!value) return;
    setMessages((items) => [...items, { from: "you", text: value }, answerFor(value)]); setDraft("");
  }
  function submit(event: FormEvent) { event.preventDefault(); send(draft); }
  return <>
    {open && <section className="guide-panel" aria-label="Circle Guide chat">
      <header className="guide-head"><div className="guide-avatar"><Sparkles size={17}/></div><div><b>Circle Guide</b><span><i/> Here to help you find your way</span></div><button aria-label="Close guide" onClick={() => setOpen(false)}><X size={18}/></button></header>
      <div className="guide-messages" aria-live="polite">
        {messages.map((message, index) => <div key={index} className={`guide-message ${message.from}`}><div className="guide-bubble">{message.text}{message.action && <button className="guide-action" onClick={() => { onNavigate(message.action!.destination); setOpen(false); }}>{message.action.label}<ArrowRight size={14}/></button>}</div></div>)}
        {messages.length === 1 && <div className="guide-suggestions">{suggestions.map((suggestion) => <button key={suggestion} onClick={() => send(suggestion)}>{suggestion}<ArrowRight size={13}/></button>)}</div>}
        <div ref={endRef}/>
      </div>
      <form className="guide-form" onSubmit={submit}><input aria-label="Ask Circle Guide" value={draft} onChange={(event) => setDraft(event.target.value)} placeholder="Ask your community guide…"/><button aria-label="Send message" disabled={!draft.trim()}><Send size={16}/></button></form>
      <div className="guide-caption"><Bot size={12}/> Community tips, right inside your circle</div>
    </section>}
    <button className={`guide-launcher ${open ? "is-open" : ""}`} onClick={() => setOpen((value) => !value)} aria-label={open ? "Close Circle Guide" : "Chat with Circle Guide"} aria-expanded={open}>
      {open ? <ChevronDown size={20}/> : <><span className="guide-launcher-icon"><MessageCircle size={21}/><Sparkles size={12}/></span><span>Ask the guide</span></>}
    </button>
  </>;
}
