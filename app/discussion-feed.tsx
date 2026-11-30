"use client";

import { useEffect, useState, type FormEvent } from "react";
import { addDoc, collection, doc, getDoc, limit, onSnapshot, orderBy, query, serverTimestamp, type Timestamp } from "firebase/firestore";
import { MessageCircle, Send } from "lucide-react";
import { db } from "@/lib/firebase";
import { useCommunityAuth } from "./auth";

type Topic = { id: string; title: string; body: string; author: string; authorId: string; role: string; audience: string; createdAt?: Timestamp };
type Comment = { id: string; text: string; author: string; role: string; authorId: string; createdAt?: Timestamp };

export default function DiscussionFeed({ inline = false }: { inline?: boolean }) {
  const { user } = useCommunityAuth();
  const [topics, setTopics] = useState<Topic[]>([]);
  const [openId, setOpenId] = useState<string | null>(null);
  const [comments, setComments] = useState<Comment[]>([]);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!db) return;
    const feed = query(collection(db, "discussions"), orderBy("createdAt", "desc"), limit(30));
    return onSnapshot(feed, (snapshot) => setTopics(snapshot.docs.map((item) => ({ ...item.data(), id: item.id } as Topic))), (reason) => setError(`Campus posts could not load: ${reason.message}`));
  }, []);

  useEffect(() => {
    if (!db || !openId) { setComments([]); return; }
    const list = query(collection(db, "discussions", openId, "replies"), orderBy("createdAt", "asc"), limit(100));
    return onSnapshot(list, (snapshot) => setComments(snapshot.docs.map((item) => ({ ...item.data(), id: item.id } as Comment))), (reason) => setError(`Comments could not load: ${reason.message}`));
  }, [openId]);

  async function comment(event: FormEvent) {
    event.preventDefault();
    if (!db || !user || !openId || !draft.trim()) return;
    setBusy(true); setError("");
    try {
      const profile = await getDoc(doc(db, "members", user.uid));
      await addDoc(collection(db, "discussions", openId, "replies"), {
        text: draft.trim(), author: user.displayName || user.email?.split("@")[0] || "Community member",
        authorId: user.uid, role: profile.data()?.communityRole || "neighbour", createdAt: serverTimestamp(),
      });
      setDraft("");
    } catch (reason) { setError(`Could not add your comment: ${reason instanceof Error ? reason.message : "Please try again."}`); }
    finally { setBusy(false); }
  }

  if (!topics.length && !error) return null;
  return <section className={`discussion-feed-section${inline ? " discussion-feed-inline" : ""}`} aria-label="Campus discussion posts">
    <div className="section-heading"><div><h2>Campus conversations <span>✳</span></h2><p>Live posts from students, faculty, alumni, and neighbours.</p></div></div>
    {error && <p className="discussion-notice" role="status">{error}</p>}
    <div className="discussion-feed-list">{topics.map((topic) => <article className="discussion-topic" key={topic.id}>
      <div className="discussion-topic-head"><span className={`role-avatar role-${topic.role}`}>{topic.author.slice(0,1).toUpperCase()}</span><div><b>{topic.author}</b><small>{topic.role} · {topic.createdAt?.toDate ? topic.createdAt.toDate().toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" }) : "Just now"}</small></div><span className="topic-audience">{topic.audience === "all" ? "Campus" : topic.audience}</span></div>
      <h3>{topic.title}</h3><p>{topic.body}</p>
      <button className="discussion-reply-toggle" onClick={() => setOpenId(openId === topic.id ? null : topic.id)}><MessageCircle size={14}/>{openId === topic.id ? "Hide comments" : `Comment${openId === topic.id && comments.length ? ` (${comments.length})` : ""}`}</button>
      {openId === topic.id && <div className="discussion-replies">{comments.map((item) => <div className="discussion-reply" key={item.id}><b>{item.author}<small>{item.role}</small></b><p>{item.text}</p></div>)}<form className="discussion-reply-form" onSubmit={comment}><input aria-label="Write a comment" maxLength={600} value={draft} onChange={(event) => setDraft(event.target.value)} placeholder="Write a comment…" required/><button disabled={busy || !draft.trim()} aria-label="Post comment">{busy ? "…" : <Send size={14}/>}</button></form></div>}
    </article>)}</div>
  </section>;
}
