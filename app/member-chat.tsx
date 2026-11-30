"use client";

import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { addDoc, collection, doc, limit, onSnapshot, orderBy, query, serverTimestamp, setDoc, type Timestamp } from "firebase/firestore";
import { ArrowLeft, ArrowUp, LoaderCircle, MessageCircle, Search, Send } from "lucide-react";
import { db } from "@/lib/firebase";
import { useCommunityAuth } from "./auth";

type Member = { uid: string; displayName?: string; city?: string };
type ChatMessage = { id: string; senderId: string; text: string; createdAt?: Timestamp | null };
const initials = (name: string) => name.split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase() || "SC";
const roomIdFor = (left: string, right: string) => [left, right].sort().join("__");

export default function MemberChat() {
  const { user } = useCommunityAuth();
  const [members, setMembers] = useState<Member[]>([]);
  const [selected, setSelected] = useState<Member | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [search, setSearch] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);
  const roomId = useMemo(() => user && selected ? roomIdFor(user.uid, selected.uid) : null, [user, selected]);

  useEffect(() => {
    if (!db || !user) return;
    const membersQuery = query(collection(db, "members"), orderBy("displayName"));
    return onSnapshot(membersQuery, (snapshot) => setMembers(snapshot.docs.map((item) => item.data() as Member).filter((member) => member.uid !== user.uid)), (err) => setError(`Could not load members: ${err.message}`));
  }, [user]);

  useEffect(() => {
    if (!db || !roomId) { setMessages([]); return; }
    setError("");
    const messagesQuery = query(collection(db, "conversations", roomId, "messages"), orderBy("createdAt", "asc"), limit(100));
    let unsubscribe: (() => void) | undefined;
    let active = true;
    setDoc(doc(db, "conversations", roomId), { participants: [user!.uid, selected!.uid].sort(), updatedAt: serverTimestamp() }, { merge: true })
      .then(() => {
        if (!active) return;
        unsubscribe = onSnapshot(messagesQuery, (snapshot) => {
          setMessages(snapshot.docs.map((item) => ({ id: item.id, ...item.data() } as ChatMessage)));
          bottomRef.current?.scrollIntoView({ behavior: "smooth" });
        }, (err) => setError(`Chat could not connect: ${err.message}`));
      }).catch((err) => setError(`Chat could not connect: ${err.message}`));
    return () => { active = false; unsubscribe?.(); };
  }, [roomId, user, selected]);

  async function sendMessage(event: FormEvent) {
    event.preventDefault();
    if (!db || !user || !selected || !roomId || !draft.trim()) return;
    setBusy(true); setError("");
    try {
      await addDoc(collection(db, "conversations", roomId, "messages"), {
        senderId: user.uid, senderName: user.displayName || "Rajkot neighbour", text: draft.trim().slice(0, 2000), createdAt: serverTimestamp(),
      });
      setDraft("");
    } catch (err) { setError(err instanceof Error ? err.message : "Message could not be sent."); }
    finally { setBusy(false); }
  }

  const visibleMembers = members.filter((member) => (member.displayName || "Rajkot neighbour").toLowerCase().includes(search.toLowerCase()));
  return <section className="chat-page"><header className="chat-page-heading"><div><span className="eyebrow"><span className="live-dot"/> YOUR COMMUNITY, IN REAL TIME</span><h2>Member chat <MessageCircle size={20}/></h2><p>Say hello to people building a closer Rajkot.</p></div><span className="chat-live-pill"><i/> LIVE</span></header><div className="chat-window"><aside className={`chat-members ${selected ? "mobile-hidden" : ""}`}><div className="chat-members-head"><div><b>Your members</b><span>{members.length} people</span></div></div><label className="chat-search"><Search size={15}/><input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Find a member"/></label><div className="chat-member-list">{visibleMembers.map((member) => <button key={member.uid} className={`chat-member ${selected?.uid === member.uid ? "selected" : ""}`} onClick={() => setSelected(member)}><span className="chat-avatar">{initials(member.displayName || "Rajkot neighbour")}</span><span><b>{member.displayName || "Rajkot neighbour"}</b><small><i/> {member.city || "Rajkot"} community</small></span></button>)}{!visibleMembers.length && <div className="chat-empty-members"><MessageCircle size={20}/><b>No members yet</b><span>As more people sign up, they’ll show up here.</span></div>}</div></aside><section className={`chat-conversation ${selected ? "mobile-visible" : ""}`}>{selected ? <><header className="chat-conversation-head"><button className="chat-back" onClick={() => setSelected(null)} aria-label="Back to members"><ArrowLeft size={17}/></button><span className="chat-avatar">{initials(selected.displayName || "Rajkot neighbour")}</span><div><b>{selected.displayName || "Rajkot neighbour"}</b><small><i/> Member of Saurashtra Circle</small></div></header><div className="chat-messages">{messages.length ? messages.map((message) => <div className={`chat-bubble-row ${message.senderId === user?.uid ? "mine" : "theirs"}`} key={message.id}><div className="chat-bubble"><p>{message.text}</p><small>{message.createdAt?.toDate ? message.createdAt.toDate().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "Sending…"}</small></div></div>) : <div className="chat-start"><span><MessageCircle size={22}/></span><b>Say hello to {selected.displayName?.split(" ")[0] || "your neighbour"}</b><p>This is the start of your conversation. Keep it kind and local.</p></div>}<div ref={bottomRef}/></div><form className="chat-composer" onSubmit={sendMessage}><input value={draft} onChange={(e) => setDraft(e.target.value)} placeholder={`Message ${selected.displayName?.split(" ")[0] || "member"}…`} maxLength={2000}/><span className="chat-char-count">{draft.length}/2000</span><button disabled={busy || !draft.trim()} aria-label="Send message">{busy ? <LoaderCircle className="spin" size={17}/> : <Send size={17}/>}</button></form></> : <div className="chat-placeholder"><span><ArrowUp size={20}/></span><b>Pick a member to start chatting</b><p>Messages update live for both of you.</p></div>}</section></div>{error && <div className="chat-error">{error}</div>}<p className="chat-privacy">Messages are visible only to the two members in this conversation.</p></section>;
}
