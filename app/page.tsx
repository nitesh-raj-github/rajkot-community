"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowRight, Bell, Bookmark, CalendarDays, Check, ChevronDown,
  CircleHelp, Compass, Ellipsis, Heart, Home, MapPin, MessageCircle, Plus,
  Search, Send, ShieldCheck, Sparkles, X, Sun, Moon, MessagesSquare, ImagePlus, CalendarPlus,
} from "lucide-react";
import { AuthProvider, AuthScreen, useCommunityAuth } from "./auth";
import MemberChat from "./member-chat";
import Discussions from "./discussions";
import DiscussionFeed from "./discussion-feed";
import CommunityGuide from "./community-guide";
import { arrayRemove, arrayUnion, collection, doc, increment, limit, onSnapshot, orderBy, query as firestoreQuery, serverTimestamp, addDoc, updateDoc, getDoc, Timestamp } from "firebase/firestore";
import { deleteObject, getDownloadURL, ref, uploadBytes } from "firebase/storage";
import { db, firebaseReady, storage } from "@/lib/firebase";

type Post = { id: number | string; name: string; initials: string; color: string; group: string; time: string; title: string; body: string; likes: number; comments: number; tag?: string; image?: string; liked?: boolean; authorId?: string; likedBy?: string[]; demo?: boolean };
type CommunityEvent = { id: string; title: string; meta: string; day: string; month: string; color: string; going: string; demo?: boolean; startsAt?: Timestamp };

const demoPosts: Post[] = [
  { id: "demo-study-circle", name: "Aarav Shah", initials: "AS", color: "#e8e5fb", group: "Marwadi University", time: "Today · 9:15 AM", title: "Anyone up for a weekend study circle?", body: "Looking for a few people to revise database systems together at the library. Beginners welcome — chai break included!", likes: 18, comments: 6, tag: "Campus", demo: true },
  { id: "demo-food-map", name: "Mira Joshi", initials: "MJ", color: "#fff0df", group: "Rajkot Neighbours", time: "Today · 11:40 AM", title: "Let’s make a Rajkot breakfast map 🥞", body: "Drop your favourite poha, fafda, or chai spot in the comments. I’ll collect everyone’s picks into one list.", likes: 27, comments: 12, tag: "Local finds", demo: true },
  { id: "demo-faculty-hours", name: "Dr. Mehta", initials: "DM", color: "#e4f0ec", group: "Marwadi University", time: "Yesterday · 4:20 PM", title: "Faculty office hours this week", body: "The computer science help desk is open Wednesday from 2–4 PM in Block A. Bring your project questions and meet other teams.", likes: 14, comments: 3, tag: "Faculty note", demo: true },
];

const groups = [
  { icon: "🎓", name: "Marwadi University", detail: "Campus community", members: "2.4k", color: "lavender" },
  { icon: "🏡", name: "Rajkot Neighbours", detail: "Local life & help", members: "1.8k", color: "peach" },
  { icon: "🎨", name: "Creative Saurashtra", detail: "Makers & artists", members: "860", color: "mint" },
  { icon: "🍜", name: "Rajkot Foodies", detail: "The good stuff", members: "1.2k", color: "yellow" },
];

const demoEvents: CommunityEvent[] = [
  { id: "demo-event-clean-up", day: "04", month: "DEC", title: "Rajkot Clean-Up Walk", meta: "7:30 AM · Jubilee Garden", color: "event-green", going: "24 going", demo: true },
  { id: "demo-event-makers-market", day: "07", month: "DEC", title: "Sunday Makers Market", meta: "10:00 AM · Race Course Garden", color: "event-orange", going: "58 going", demo: true },
  { id: "demo-event-open-mic", day: "12", month: "DEC", title: "Open Mic Under the Stars", meta: "7:00 PM · Marwadi University", color: "event-purple", going: "32 going", demo: true },
];

const navItems = [
  { label: "Your feed", shortLabel: "Feed", icon: Home }, { label: "Discover", shortLabel: "Explore", icon: Compass },
  { label: "Events", shortLabel: "Events", icon: CalendarDays, count: "3" }, { label: "Messages", shortLabel: "Chat", icon: MessageCircle, count: "2" }, { label: "Campus discussions", shortLabel: "Campus", icon: MessagesSquare },
  { label: "Saved posts", shortLabel: "Saved", icon: Bookmark },
];

