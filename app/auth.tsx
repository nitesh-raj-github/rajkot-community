"use client";

import { createContext, useContext, useEffect, useMemo, useState, type FormEvent, type ReactNode } from "react";
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  type User,
  updateProfile,
} from "firebase/auth";
import { doc, serverTimestamp, setDoc } from "firebase/firestore";
import { auth, db, firebaseReady } from "@/lib/firebase";
import { ArrowRight, KeyRound, LoaderCircle, LockKeyhole, Mail, MapPin, ShieldCheck, Sparkles } from "lucide-react";

type AuthContextValue = { user: User | null; loading: boolean; signOutMember: () => Promise<void> };
const AuthContext = createContext<AuthContextValue>({ user: null, loading: true, signOutMember: async () => {} });
export const useCommunityAuth = () => useContext(AuthContext);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    if (!auth) { setLoading(false); return; }
    return onAuthStateChanged(auth, (current) => { setUser(current); setLoading(false); });
  }, []);
  const value = useMemo(() => ({ user, loading, signOutMember: async () => { if (auth) { const { signOut } = await import("firebase/auth"); await signOut(auth); } } }), [user, loading]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

function messageForAuthError(error: unknown) {
  const code = typeof error === "object" && error !== null && "code" in error ? String(error.code) : "";
  if (code === "auth/email-already-in-use") return "An account already uses this email. Try signing in instead.";
  if (code === "auth/invalid-email") return "Enter a valid email address.";
  if (code === "auth/weak-password") return "Choose a password with at least 6 characters.";
  if (code === "auth/invalid-credential" || code === "auth/user-not-found" || code === "auth/wrong-password") return "That email and password do not match an account.";
  if (code === "auth/too-many-requests") return "Too many attempts. Wait a little and try again.";
  if (code === "auth/operation-not-allowed") return "Email and password sign-in is not enabled in Firebase yet.";
  if (code === "auth/network-request-failed") return "Could not reach Firebase. Check your internet connection and try again.";
  return error instanceof Error ? error.message : "We could not complete that request. Please try again.";
}

export function AuthScreen() {
  const [mode, setMode] = useState<"signup" | "signin">("signup");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [communityRole, setCommunityRole] = useState("student");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError("");
    if (!auth || !db) { setError("Firebase is not configured yet. Add the web app settings to .env.local, then restart the server."); return; }
    if (mode === "signup" && name.trim().length < 2) { setError("Add your name so your neighbours know who you are."); return; }
    if (password.length < 6) { setError("Use a password with at least 6 characters."); return; }

    setBusy(true);
    try {
      if (mode === "signup") {
        const credential = await createUserWithEmailAndPassword(auth, email.trim(), password);
        const displayName = name.trim();
        await updateProfile(credential.user, { displayName });
        await Promise.all([
          setDoc(doc(db, "users", credential.user.uid), {
            uid: credential.user.uid, displayName, email: credential.user.email,
            city: "Rajkot", region: "Gujarat", communityRole, university: "Marwadi University", updatedAt: serverTimestamp(),
          }, { merge: true }),
          setDoc(doc(db, "members", credential.user.uid), {
            uid: credential.user.uid, displayName, city: "Rajkot", region: "Gujarat", communityRole, university: "Marwadi University", updatedAt: serverTimestamp(),
          }, { merge: true }),
        ]);
      } else {
        await signInWithEmailAndPassword(auth, email.trim(), password);
      }
    } catch (err) {
      setError(messageForAuthError(err));
    } finally {
      setBusy(false);
    }
  }

  return <main className="auth-screen"><div className="auth-art"><a className="auth-brand" href="#"><span className="brand-mark"><span/><span/><span/><span/></span><span>saurashtra<span>circle</span></span></a><div className="auth-art-copy"><span className="auth-overline"><Sparkles size={14}/> YOUR CITY. YOUR PEOPLE.</span><h1>Closer to home,<br/>wherever you<br/><em>find your people.</em></h1><p>A little corner of Rajkot for the moments, meetups, and people that make this place yours.</p><div className="auth-location"><MapPin size={14}/> Rajkot, Gujarat <span>·</span> Marwadi University</div></div><div className="auth-orb auth-orb-one"/><div className="auth-orb auth-orb-two"/><span className="auth-art-star">✳</span><div className="auth-art-foot">MADE FOR THE NEIGHBOURHOOD <span>✦</span></div></div><section className="auth-panel"><div className="auth-form-wrap"><div className="auth-welcome"><span className="auth-icon"><ShieldCheck size={20}/></span><span className="auth-overline">WELCOME TO YOUR CIRCLE</span><h2>{mode === "signup" ? "Find your people." : "Welcome back."}</h2><p>{mode === "signup" ? "Join your Rajkot community in just a moment." : "Sign in securely with your email and password."}</p></div>
      {!firebaseReady && <div className="firebase-setup"><LockKeyhole size={16}/><span><b>Firebase setup needed</b><small>Add the Firebase web config in <code>.env.local</code>, enable Email/Password sign-in, and create a Firestore database.</small></span></div>}
      <form className="auth-form" onSubmit={submit}>
        {mode === "signup" && <label>Your name<input autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Yash Upadhyay"/></label>}
        {mode === "signup" && <label>Community<select value={communityRole} onChange={(e) => setCommunityRole(e.target.value)}><option value="student">Student</option><option value="faculty">Faculty</option><option value="alumni">Alumni</option><option value="neighbour">Rajkot neighbour</option></select></label>}
        <label>Email address<div className="phone-input"><Mail size={16}/><input type="email" inputMode="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com"/></div></label>
        <label>Password<div className="phone-input"><KeyRound size={16}/><input type="password" autoComplete={mode === "signup" ? "new-password" : "current-password"} minLength={6} required value={password} onChange={(e) => setPassword(e.target.value)} placeholder="At least 6 characters"/></div></label>
        <button className="auth-submit" disabled={busy || !firebaseReady}>{busy ? <><LoaderCircle className="spin" size={17}/> {mode === "signup" ? "Creating account…" : "Signing in…"}</> : <>{mode === "signup" ? "Create account" : "Sign in"} <ArrowRight size={17}/></>}</button>
        {error && <p className="auth-error">{error}</p>}
        <p className="auth-legal"><LockKeyhole size={12}/> Your email is kept private and helps secure your community account.</p>
      </form>
      <div className="auth-switch">{mode === "signup" ? "Already part of the circle?" : "New to Saurashtra Circle?"} <button type="button" onClick={() => { setMode(mode === "signup" ? "signin" : "signup"); setError(""); }}>{mode === "signup" ? "Sign in" : "Create account"}</button></div>
      <div className="auth-foot"><span>☀</span> A kinder, closer Rajkot starts here</div></div></section></main>;
}
