import { useEffect, useMemo, useRef, useState } from "react";
import { onAuthStateChanged, signInWithPopup, signOut, type User } from "firebase/auth";
import { addDoc, collection, doc, getDoc, getDocs, onSnapshot, orderBy, query, serverTimestamp, setDoc, where } from "firebase/firestore";
import { ArrowUpRight, Check, CheckCheck, CircleHelp, LogOut, MessageCircle, Moon, MoreHorizontal, Paperclip, Plus, Search, Send, Settings, ShieldCheck, Smile, Sun, Users, X } from "lucide-react";
import { auth, db, firebaseConfigured, googleProvider, storage } from "./firebase";
import { getDownloadURL, ref, uploadBytes } from "firebase/storage";
import type { ChatMessage, ChatUser, Conversation } from "./types";

const initials = (name: string) => (name || "T").split(" ").slice(0, 2).map(x => x[0]).join("").toUpperCase();
const directId = (a: string, b: string) => [a, b].sort().join("_");

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<ChatUser | null>(null);
  const [people, setPeople] = useState<ChatUser[]>([]);
  const [chats, setChats] = useState<Conversation[]>([]);
  const [active, setActive] = useState<Conversation | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [search, setSearch] = useState("");
  const [peopleOpen, setPeopleOpen] = useState(false);
  const [groupOpen, setGroupOpen] = useState(false);
  const [groupName, setGroupName] = useState("");
  const [selectedMembers, setSelectedMembers] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [light, setLight] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    if (!auth) { setLoading(false); return; }
    return onAuthStateChanged(auth, async current => {
      setUser(current);
      setLoading(false);
      if (current && db) {
        const p: ChatUser = { uid: current.uid, displayName: current.displayName || "TEX User", email: current.email || "", photoURL: current.photoURL || "", online: true, lastSeen: Date.now() };
        setProfile(p);
        await setDoc(doc(db, "users", current.uid), p, { merge: true });
      } else setProfile(null);
    });
  }, []);

  useEffect(() => {
    if (!user || !db) { setPeople([]); setChats([]); return; }
    const unsubPeople = onSnapshot(collection(db, "users"), snap => {
      setPeople(snap.docs.map(d => d.data() as ChatUser).filter(p => p.uid !== user.uid));
    }, e => setError(e.message));
    const q = query(collection(db, "conversations"), where("members", "array-contains", user.uid));
    const unsubChats = onSnapshot(q, snap => {
      setChats(snap.docs.map(d => ({ id: d.id, ...d.data() } as Conversation)).sort((a,b)=>(b.updatedAt||0)-(a.updatedAt||0)));
    }, e => setError(e.message));
    return () => { unsubPeople(); unsubChats(); };
  }, [user]);

  useEffect(() => {
    if (!active || !db) { setMessages([]); return; }
    const q = query(collection(db, "conversations", active.id, "messages"), orderBy("createdAt", "asc"));
    return onSnapshot(q, snap => setMessages(snap.docs.map(d => ({ id: d.id, ...d.data() } as ChatMessage))), e => setError(e.message));
  }, [active]);

  const filteredPeople = useMemo(() => people.filter(p => (p.displayName + " " + p.email).toLowerCase().includes(search.toLowerCase())), [people, search]);
  const filteredChats = useMemo(() => chats.filter(c => c.title.toLowerCase().includes(search.toLowerCase())), [chats, search]);

  async function logout() {
    if (user && db) await setDoc(doc(db, "users", user.uid), { online: false, lastSeen: Date.now() }, { merge: true });
    if (auth) await signOut(auth);
  }

  async function login() {
    if (!auth) return;
    setError("");
    try { await signInWithPopup(auth, googleProvider); } catch (e) { setError(e instanceof Error ? e.message : "Sign in failed"); }
  }
  async function openChat(person: ChatUser) {
    if (!user || !db) return;
    const id = directId(user.uid, person.uid);
    const ref = doc(db, "conversations", id);
    const existing = await getDoc(ref);
    if (!existing.exists()) {
      const chat: Conversation = { id, title: person.displayName, members: [user.uid, person.uid], isGroup: false, updatedAt: Date.now(), lastMessage: "" };
      await setDoc(ref, { ...chat, createdAt: serverTimestamp() });
    }
    setActive({ id, title: person.displayName, members: [user.uid, person.uid], isGroup: false });
    setPeopleOpen(false);
  }
  async function sendMessage() {
    const text = draft.trim();
    if (!text || !user || !active || !db) return;
    setDraft("");
    try {
      await addDoc(collection(db, "conversations", active.id, "messages"), { text, senderId: user.uid, senderName: user.displayName || "TEX User", createdAt: Date.now(), serverCreatedAt: serverTimestamp(), type: "text" });
      await setDoc(doc(db, "conversations", active.id), { lastMessage: text, updatedAt: Date.now() }, { merge: true });
    } catch (e) { setDraft(text); setError(e instanceof Error ? e.message : "Message could not be sent"); }
  }

  async function createGroup() {
    if (!db || !user || !groupName.trim()) return;
    const members = [...new Set([user.uid, ...selectedMembers])];
    if (members.length < 2) { setError("ഗ്രൂപ്പിൽ കുറഞ്ഞത് ഒരാളെയെങ്കിലും ചേർക്കണം."); return; }
    try {
      const created = await addDoc(collection(db, "conversations"), {
        title: groupName.trim(), members, isGroup: true, admins: [user.uid],
        createdAt: Date.now(), updatedAt: Date.now(), lastMessage: ""
      });
      setActive({ id: created.id, title: groupName.trim(), members, isGroup: true });
      setGroupOpen(false); setGroupName(""); setSelectedMembers([]);
    } catch (e) { setError(e instanceof Error ? e.message : "ഗ്രൂപ്പ് സൃഷ്ടിക്കാനായില്ല."); }
  }

  async function uploadAttachment(file?: File) {
    if (!file || !user || !active || !db || !storage) return;
    if (file.size > 20 * 1024 * 1024) { setError("ഫയൽ 20 MB-ൽ താഴെയായിരിക്കണം."); return; }
    setUploading(true);
    try {
      const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
      const path = "conversations/" + active.id + "/" + user.uid + "/" + Date.now() + "-" + safeName;
      const target = ref(storage, path);
      await uploadBytes(target, file);
      const url = await getDownloadURL(target);
      const kind = file.type.startsWith("image/") ? "image" : "file";
      await addDoc(collection(db, "conversations", active.id, "messages"), {
        text: file.name, senderId: user.uid, senderName: user.displayName || "TEX User",
        createdAt: Date.now(), type: kind, fileUrl: url, fileName: file.name
      });
      await setDoc(doc(db, "conversations", active.id), {
        lastMessage: kind === "image" ? "Photo" : "File: " + file.name, updatedAt: Date.now()
      }, { merge: true });
    } catch (e) { setError(e instanceof Error ? e.message : "ഫയൽ അപ്‌ലോഡ് ചെയ്യാനായില്ല."); }
    finally { setUploading(false); if (fileInput.current) fileInput.current.value = ""; }
  }

  if (loading) return <div className="loading-screen"><div className="brand-mark">T</div><span>Loading TEX CHAT</span></div>;
  if (!firebaseConfigured || !auth || !db) return <div className="setup-screen"><div className="brand-mark">T</div><p className="eyebrow">YOUR SPACE TO CONNECT</p><h1>Welcome to <span>TEX CHAT</span></h1><p className="muted">ആപ്പ് പ്രവർത്തിപ്പിക്കാൻ Firebase Web App ക്രമീകരണം ചേർക്കുക.</p><div className="setup-card"><b>ആരംഭിക്കാൻ</b><ol><li><a href="https://console.firebase.google.com/" target="_blank" rel="noreferrer">Firebase Console</a> തുറന്ന് ഒരു project സൃഷ്ടിക്കുക.</li><li>Authentication-ൽ Google provider പ്രവർത്തനക്ഷമമാക്കുക.</li><li>Cloud Firestore സൃഷ്ടിച്ച് Authentication domain ചേർക്കുക.</li><li><code>.env.example</code> പകർത്തി <code>.env.local</code> ആക്കി Firebase values ചേർക്കുക.</li><li><code>npm install</code>, തുടർന്ന് <code>npm run dev</code> പ്രവർത്തിപ്പിക്കുക.</li></ol></div><small>Firebase keys client configuration ആണ്. Service-account key ഒരിക്കലും ഇവിടെ ചേർക്കരുത്.</small></div>;

  if (!user) return <div className="login-screen"><div className="login-art"><div className="orb orb-one"/><div className="orb orb-two"/><div className="art-copy"><div className="brand-lockup"><div className="brand-mark">T</div><b>TEX<span>CHAT</span></b></div><h1>Conversations<br/>that move <em>you.</em></h1><p>നിന്റെ ആളുകളുമായി, നിന്റെ സ്വന്തം ഇടത്ത്.</p><div className="art-footer"><span><i/> PRIVATE BY DESIGN</span><span>01 / CONNECT</span></div></div></div><div className="login-panel"><div className="login-top"><span>WELCOME TO TEX CHAT</span><span className="secure"><ShieldCheck size={14}/> SECURE SIGN IN</span></div><div className="login-content"><div className="mini-mark"><MessageCircle size={22}/></div><p className="eyebrow">YOUR DIGITAL LOUNGE</p><h2>Good to have<br/>you <em>here.</em></h2><p className="muted">തുടരാൻ Google അക്കൗണ്ട് ഉപയോഗിച്ച് സൈൻ ഇൻ ചെയ്യുക.</p><button className="google-button" onClick={login}><span className="google-g">G</span> Continue with Google <ArrowUpRight size={17}/></button>{error && <p className="error">{error}</p>}<p className="terms">തുടരുന്നതിലൂടെ സേവന നിബന്ധനകളും സ്വകാര്യതാ നയവും അംഗീകരിക്കുന്നു.</p></div><div className="login-bottom">© 2026 TEX CHAT <span>BUILT FOR REAL CONNECTIONS</span></div></div></div>;

  return <main className={light ? "app-shell light" : "app-shell"}>
    <aside className="sidebar">
      <div className="side-brand"><div className="brand-mark small">T</div><div><b>TEX<span>CHAT</span></b><small>MESSAGING SPACE</small></div><button className="icon-btn side-more" aria-label="More"><MoreHorizontal size={19}/></button></div>
      <div className="workspace-label">WORKSPACE <span>PERSONAL</span></div>
      <div className="side-search"><Search size={16}/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search conversations"/><kbd>⌘ K</kbd></div>
      <div className="section-heading"><span>MESSAGES</span><div style={{display:"flex",gap:3}}><button className="icon-btn" onClick={()=>setPeopleOpen(!peopleOpen)} title="New chat"><Plus size={17}/></button><button className="icon-btn" onClick={()=>setGroupOpen(true)} title="Create group"><Users size={16}/></button></div></div>
      <div className="chat-list">{filteredChats.map(c=><button key={c.id} className={"chat-item "+(active?.id===c.id?"selected":"")} onClick={()=>setActive(c)}><div className="avatar">{initials(c.title)}</div><div className="chat-meta"><b>{c.title}</b><span>{c.lastMessage || "Start a conversation"}</span></div><small> </small></button>)}{filteredChats.length===0 && <div className="empty-side">ഇതുവരെ സംഭാഷണങ്ങളില്ല.<br/>പുതിയ ചാറ്റ് ആരംഭിക്കൂ.</div>}</div>
      <div className="section-heading people-heading"><span>PEOPLE</span><span className="count">{people.length}</span></div>
      <div className="people-list">{people.slice(0,5).map(p=><button key={p.uid} className="person-item" onClick={()=>openChat(p)}><div className="avatar tiny">{p.photoURL?<img src={p.photoURL} alt=""/>:initials(p.displayName)}</div><span>{p.displayName}</span><i/></button>)}{people.length===0&&<p className="empty-side">മറ്റുള്ളവർ സൈൻ ഇൻ ചെയ്യുമ്പോൾ ഇവിടെ കാണാം.</p>}</div>
      <div className="side-bottom"><div className="user-card"><div className="avatar profile-avatar">{profile?.photoURL?<img src={profile.photoURL} alt=""/>:initials(user.displayName||"T")}</div><div className="user-meta"><b>{user.displayName}</b><span>Available</span></div><button className="icon-btn" onClick={()=>void logout()} title="Sign out"><LogOut size={16}/></button></div><div className="side-links"><span><Settings size={14}/> Settings</span><span><CircleHelp size={14}/> Help</span></div></div>
    </aside>
    <section className="main-panel">
      <header className="topbar"><div className="breadcrumb">TEX CHAT <span>/</span> <b>{active?.title || "MESSAGES"}</b></div><div className="top-actions"><span className="status-pill"><i/> ALL SYSTEMS READY</span><button className="icon-btn" onClick={()=>setLight(!light)} title="Toggle theme">{light?<Moon size={18}/>:<Sun size={18}/>}</button><button className="icon-btn"><MoreHorizontal size={19}/></button></div></header>
      {active ? <><div className="conversation-header"><div className="avatar large">{initials(active.title)}</div><div><h2>{active.title}</h2><p><i/> TEX CHAT MEMBER</p></div><div className="conversation-tools"><button className="icon-btn"><Search size={18}/></button><button className="icon-btn"><Users size={18}/></button><button className="icon-btn"><MoreHorizontal size={18}/></button></div></div><div className="message-area">{messages.length===0?<div className="first-message"><div className="first-icon"><MessageCircle size={25}/></div><h3>ഇവിടെ നിന്നാണ് തുടക്കം.</h3><p>ഒരു സന്ദേശം അയച്ച് സംഭാഷണം ആരംഭിക്കൂ.</p></div>:<>{messages.map(m=><div key={m.id} className={"message-row "+(m.senderId===user.uid?"mine":"")}><div className="message-bubble">{m.senderId!==user.uid&&<b className="sender-name">{m.senderName}</b>}{m.type === "image" && m.fileUrl ? <a href={m.fileUrl} target="_blank" rel="noreferrer"><img src={m.fileUrl} alt={m.fileName || "Shared image"} style={{maxWidth:"min(300px,60vw)",maxHeight:260,borderRadius:8,display:"block"}}/></a> : m.type === "file" && m.fileUrl ? <a href={m.fileUrl} target="_blank" rel="noreferrer" style={{display:"flex",gap:8,alignItems:"center",color:"inherit"}}><Paperclip size={17}/>{m.fileName || m.text}</a> : <p>{m.text}</p>}<div className="message-time">{new Date(m.createdAt).toLocaleTimeString([], {hour:"2-digit",minute:"2-digit"})} {m.senderId===user.uid&&<CheckCheck size={13}/>}</div></div></div>)}</>}</div><div className="composer-wrap"><div className="composer"><button className="icon-btn" title="Attachment" onClick={()=>fileInput.current?.click()}><Paperclip size={18}/></button><input ref={fileInput} hidden type="file" accept="image/*,video/*,audio/*,.pdf,.txt,.doc,.docx" onChange={e=>void uploadAttachment(e.target.files?.[0])}/><input value={draft} onChange={e=>setDraft(e.target.value)} onKeyDown={e=>{if(e.key==="Enter"&&!e.shiftKey){e.preventDefault();void sendMessage();}}} placeholder={uploading ? "ഫയൽ അപ്‌ലോഡ് ചെയ്യുന്നു..." : "Write a message..."} disabled={uploading} /><button className="icon-btn" title="Emoji"><Smile size={18}/></button><button className="send-btn" onClick={()=>void sendMessage()} disabled={!draft.trim()}><Send size={17}/></button></div><div className="composer-hint">ENTER TO SEND <span>•</span> SHIFT + ENTER FOR NEW LINE</div></div></> : <div className="welcome-panel"><div className="welcome-grid"/><div className="welcome-content"><div className="welcome-icon"><MessageCircle size={30}/></div><p className="eyebrow">A BETTER WAY TO TALK</p><h1>Make room for<br/><em>good conversations.</em></h1><p>ഒരു സംഭാഷണം തിരഞ്ഞെടുക്കൂ, അല്ലെങ്കിൽ പുതിയൊന്ന് ആരംഭിക്കൂ.</p><button className="primary-button" onClick={()=>setPeopleOpen(true)}>Start a conversation <ArrowUpRight size={16}/></button><div className="welcome-note"><span><ShieldCheck size={14}/> PRIVATE CHATS</span><span><Check size={14}/> REAL-TIME SYNC</span></div></div></div>}
      {error&&<div className="toast-error"><span>{error}</span><button onClick={()=>setError("")}><X size={15}/></button></div>}
    </section>
    {groupOpen&&<div className="modal-backdrop" onClick={()=>setGroupOpen(false)}><div className="people-modal" onClick={e=>e.stopPropagation()}><div className="modal-head"><div><p className="eyebrow">YOUR CREW, YOUR SPACE</p><h2>Create a group.</h2></div><button className="icon-btn" onClick={()=>setGroupOpen(false)}><X size={19}/></button></div><input className="group-name-input" value={groupName} onChange={e=>setGroupName(e.target.value)} placeholder="Give your group a name"/><p className="group-label">ADD MEMBERS</p><div className="modal-people">{people.map(p=><label key={p.uid} className="group-person"><input type="checkbox" checked={selectedMembers.includes(p.uid)} onChange={e=>setSelectedMembers(old=>e.target.checked?[...old,p.uid]:old.filter(id=>id!==p.uid))}/><div className="avatar">{p.photoURL?<img src={p.photoURL} alt=""/>:initials(p.displayName)}</div><div><b>{p.displayName}</b><span>{p.email}</span></div></label>)}{people.length===0&&<p className="empty-side">മറ്റുള്ളവർ സൈൻ ഇൻ ചെയ്താൽ ഇവിടെ കാണാം.</p>}</div><button className="create-group-btn" disabled={!groupName.trim()||selectedMembers.length===0} onClick={()=>void createGroup()}>Create group <ArrowUpRight size={16}/></button></div></div>}
    {peopleOpen&&<div className="modal-backdrop" onClick={()=>setPeopleOpen(false)}><div className="people-modal" onClick={e=>e.stopPropagation()}><div className="modal-head"><div><p className="eyebrow">NEW CONVERSATION</p><h2>Find your people.</h2></div><button className="icon-btn" onClick={()=>setPeopleOpen(false)}><X size={19}/></button></div><div className="modal-search"><Search size={17}/><input autoFocus placeholder="Search name or email..." value={search} onChange={e=>setSearch(e.target.value)}/></div><div className="modal-people">{filteredPeople.map(p=><button key={p.uid} onClick={()=>void openChat(p)}><div className="avatar">{p.photoURL?<img src={p.photoURL} alt=""/>:initials(p.displayName)}</div><div><b>{p.displayName}</b><span>{p.email}</span></div><ArrowUpRight size={17}/></button>)}{filteredPeople.length===0&&<p className="empty-side">ഉപയോക്താക്കളെ കണ്ടെത്താനായില്ല.</p>}</div></div></div>}
  </main>;
}