function getRajkotTimeOfDay(): "morning" | "afternoon" | "evening" {
  const hour = Number(new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    hour: "numeric",
    hourCycle: "h23",
  }).format(new Date()));
  if (hour < 12) return "morning";
  if (hour < 17) return "afternoon";
  return "evening";
}

function CommunityApp() {
  const { user, loading, signOutMember } = useCommunityAuth();
  const [posts, setPosts] = useState<Post[]>([]);
  const [samplePosts, setSamplePosts] = useState<Post[]>(demoPosts);
  const [communityEvents, setCommunityEvents] = useState<CommunityEvent[]>([]);
  const [memberRole, setMemberRole] = useState("neighbour");
  const [activeNav, setActiveNav] = useState("Your feed");
  const [activeFilter, setActiveFilter] = useState("For you");
  const [query, setQuery] = useState("");
  const [joined, setJoined] = useState<string[]>(["Marwadi University"]);
  const [going, setGoing] = useState<string[]>([]);
  const [saved, setSaved] = useState<Array<number | string>>(() => {
    if (typeof window === "undefined") return [];
    try {
      const value: unknown = JSON.parse(window.localStorage.getItem("saurashtra-saved-posts") || "[]");
      return Array.isArray(value) ? value.filter((id): id is number | string => typeof id === "number" || typeof id === "string") : [];
    } catch { return []; }
  });
  const [notice, setNotice] = useState("");
  const [composerOpen, setComposerOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const [postImage, setPostImage] = useState<File | null>(null);
  const [postImagePreview, setPostImagePreview] = useState("");
  const [publishingPost, setPublishingPost] = useState(false);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const [eventComposerOpen, setEventComposerOpen] = useState(false);
  const [eventTitle, setEventTitle] = useState("");
  const [eventLocation, setEventLocation] = useState("");
  const [eventStartsAt, setEventStartsAt] = useState("");
  const [eventDetails, setEventDetails] = useState("");
  const [publishingEvent, setPublishingEvent] = useState(false);
  const [showAllGroups, setShowAllGroups] = useState(false);
  const [timeOfDay, setTimeOfDay] = useState<"morning" | "afternoon" | "evening" | null>(null);
  const [darkTheme, setDarkTheme] = useState(false);

  useEffect(() => {
    setDarkTheme(window.localStorage.getItem("saurashtra-theme") === "dark");
  }, []);
  useEffect(() => {
    document.documentElement.dataset.theme = darkTheme ? "dark" : "light";
    window.localStorage.setItem("saurashtra-theme", darkTheme ? "dark" : "light");
  }, [darkTheme]);
  useEffect(() => {
    window.localStorage.setItem("saurashtra-saved-posts", JSON.stringify(saved));
  }, [saved]);

  useEffect(() => {
    const updateGreeting = () => setTimeOfDay(getRajkotTimeOfDay());
    updateGreeting();
    const interval = window.setInterval(updateGreeting, 60_000);
    return () => window.clearInterval(interval);
  }, []);

  useEffect(() => {
    if (!db || !user || !firebaseReady) return;
    const postsQuery = firestoreQuery(collection(db, "posts"), orderBy("createdAt", "desc"), limit(30));
    return onSnapshot(postsQuery, (snapshot) => {
      setPosts(snapshot.docs.map((item) => {
        const data = item.data();
        return { ...data, id: item.id, liked: (data.likedBy ?? []).includes(user.uid) } as Post;
      }));
    }, (err) => setNotice(`Community feed could not connect: ${err.message}`));
  }, [user]);

  useEffect(() => {
    if (!db || !user) return;
    return onSnapshot(doc(db, "members", user.uid), (snapshot) => {
      setMemberRole(snapshot.data()?.communityRole || "neighbour");
    }, (err) => setNotice(`Your member profile could not load: ${err.message}`));
  }, [user]);

  useEffect(() => {
    if (!db || !user || !firebaseReady) return;
    const eventQuery = firestoreQuery(collection(db, "events"), orderBy("startsAt", "asc"), limit(40));
    return onSnapshot(eventQuery, (snapshot) => {
      setCommunityEvents(snapshot.docs.map((item) => {
        const data = item.data();
        const startsAt = data.startsAt instanceof Timestamp ? data.startsAt : null;
        const date = startsAt?.toDate() ?? new Date();
        const day = new Intl.DateTimeFormat("en-IN", { day: "2-digit", timeZone: "Asia/Kolkata" }).format(date);
        const month = new Intl.DateTimeFormat("en-IN", { month: "short", timeZone: "Asia/Kolkata" }).format(date).toUpperCase();
        const time = new Intl.DateTimeFormat("en-IN", { hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" }).format(date);
        return { id: item.id, title: String(data.title || "Community event"), meta: `${time} · ${String(data.location || "Rajkot")}`, day, month, color: "event-purple", going: `${Number(data.attendees || 0)} going`, ...(startsAt ? { startsAt } : {}) };
      }));
    }, (err) => setNotice(`Community events could not load: ${err.message}`));
  }, [user]);

  useEffect(() => {
    if (!postImage) { setPostImagePreview(""); return; }
    const preview = URL.createObjectURL(postImage);
    setPostImagePreview(preview);
    return () => URL.revokeObjectURL(preview);
  }, [postImage]);

  const filteredPosts = useMemo(() => {
    let list = [...posts, ...samplePosts];
    if (activeFilter === "Campus") list = list.filter((post) => post.group === "Marwadi University");
    if (activeFilter === "Local") list = list.filter((post) => post.group !== "Marwadi University");
    if (query.trim()) list = list.filter((post) => `${post.name} ${post.group} ${post.title} ${post.body}`.toLowerCase().includes(query.toLowerCase()));
    return list;
  }, [posts, samplePosts, activeFilter, query]);

  const visibleEvents = useMemo(() => [...communityEvents, ...demoEvents], [communityEvents]);

  function toggleLike(id: number | string) {
    const isDemo = String(id).startsWith("demo-");
    const source = isDemo ? samplePosts : posts;
    const setSource = isDemo ? setSamplePosts : setPosts;
    setSource((items) => items.map((post) => post.id === id ? { ...post, liked: !post.liked, likes: post.likes + (post.liked ? -1 : 1) } : post));
    const post = source.find((item) => item.id === id);
    if (isDemo) return;
    if (db && user && typeof id === "string") {
      const wasLiked = !!post?.liked;
      updateDoc(doc(db, "posts", id), { likes: increment(wasLiked ? -1 : 1), likedBy: wasLiked ? arrayRemove(user.uid) : arrayUnion(user.uid) }).catch((err) => setNotice(`Could not update like: ${err.message}`));
    }
  }
  function toggleJoin(name: string) {
    setJoined((items) => items.includes(name) ? items.filter((item) => item !== name) : [...items, name]);
    setNotice(joined.includes(name) ? `You left ${name}` : `Welcome to ${name}!`);
    setTimeout(() => setNotice(""), 2600);
  }
  function choosePostImage(file?: File) {
    if (!file) return;
    if (!file.type.match(/^image\/(jpeg|png|webp|gif)$/)) { setNotice("Choose a JPG, PNG, WEBP, or GIF image."); return; }
    if (file.size > 5 * 1024 * 1024) { setNotice("Images must be 5 MB or smaller."); return; }
    setPostImage(file);
  }

  async function publishPost() {
    if (!draft.trim() && !postImage) return;
    const title = draft.trim() || "Shared a photo";
    if (!db || !user || !firebaseReady || (postImage && !storage)) { setNotice(postImage && !storage ? "Firebase Storage is not configured for photo uploads yet." : "Firebase is not configured for posting yet. Check your web app setup."); return; }
    setPublishingPost(true);
    let uploadedImage: ReturnType<typeof ref> | null = null;
    try {
      const authorName = user.displayName || user.email?.split("@")[0] || "Rajkot neighbour";
      const initials = authorName.split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase();
      let imageUrl: string | undefined;
      if (postImage) {
        const imageRef = ref(storage!, `post-images/${user.uid}/${crypto.randomUUID()}`);
        uploadedImage = imageRef;
        const upload = await uploadBytes(imageRef, postImage, { contentType: postImage.type });
        imageUrl = await getDownloadURL(upload.ref);
      }
      const body = postImage ? (draft.trim() ? "Photo shared with the community." : "A moment from the community.") : "Shared with your community. Say hello to your neighbours!";
      const payload = { authorId: user.uid, name: authorName, initials, color: "#e8e5fb", group: "Rajkot Neighbours", time: "Just now", title, body, likes: 0, likedBy: [], comments: 0, tag: postImage ? "Photo" : "Community", ...(imageUrl ? { image: imageUrl } : {}), createdAt: serverTimestamp() };
      const document = await addDoc(collection(db, "posts"), payload);
      setPosts((items) => [{ ...payload, id: document.id, createdAt: undefined }, ...items]);
    } catch (err) {
      if (uploadedImage) await deleteObject(uploadedImage).catch(() => undefined);
      setNotice(`Could not publish your post: ${err instanceof Error ? err.message : "Check your Firebase Storage setup and rules."}`);
      setPublishingPost(false);
      return;
    }
    setDraft(""); setPostImage(null); setComposerOpen(false); setActiveNav("Your feed"); setActiveFilter("For you");
    setNotice("Your post is live on the community feed!"); setTimeout(() => setNotice(""), 2600);
    setPublishingPost(false);
  }

  async function publishEvent(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!db || !user || memberRole !== "faculty") { setNotice("Only a signed-in faculty member can publish a community event."); return; }
    const start = new Date(eventStartsAt);
    if (!eventTitle.trim() || !eventLocation.trim() || !eventStartsAt || Number.isNaN(start.getTime())) return;
    setPublishingEvent(true);
    try {
      await addDoc(collection(db, "events"), {
        title: eventTitle.trim(), location: eventLocation.trim(), details: eventDetails.trim().slice(0, 500),
        startsAt: Timestamp.fromDate(start), createdBy: user.uid,
        creatorName: user.displayName || user.email?.split("@")[0] || "Faculty member",
        createdAt: serverTimestamp(), attendees: 0,
      });
      setEventTitle(""); setEventLocation(""); setEventStartsAt(""); setEventDetails(""); setEventComposerOpen(false); setActiveNav("Events");
      setNotice("Your event is live on the Rajkot events page!"); setTimeout(() => setNotice(""), 2600);
    } catch (err) { setNotice(`Could not publish your event: ${err instanceof Error ? err.message : "Check your Firestore rules."}`); }
    finally { setPublishingEvent(false); }
  }

  if (loading) return <main className="auth-loading"><span className="brand-mark"><span/><span/><span/><span/></span><p>Finding your circle…</p></main>;
  if (!user) return <AuthScreen/>;
  const memberName = user.displayName || user.email?.split("@")[0] || "Rajkot neighbour";
  const rawFirstName = memberName.trim().split(/\s+/)[0] || "neighbour";
  const firstName = rawFirstName.charAt(0).toLocaleUpperCase("en-IN") + rawFirstName.slice(1);
  const greeting = timeOfDay === "morning" ? "Good morning" : timeOfDay === "afternoon" ? "Good afternoon" : timeOfDay === "evening" ? "Good evening" : "Hello";
  const greetingEmoji = timeOfDay === "evening" ? "🌙" : timeOfDay ? "☀️" : "✳";
  const memberInitials = memberName.split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase();

  return (
    <main className="app-shell">
      <aside className="sidebar">
        <a className="brand" href="#top"><span className="brand-mark"><span/><span/><span/><span/></span><span className="brand-name">saurashtra<span>circle</span></span></a>
        <div className="location-pill"><MapPin size={15}/><span>Rajkot, Gujarat</span><ChevronDown size={14}/></div>
        <div className="side-label">YOUR SPACE</div>
        <nav className="main-nav" aria-label="Main navigation">{navItems.map(({label, shortLabel, icon: Icon, count}) => <button key={label} aria-label={label} className={`nav-item ${activeNav === label ? "active" : ""}`} onClick={() => { setActiveNav(label); if (label === "Discover") { setShowAllGroups(true); setNotice("Showing all community circles."); } else setNotice(""); }}><Icon size={18}/><span className="nav-full-label">{label}</span><span className="nav-short-label">{shortLabel}</span>{count && <span className="nav-count">{count}</span>}</button>)}</nav>
        <div className="side-label groups-label">YOUR COMMUNITIES <button aria-label="Add community" onClick={() => setNotice("Explore communities in Discover →")}><Plus size={15}/></button></div>
        <nav className="community-nav">{groups.slice(0, 3).map((g) => <button className="community-link" key={g.name} onClick={() => { setActiveFilter(g.name === "Marwadi University" ? "Campus" : "Local"); setActiveNav("Your feed"); }}><span className={`mini-group ${g.color}`}>{g.icon}</span><span>{g.name}</span>{joined.includes(g.name) && <i/>}</button>)}</nav>
        <div className="sidebar-spacer"/>
        <div className="sidebar-promo"><div className="promo-spark"><Sparkles size={17}/></div><strong>Good things grow<br/>when we show up.</strong><p>Make your corner of Rajkot a little brighter.</p><button onClick={() => setComposerOpen(true)}>Share something <ArrowRight size={14}/></button></div>
        <button className="profile-button" onClick={() => signOutMember()} title="Sign out"><span className="avatar avatar-user">{memberInitials}</span><span className="profile-name"><b>{memberName}</b><small>{user.email || user.phoneNumber || "Rajkot resident"}</small></span><Ellipsis size={19}/></button>
      </aside>

      <section className="main-area" id="top">
        <header className="topbar"><div className="mobile-brand"><span className="brand-mark"><span/><span/><span/><span/></span><span>saurashtra<span>circle</span></span></div><label className="searchbox"><Search size={17}/><input placeholder="Search people, places, and posts..." value={query} onChange={(e) => setQuery(e.target.value)}/><kbd>⌘ K</kbd></label><button className="icon-button" aria-label={darkTheme ? "Switch to light theme" : "Switch to dark theme"} title={darkTheme ? "Light theme" : "Dark theme"} onClick={() => setDarkTheme((theme) => !theme)}>{darkTheme ? <Sun size={18}/> : <Moon size={18}/>}</button><button className="icon-button notification-button" aria-label="Notifications" onClick={() => setNotice("You're all caught up — no new notifications.")}><Bell size={19}/><i/></button><span className="top-divider"/><button className="top-avatar" aria-label="Sign out" title="Sign out" onClick={() => signOutMember()}>{memberInitials}</button></header>

        {activeNav === "Messages" ? <MemberChat/> : activeNav === "Campus discussions" ? <Discussions/> : activeNav === "Events" ? <div className="content-wrap"><div className="section-heading"><div><h2>Rajkot events <span>✳</span></h2><p>Meet your neighbours and campus community.</p></div>{memberRole === "faculty" && <button className="event-create-button" onClick={() => setEventComposerOpen(true)}><CalendarPlus size={16}/> Create event</button>}</div><div className="event-list event-page-list">{visibleEvents.map((event) => <article className="event-item event-page-item" key={event.id}><div className={`event-date ${event.color}`}><b>{event.day}</b><span>{event.month}</span></div><div className="event-info"><b>{event.title}{event.demo && <span className="demo-label">Sample</span>}</b><span>{event.meta}</span><small><span/> {going.includes(event.title) ? "You're going" : event.going}</small></div><button className={`event-join ${going.includes(event.title) ? "going" : ""}`} aria-label={`Join ${event.title}`} onClick={() => setGoing((items) => items.includes(event.title) ? items.filter((item) => item !== event.title) : [...items, event.title])}>{going.includes(event.title) ? <Check size={14}/> : <Plus size={15}/>}</button></article>)}</div></div> : activeNav === "Saved posts" ? <div className="content-wrap saved-content"><div className="welcome-row"><div><div className="eyebrow"><Bookmark size={13}/> YOUR READING LIST</div><h1>Saved for later <span>✦</span></h1><p>Conversations and ideas you’ve kept close.</p></div></div><div className="saved-post-list">{[...posts, ...samplePosts].filter((post) => saved.includes(post.id)).map((post) => <article className="saved-post-card" key={post.id}><div className="saved-post-meta"><span className="post-tag">{post.group}</span><span>{post.time}</span></div><h3>{post.title}</h3><p>{post.body}</p><button onClick={() => setSaved((items) => items.filter((id) => id !== post.id))}><Bookmark size={15} fill="currentColor"/> Remove from saved</button></article>)}{![...posts, ...samplePosts].some((post) => saved.includes(post.id)) && <div className="saved-empty"><span><Bookmark size={20}/></span><b>Your saved posts will be here</b><p>Tap the bookmark on a community post to keep it handy.</p><button onClick={() => setActiveNav("Your feed")}>Back to your feed <ArrowRight size={15}/></button></div>}</div></div> : <div className="content-wrap">
          <div className="welcome-row"><div><div className="eyebrow"><span className="live-dot"/> YOUR NEIGHBOURHOOD, A LITTLE CLOSER</div><h1>{greeting}, {firstName} <span>{greetingEmoji}</span></h1><p>Here’s what’s happening around Rajkot today.</p></div><div className="weather-chip"><span>☀️</span><b>29°</b><span className="weather-text">Rajkot <small>Sunny skies</small></span><ChevronDown size={14}/></div></div>

          <section className="hero-card"><div className="hero-art"><div className="sun-orb"/><div className="hill hill-back"/><div className="hill hill-front"/><div className="hero-leaf leaf-one">✦</div><div className="hero-leaf leaf-two">✧</div><div className="hero-doodle">✳</div></div><div className="hero-content"><span className="hero-kicker"><span>✦</span> YOUR CAMPUS, YOUR PEOPLE</span><h2>Marwadi University<br/>is on <em>Circle.</em></h2><p>Find your people, share campus moments, and make your university experience feel a little more like home.</p><div className="hero-foot"><div className="member-stack"><span>NP</span><span>AS</span><span>RK</span><span>+</span></div><span className="member-copy"><b>2,400+</b> students already here</span><button className="hero-cta" onClick={() => setActiveNav("Campus discussions")}>Open campus discussions <ArrowRight size={16}/></button></div></div></section>

          <div className="section-heading feed-heading"><div><h2>The neighbourhood board <span>✳</span></h2><p>A little bit of everything from your corner.</p></div><button className="text-button" onClick={() => setActiveFilter("For you")}>See all <ArrowRight size={15}/></button></div>

          <div className="feed-layout"><div className="feed-column"><section className="composer"><div className="avatar avatar-user">{memberInitials}</div><button className="composer-prompt" onClick={() => setComposerOpen(true)}>What’s happening in your community?</button><button className="composer-add" aria-label="Create a post" onClick={() => setComposerOpen(true)}><Plus size={19}/></button></section>
            <div className="feed-tools"><div className="filter-tabs">{["For you", "Campus", "Local"].map((tab) => <button key={tab} onClick={() => setActiveFilter(tab)} className={activeFilter === tab ? "selected" : ""}>{tab === "For you" && <Sparkles size={13}/>} {tab}</button>)}</div><button className="sort-button" onClick={() => { setActiveFilter("For you"); setNotice("Showing the latest community posts"); setTimeout(() => setNotice(""), 2200); }}>Latest <ChevronDown size={14}/></button></div>
            <div className="post-list">{filteredPosts.length ? filteredPosts.map((post) => <article className="post-card" key={post.id}><div className="post-top"><span className="avatar" style={{background: post.color}}>{post.initials}</span><div className="post-author"><b>{post.name}</b><span>{post.group} <i>·</i> {post.time}</span></div><button className="post-menu" aria-label="More post options" onClick={() => { setSaved((items) => items.includes(post.id) ? items.filter((id) => id !== post.id) : [...items, post.id]); setNotice(saved.includes(post.id) ? "Post removed from saved items" : "Post saved for later"); setTimeout(() => setNotice(""), 2200); }}><Bookmark size={17} fill={saved.includes(post.id) ? "currentColor" : "none"}/></button><button className="post-menu more-menu" aria-label="Save post" title="Save post" onClick={() => { setSaved((items) => items.includes(post.id) ? items.filter((id) => id !== post.id) : [...items, post.id]); setNotice(saved.includes(post.id) ? "Post removed from saved items" : "Post saved for later"); }}><Ellipsis size={19}/></button></div><h3>{post.title}</h3><p className="post-body">{post.body}</p>{post.image && <div className="post-image"><img src={post.image} alt={`Photo shared by ${post.name}`} loading="lazy"/><span className="image-caption"><MapPin size={13}/> Rajkot community</span></div>}{post.demo && <span className="demo-label">Sample post</span>}<div className="post-bottom"><div className="post-actions"><button onClick={() => toggleLike(post.id)} className={post.liked ? "liked" : ""}><Heart size={17} fill={post.liked ? "currentColor" : "none"}/>{post.likes}</button><button onClick={() => setNotice(`Join the conversation on “${post.title}”`)}><MessageCircle size={17}/>{post.comments} <span>comments</span></button></div>{post.tag && <span className="post-tag">{post.tag}</span>}</div></article>) : <div className="empty-state"><Search size={22}/><b>No posts found</b><span>Try another search or switch your feed filter.</span></div>}</div>
            <DiscussionFeed inline/>
          </div>

          <aside className="right-rail"><section className="rail-section"><div className="rail-heading"><div><h3>Coming up <span>✳</span></h3><p>Good plans, good people.</p></div><div className="rail-heading-actions">{memberRole === "faculty" && <button className="tiny-arrow" aria-label="Create event" title="Create event" onClick={() => setEventComposerOpen(true)}><CalendarPlus size={16}/></button>}<button className="tiny-arrow" aria-label="All events" onClick={() => setActiveNav("Events")}><ArrowRight size={16}/></button></div></div><div className="event-list">{visibleEvents.slice(0, 3).map((event) => <article className="event-item" key={event.id}><div className={`event-date ${event.color}`}><b>{event.day}</b><span>{event.month}</span></div><div className="event-info"><b>{event.title}{event.demo && <span className="demo-label">Sample</span>}</b><span>{event.meta}</span><small><span/> {going.includes(event.title) ? "You're going" : event.going}</small></div><button className={`event-join ${going.includes(event.title) ? "going" : ""}`} onClick={() => setGoing((items) => items.includes(event.title) ? items.filter((item) => item !== event.title) : [...items, event.title])}>{going.includes(event.title) ? <Check size={14}/> : <Plus size={15}/>}</button></article>)}</div><button className="see-events" onClick={() => { setActiveNav("Events"); setNotice("You’re viewing the latest events around Rajkot."); setTimeout(() => setNotice(""), 2400); }}>Explore all events <ArrowRight size={14}/></button></section>
            <section className="rail-section groups-section"><div className="rail-heading"><div><h3>Little circles <span>♡</span></h3><p>Find your kind of people.</p></div><button className="tiny-arrow" aria-label="Explore groups" onClick={() => setShowAllGroups(!showAllGroups)}><ArrowRight size={16}/></button></div><div className="group-list">{(showAllGroups ? groups : groups.slice(0,3)).map((group) => <article className="group-item" key={group.name}><div className={`group-icon ${group.color}`}>{group.icon}</div><div className="group-info"><b>{group.name}</b><span>{group.detail} <i>·</i> {group.members}</span></div><button className={`group-join ${joined.includes(group.name) ? "joined" : ""}`} aria-label={joined.includes(group.name) ? `Leave ${group.name}` : `Join ${group.name}`} onClick={() => toggleJoin(group.name)}>{joined.includes(group.name) ? <Check size={15}/> : <Plus size={16}/>}</button></article>)}</div><button className="see-events" onClick={() => setShowAllGroups(!showAllGroups)}>{showAllGroups ? "Show fewer circles" : "Find your circle"} <ArrowRight size={14}/></button></section>
            <section className="good-neighbour"><div className="good-icon"><ShieldCheck size={18}/></div><div><b>A good neighbour is a kind one.</b><p>Our community guidelines help keep this a welcoming place for everyone.</p><button onClick={() => setNotice("Be kind, be helpful, keep your community welcoming. See our community guidelines in Settings.")}>Our community guidelines <ArrowRight size={13}/></button></div></section>
          </aside></div>

          <footer className="site-footer"><span>Made with <Heart size={12} fill="currentColor"/> in Saurashtra</span><span>© 2026 Saurashtra Circle</span><button onClick={() => setNotice("Need a hand? Reach our community support team from Settings.")}><CircleHelp size={14}/> Help & feedback</button></footer>
        </div>}
      </section>

      {eventComposerOpen && <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setEventComposerOpen(false); }}><form className="composer-modal event-composer-modal" onSubmit={publishEvent}><div className="modal-head"><div><span className="eyebrow">MARWADI UNIVERSITY · FACULTY</span><h2>Create a community event</h2></div><button type="button" className="icon-button" onClick={() => setEventComposerOpen(false)} aria-label="Close"><X size={19}/></button></div><label>Event title<input required maxLength={100} value={eventTitle} onChange={(e) => setEventTitle(e.target.value)} placeholder="e.g. Research showcase"/></label><label>Location<input required maxLength={120} value={eventLocation} onChange={(e) => setEventLocation(e.target.value)} placeholder="Campus venue or Rajkot location"/></label><label>Date and time<input required type="datetime-local" value={eventStartsAt} onChange={(e) => setEventStartsAt(e.target.value)}/></label><label>Details<textarea maxLength={500} value={eventDetails} onChange={(e) => setEventDetails(e.target.value)} placeholder="What should attendees know?"/></label><div className="modal-foot event-form-foot"><span>Published to the Rajkot events page</span><button className="publish-button" disabled={publishingEvent}>{publishingEvent ? "Publishing…" : "Publish event"}<Send size={15}/></button></div></form></div>}
      <CommunityGuide onNavigate={(destination) => { setActiveNav(destination); if (destination === "Discover") setShowAllGroups(true); }}/>
      {notice && <div className="toast"><span><Check size={15}/></span>{notice}<button aria-label="Dismiss" onClick={() => setNotice("")}><X size={15}/></button></div>}
      {composerOpen && <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setComposerOpen(false); }}><div className="composer-modal"><div className="modal-head"><div><span className="eyebrow">YOUR COMMUNITY, YOUR VOICE</span><h2>Share a little something</h2></div><button className="icon-button" onClick={() => setComposerOpen(false)} aria-label="Close"><X size={19}/></button></div><div className="modal-user"><span className="avatar avatar-user">{memberInitials}</span><span><b>{memberName}</b><small><MapPin size={12}/> Rajkot Neighbours <ChevronDown size={12}/></small></span></div><textarea autoFocus value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="A moment, a question, a recommendation... what’s on your mind?" maxLength={280}/><input ref={imageInputRef} className="sr-only" type="file" accept="image/jpeg,image/png,image/webp,image/gif" aria-label="Choose a post image" onChange={(event) => choosePostImage(event.target.files?.[0])}/>{postImagePreview && <div className="post-image-preview"><img src={postImagePreview} alt="Selected post preview"/><button type="button" onClick={() => { setPostImage(null); if (imageInputRef.current) imageInputRef.current.value = ""; }}>Remove photo</button></div>}<div className="modal-foot"><span>{draft.length}/280 · Kindness looks good on everyone <Heart size={12}/></span><div className="modal-actions"><button type="button" className="image-pick-button" onClick={() => imageInputRef.current?.click()}><ImagePlus size={16}/> Add photo</button><button className="publish-button" onClick={publishPost} disabled={publishingPost || (!draft.trim() && !postImage)}>{publishingPost ? "Sharing…" : "Share with community"} <Send size={15}/></button></div></div></div></div>}
    </main>
  );
}

export default function HomePage() {
  return <AuthProvider><CommunityApp/></AuthProvider>;
}
