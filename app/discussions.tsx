"use client";

import { useEffect, useState, type FormEvent } from "react";
import { addDoc, collection, doc, getDoc, limit, onSnapshot, orderBy, query, serverTimestamp, type Timestamp } from "firebase/firestore";
import { MessageCircle, Send, Sparkles } from "lucide-react";
import { useCommunityAuth } from "./auth";
import { db } from "@/lib/firebase";

type Topic = { id: string; title: string; body: string; author: string; authorId: string; role: string; audience: string; createdAt?: { toDate?: () => Date } };
type Reply = { id: string; text: string; author: string; role: string; authorId: string; createdAt?: Timestamp };
const channels = [{ id: "all", label: "All discussions" }, { id: "student", label: "Students" }, { id: "faculty", label: "Faculty" }, { id: "alumni", label: "Alumni" }, { id: "neighbour", label: "Neighbours" }];

export default function Discussions() {
  const { user } = useCommunityAuth();
  const [channel, setChannel] = useState("all");
  const [topics, setTopics] = useState<Topic[]>([]);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [audience, setAudience] = useState("all");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [replies, setReplies] = useState<Reply[]>([]);
  const [replyText, setReplyText] = useState("");
  useEffect(() => {
    if (!db) return;
    const q = query(collection(db, "discussions"), orderBy("createdAt", "desc"), limit(50));
    return onSnapshot(q, (snapshot) => setTopics(snapshot.docs.map((d) => ({ ...d.data(), id: d.id } as Topic))), (err) => setNotice(`Discussions could not load: ${err.message}`));
  }, []);
  useEffect(() => {
    if (!db || !expandedId) { setReplies([]); return; }
    const q = query(collection(db, "discussions", expandedId, "replies"), orderBy("createdAt", "asc"), limit(100));
    return onSnapshot(q, (snapshot) => setReplies(snapshot.docs.map((d) => ({ ...d.data(), id: d.id } as Reply))), (err) => setNotice(`Replies could not load: ${err.message}`));
  }, [expandedId]);
  async function publish(event: FormEvent) {
    event.preventDefault();
    if (!db || !user || title.trim().length < 4 || body.trim().length < 4) return;
    setBusy(true); setNotice("");
    try {
      const profileDoc = await getDoc(doc(db, "members", user.uid));
      const role = String(profileDoc.data()?.communityRole || "student");
      await addDoc(collection(db, "discussions"), { title: title.trim(), body: body.trim(), author: user.displayName || user.email?.split("@")[0] || "Community member", authorId: user.uid, role, audience, university: "Marwadi University", createdAt: serverTimestamp() });
      setTitle(""); setBody(""); setNotice("Your discussion is live.");
      window.setTimeout(() => setNotice(""), 2400);
    } catch (err) { setNotice(`Could not publish: ${err instanceof Error ? err.message : "Please try again."}`); }
    finally { setBusy(false); }
  }
  async function publishReply(event: FormEvent) {
    event.preventDefault();
    if (!db || !user || !expandedId || !replyText.trim()) return;
    try {
      const profile = await getDoc(doc(db, "members", user.uid));
      await addDoc(collection(db, "discussions", expandedId, "replies"), { text: replyText.trim(), author: user.displayName || user.email?.split("@")[0] || "Community member", authorId: user.uid, role: profile.data()?.communityRole || "student", createdAt: serverTimestamp() });
      setReplyText("");
    } catch (err) { setNotice(`Could not reply: ${err instanceof Error ? err.message : "Please try again."}`); }
  }
  const visible = topics.filter((topic) => channel === "all" || topic.role === channel);
  return <div className="discussion-page">
    <div className="discussion-banner"><div><span className="eyebrow"><Sparkles size={13}/> MARWADI UNIVERSITY · RAJKOT</span><h2>Campus conversations</h2><p>Ask a question, share what you’ve learned, and connect across batches.</p></div><div className="discussion-badge"><MessageCircle size={16}/><span>Live community</span></div></div>
    <div className="discussion-channels" role="tablist">{channels.map((item) => <button key={item.id} role="tab" aria-selected={channel === item.id} className={channel === item.id ? "selected" : ""} onClick={() => setChannel(item.id)}>{item.label}<span>{item.id === "all" ? topics.length : topics.filter((topic) => topic.role === item.id).length}</span></button>)}</div>
    <form className="discussion-compose" onSubmit={publish}><div className="discussion-compose-title"><div><b>Start a conversation</b><small>Share a question or idea with the campus community.</small></div><span>{user?.displayName?.slice(0, 1).toUpperCase() || "M"}</span></div><input aria-label="Discussion title" required minLength={4} maxLength={120} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="What would you like to discuss?"/><textarea aria-label="Discussion details" required minLength={4} maxLength={1200} value={body} onChange={(e) => setBody(e.target.value)} placeholder="Add a little context for students, faculty, alumni, or neighbours…"/><div className="discussion-compose-foot"><label>Share with <select value={audience} onChange={(e) => setAudience(e.target.value)}><option value="all">Everyone</option><option value="student">Students</option><option value="faculty">Faculty</option><option value="alumni">Alumni</option></select></label><button disabled={busy || !title.trim() || !body.trim()}>{busy ? "Posting…" : "Post discussion"}<Send size={14}/></button></div></form>
    {notice && <p className="discussion-notice">{notice}</p>}
    <div className="discussion-list">{visible.length ? visible.map((topic) => <article className="discussion-topic" key={topic.id}><div className="discussion-topic-head"><span className={`role-avatar role-${topic.role}`}>{topic.author.slice(0,1).toUpperCase()}</span><div><b>{topic.author}</b><small>{topic.role} · {topic.createdAt?.toDate ? topic.createdAt.toDate().toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" }) : "Just now"}</small></div><span className="topic-audience">{topic.audience === "all" ? "Campus" : topic.audience}</span></div><h3>{topic.title}</h3><p>{topic.body}</p><button className="discussion-reply-toggle" onClick={() => setExpandedId(expandedId === topic.id ? null : topic.id)}><MessageCircle size={14}/>{expandedId === topic.id ? "Hide replies" : "Reply to discussion"}</button>{expandedId === topic.id && <div className="discussion-replies">{replies.map((reply) => <div className="discussion-reply" key={reply.id}><b>{reply.author}<small>{reply.role}</small></b><p>{reply.text}</p></div>)}<form className="discussion-reply-form" onSubmit={publishReply}><input aria-label="Write a reply" maxLength={600} value={replyText} onChange={(e) => setReplyText(e.target.value)} placeholder="Add a thoughtful reply…" required/><button disabled={!replyText.trim()} aria-label="Send reply"><Send size={14}/></button></form></div>}</article>) : <div className="discussion-empty"><MessageCircle size={23}/><b>No discussions here yet</b><span>Start a conversation and bring your campus community together.</span></div>}</div>
  </div>;
}
