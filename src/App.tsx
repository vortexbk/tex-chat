import { useEffect, useMemo, useRef, useState, type PointerEvent } from "react";
import { createClient, type User } from "@supabase/supabase-js";
import { Capacitor } from "@capacitor/core";
import { App as CapacitorApp } from "@capacitor/app";
import { Browser } from "@capacitor/browser";
import { ArrowLeft, ArrowUpRight, Bot, Camera, Eye, EyeOff, CheckCheck, Clock3, Copy, Edit3, Heart, Languages, LogOut, MessageCircle, Mic, Moon, MoreHorizontal, Paperclip, Pin, Plus, Reply, Search, Send, ShieldCheck, Smile, Sparkles, Square, Sun, Trash2, Users, WandSparkles, X, Settings2, ChevronRight, Bell, Lock, Palette, Database, Accessibility, ListChecks, MessageSquare, Pencil, Eraser, Undo2, Play, Pause, Phone, PhoneOff, Video, MicOff, CameraOff } from "lucide-react";
import type { ChatMessage, ChatUser, Conversation } from "./types";

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const anon = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;
const supabase = url && anon ? createClient(url, anon, { auth: { flowType: "pkce", detectSessionInUrl: true, persistSession: true, autoRefreshToken: true } }) : null;
const OWNER_USER_ID = "134c9116-3300-49fd-819a-c499c0aec02a";
const APP_VERSION = "0.2.0";
const initials = (name: string) => (name || "T").split(" ").slice(0, 2).map(x => x[0]).join("").toUpperCase();
const wallpaperOptions = [{ id: "none", label: "Default", background: "" }, { id: "mint", label: "Soft mint", background: "linear-gradient(135deg,#dcefe3,#edf6ef)" }, { id: "dusk", label: "Dusk", background: "linear-gradient(135deg,#d9d7ef,#eee8f4)" }, { id: "sand", label: "Warm sand", background: "linear-gradient(135deg,#f1e4d2,#f8efe4)" }, { id: "ocean", label: "Ocean", background: "linear-gradient(135deg,#d7e8f0,#eaf2f5)" }];
type MomentItem = { id: string; user_id: string; text: string; media_path: string | null; background: string; created_at: string; expires_at: string; display_name: string; avatar_url: string; media_url?: string; like_count: number; liked_by_me: boolean };
type OwnerManagedUser = { id: string; email: string; created_at: string; last_sign_in_at: string | null; display_name: string; avatar_url: string; online: boolean; last_seen: string | null; suspended: boolean; suspended_until: string | null; reason: string };
type CallSessionRow = {
  id: string;
  conversation_id: string;
  caller_id: string;
  callee_id: string;
  call_type: "audio" | "video";
  status: "ringing" | "accepted" | "rejected" | "ended" | "missed";
  created_at: string;
  updated_at: string;
  ended_at: string | null;
  caller_name?: string;
};
type CallSignalRow = {
  id: number;
  call_id: string;
  sender_id: string;
  recipient_id: string;
  signal_type: "offer" | "answer" | "ice-candidate";
  payload: Record<string, unknown>;
};

function formatVoiceTime(seconds: number) {
  const safe = Math.max(0, Math.floor(seconds || 0));
  return Math.floor(safe / 60) + ":" + String(safe % 60).padStart(2, "0");
}

function VoiceMessagePlayer({ src }: { src: string }) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [current, setCurrent] = useState(0);
  const [duration, setDuration] = useState(0);
  const [playbackError, setPlaybackError] = useState("");
  const bars = [22, 44, 31, 66, 48, 82, 37, 58, 25, 72, 43, 90, 52, 34, 68, 42, 78, 28, 55, 86, 39, 62, 30, 74, 47, 92, 35, 60];

  async function togglePlayback() {
    const audio = audioRef.current;
    if (!audio) return;
    setPlaybackError("");
    if (audio.paused) {
      try { await audio.play(); }
      catch { setPlaybackError("Could not play this voice message."); }
    } else {
      audio.pause();
    }
  }

  function seek(value: number) {
    setCurrent(value);
    if (audioRef.current) audioRef.current.currentTime = value;
  }

  return <div className={"voice-player" + (playing ? " is-playing" : "")}>
    <button className="voice-player-play" onClick={()=>void togglePlayback()} aria-label={playing ? "Pause voice message" : "Play voice message"}>
      {playing ? <Pause size={17}/> : <Play size={17}/>}
    </button>
    <div className="voice-player-content">
      <div className="voice-waveform" aria-hidden="true">
        {bars.map((height, index)=><span key={index} style={{height: height + "%", animationDelay: (index * 32) + "ms"}}/>)}
      </div>
      <input className="voice-player-seek" type="range" min="0" max={Math.max(duration, 0.1)} step="0.1" value={Math.min(current, duration || current)} onChange={e=>seek(Number(e.target.value))} aria-label="Voice message position" disabled={!duration}/>
      <div className="voice-player-meta"><span>{formatVoiceTime(current)} / {formatVoiceTime(duration)}</span><span>VOICE MESSAGE</span></div>
    </div>
    <audio ref={audioRef} src={src} preload="metadata" onLoadedMetadata={e=>setDuration(Number.isFinite(e.currentTarget.duration) ? e.currentTarget.duration : 0)} onDurationChange={e=>setDuration(Number.isFinite(e.currentTarget.duration) ? e.currentTarget.duration : 0)} onTimeUpdate={e=>setCurrent(e.currentTarget.currentTime)} onPlay={()=>setPlaying(true)} onPause={()=>setPlaying(false)} onEnded={()=>{setPlaying(false);setCurrent(0);if(audioRef.current)audioRef.current.currentTime=0;}} onError={()=>setPlaybackError("This voice message could not be loaded.")}/>
    {playbackError&&<span className="voice-player-error">{playbackError}</span>}
  </div>;
}

type DoodleCanvasProps = { onClose: () => void; onSend: (file: File) => Promise<void> };
function DoodleCanvas({ onClose, onSend }: DoodleCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drawingRef = useRef(false);
  const historyRef = useRef<string[]>([]);
  const [color, setColor] = useState("#087e5b");
  const [brush, setBrush] = useState(5);
  const [eraser, setEraser] = useState(false);
  const [hasDrawing, setHasDrawing] = useState(false);
  const [sending, setSending] = useState(false);
  const colors = ["#087e5b", "#ffffff", "#111827", "#ef4444", "#f59e0b", "#3b82f6", "#a855f7", "#ec4899"];
  const point = (event: PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    return { x: (event.clientX - rect.left) * canvas.width / rect.width, y: (event.clientY - rect.top) * canvas.height / rect.height };
  };
  const start = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    historyRef.current.push(canvas.toDataURL("image/png"));
    if (historyRef.current.length > 20) historyRef.current.shift();
    canvas.setPointerCapture(event.pointerId);
    drawingRef.current = true;
    const p = point(event);
    ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineCap = "round"; ctx.lineJoin = "round";
    ctx.strokeStyle = eraser ? "#ffffff" : color; ctx.lineWidth = brush * (canvas.width / Math.max(1, canvas.clientWidth));
    ctx.lineTo(p.x + 0.01, p.y + 0.01); ctx.stroke();
    setHasDrawing(true);
  };
  const move = (event: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const p = point(event);
    ctx.lineTo(p.x, p.y); ctx.stroke();
  };
  const stop = () => { drawingRef.current = false; };
  const undo = () => {
    const canvas = canvasRef.current;
    const previous = historyRef.current.pop();
    if (!canvas || !previous) return;
    const ctx = canvas.getContext("2d");
    const image = new Image();
    image.onload = () => { ctx?.clearRect(0, 0, canvas.width, canvas.height); ctx?.drawImage(image, 0, 0, canvas.width, canvas.height); setHasDrawing(historyRef.current.length > 0); };
    image.src = previous;
  };
  const clear = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    historyRef.current.push(canvas.toDataURL("image/png"));
    canvas.getContext("2d")?.clearRect(0, 0, canvas.width, canvas.height);
    setHasDrawing(false);
  };
  const send = async () => {
    const canvas = canvasRef.current;
    if (!canvas || !hasDrawing || sending) return;
    setSending(true);
    const output = document.createElement("canvas");
    output.width = canvas.width; output.height = canvas.height;
    const outputContext = output.getContext("2d");
    if (!outputContext) { setSending(false); return; }
    outputContext.fillStyle = "#ffffff"; outputContext.fillRect(0, 0, output.width, output.height);
    outputContext.drawImage(canvas, 0, 0);
    output.toBlob(async blob => {
      if (!blob) { setSending(false); return; }
      await onSend(new File([blob], "TEX-CHAT-doodle.png", { type: "image/png" }));
      setSending(false);
    }, "image/png");
  };
  return <div className="doodle-backdrop" onClick={onClose}>
    <section className="doodle-panel" onClick={e => e.stopPropagation()}>
      <header className="doodle-header"><div><span className="eyebrow">TEX CHAT CREATIVE</span><h2>Doodle mode</h2><p>Draw something and share it in this chat.</p></div><button className="icon-btn" onClick={onClose} aria-label="Close doodle mode"><X size={19}/></button></header>
      <div className="doodle-toolbar"><div className="doodle-colors">{colors.map(c=><button key={c} className={color===c&&!eraser?"selected":""} style={{background:c}} onClick={()=>{setColor(c);setEraser(false);}} aria-label={"Choose "+c}/>)}</div><label className="doodle-brush">Size <input type="range" min="2" max="18" value={brush} onChange={e=>setBrush(Number(e.target.value))}/></label><button className={"doodle-tool "+(eraser?"active":"")} onClick={()=>setEraser(v=>!v)}><Eraser size={16}/> Eraser</button><button className="doodle-tool" onClick={undo}><Undo2 size={16}/> Undo</button><button className="doodle-tool" onClick={clear}>Clear</button></div>
      <div className="doodle-canvas-wrap"><canvas ref={canvasRef} width={1200} height={700} onPointerDown={start} onPointerMove={move} onPointerUp={stop} onPointerCancel={stop} onPointerLeave={stop} aria-label="Drawing canvas"/></div>
      <footer className="doodle-footer"><span>Draw with your finger or mouse</span><button className="create-group-btn" disabled={!hasDrawing||sending} onClick={()=>void send()}>{sending?"Sending...":"Send doodle"} <Send size={15}/></button></footer>
    </section>
  </div>;
}

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [siteSleepMode, setSiteSleepMode] = useState(false);
  const [siteSleepMessage, setSiteSleepMessage] = useState("TEX CHAT is taking a short break. We will be back soon.");
  const [siteControlLoaded, setSiteControlLoaded] = useState(!supabase);
  const [siteControlOpen, setSiteControlOpen] = useState(false);
  const [ownerAccessRequested, setOwnerAccessRequested] = useState(false);
  const [savingSiteControl, setSavingSiteControl] = useState(false);
  const [siteControlError, setSiteControlError] = useState("");
  const [ownerTab, setOwnerTab] = useState<"website" | "users">("website");
  const [managedUsers, setManagedUsers] = useState<OwnerManagedUser[]>([]);
  const [managedUsersLoading, setManagedUsersLoading] = useState(false);
  const [managedUsersError, setManagedUsersError] = useState("");
  const [managedUserSearch, setManagedUserSearch] = useState("");
  const [suspensionReasonDraft, setSuspensionReasonDraft] = useState("");
  const [moderationBusy, setModerationBusy] = useState<string | null>(null);
  const [accountSuspension, setAccountSuspension] = useState<{ suspended_until: string | null; reason: string } | null>(null);
  const [suspensionCheckedUserId, setSuspensionCheckedUserId] = useState<string | null>(null);
  const [suspensionCheckError, setSuspensionCheckError] = useState("");
  const isSiteOwner = user?.id === OWNER_USER_ID;
  const [profile, setProfile] = useState<ChatUser | null>(null);
  const [viewingProfile, setViewingProfile] = useState<ChatUser | null>(null);
  const [doodleOpen, setDoodleOpen] = useState(false);
  const [people, setPeople] = useState<ChatUser[]>([]);
  const [chats, setChats] = useState<Conversation[]>([]);
  const [unreadCounts, setUnreadCounts] = useState<Record<string, number>>({});
  const [incomingNotice, setIncomingNotice] = useState<{ conversationId: string; title: string; text: string } | null>(null);
  const noticeTimerRef = useRef<number | null>(null);
  const [active, setActive] = useState<Conversation | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [messageReactions, setMessageReactions] = useState<Record<string, { emoji: string; count: number; mine: boolean }[]>>({});
  const [messageReads, setMessageReads] = useState<Record<string, string[]>>({});
  const [draft, setDraft] = useState("");
  const [replyingTo, setReplyingTo] = useState<ChatMessage | null>(null);
  const [forwardingMessage, setForwardingMessage] = useState<ChatMessage | null>(null);
  const [forwardingBusy, setForwardingBusy] = useState(false);
  const [messageSearchOpen, setMessageSearchOpen] = useState(false);
  const [messageSearch, setMessageSearch] = useState("");
  const [emojiOpen, setEmojiOpen] = useState(false);
  const [chatInfoOpen, setChatInfoOpen] = useState(false);
  const [chatMenuOpen, setChatMenuOpen] = useState(false);
  const [profileAbout, setProfileAbout] = useState("");
  const [profileStatus, setProfileStatus] = useState("Available");
  const [accountVisibility, setAccountVisibility] = useState<"private" | "public">("private");
  const [chatRequests, setChatRequests] = useState<{ id: string; sender: ChatUser }[]>([]);
  const [requestsOpen, setRequestsOpen] = useState(false);
  const [requestBusy, setRequestBusy] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [mobileChatFilter, setMobileChatFilter] = useState<"all" | "unread" | "groups">("all");
  const [peopleOpen, setPeopleOpen] = useState(false);
  const [groupOpen, setGroupOpen] = useState(false);
  const [groupName, setGroupName] = useState("");
  const [selectedMembers, setSelectedMembers] = useState<string[]>([]);
  const [addMembersOpen, setAddMembersOpen] = useState(false);
  const [selectedAdditionalMembers, setSelectedAdditionalMembers] = useState<string[]>([]);
  const [addMembersSearch, setAddMembersSearch] = useState("");
  const [addingMembers, setAddingMembers] = useState(false);
  const [clearingEveryone, setClearingEveryone] = useState(false);
  const [loading, setLoading] = useState(true);
  const [introVisible, setIntroVisible] = useState(true);
  const [error, setError] = useState("");
  const [light, setLight] = useState(() => localStorage.getItem("tex-chat-theme") === "light");
  const [profileOpen, setProfileOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsSection, setSettingsSection] = useState("main");
  const [notificationsEnabled, setNotificationsEnabled] = useState(() => localStorage.getItem("tex-chat-notifications") !== "off");
  const [reducedMotion, setReducedMotion] = useState(() => localStorage.getItem("tex-chat-reduced-motion") === "on");
  const [chatWallpaper, setChatWallpaper] = useState(() => localStorage.getItem("tex-chat-wallpaper") || "none");
  const [customWallpaper, setCustomWallpaper] = useState(() => localStorage.getItem("tex-chat-custom-wallpaper") || "");
  const wallpaperInput = useRef<HTMLInputElement>(null);
  useEffect(() => { localStorage.setItem("tex-chat-wallpaper", chatWallpaper); }, [chatWallpaper]);
  const saveCustomWallpaper = (file?: File) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) { setError("Please choose an image file."); return; }
    if (file.size > 1500000) { setError("Choose an image smaller than 1.5 MB."); return; }
    const reader = new FileReader();
    reader.onload = () => {
      const data = String(reader.result || "");
      try { localStorage.setItem("tex-chat-custom-wallpaper", data); setCustomWallpaper(data); setChatWallpaper("custom"); }
      catch { setError("This image could not be saved on this device. Try a smaller image."); }
    };
    reader.onerror = () => setError("Could not read that image.");
    reader.readAsDataURL(file);
  };
  useEffect(() => { localStorage.setItem("tex-chat-notifications", notificationsEnabled ? "on" : "off"); }, [notificationsEnabled]);
  useEffect(() => { localStorage.setItem("tex-chat-reduced-motion", reducedMotion ? "on" : "off"); document.documentElement.classList.toggle("tex-reduced-motion", reducedMotion); return () => document.documentElement.classList.remove("tex-reduced-motion"); }, [reducedMotion]);
  const [checkingUpdates, setCheckingUpdates] = useState(false);
  const [updateInfo, setUpdateInfo] = useState<{ latestVersion: string; apkUrl?: string; releaseNotes?: string[] } | null>(null);
  const [updateMessage, setUpdateMessage] = useState("");
  const [profileName, setProfileName] = useState("");
  const [savingProfile, setSavingProfile] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const avatarInput = useRef<HTMLInputElement>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const googleOAuthCallbackHandledRef = useRef(false);
  const [displayName, setDisplayName] = useState("");
  const [mode, setMode] = useState<"login" | "signup">("signup");
  const [uploading, setUploading] = useState(false);
  const [recordingVoice, setRecordingVoice] = useState(false);
  const [voiceElapsedSeconds, setVoiceElapsedSeconds] = useState(0);
  const [incomingCall, setIncomingCall] = useState<CallSessionRow | null>(null);
  const [activeCall, setActiveCall] = useState<CallSessionRow | null>(null);
  const [acceptingCall, setAcceptingCall] = useState(false);
  const [callPhase, setCallPhase] = useState<"idle" | "calling" | "connecting" | "connected" | "ended">("idle");
  const [callError, setCallError] = useState("");
  const [callLocalStream, setCallLocalStream] = useState<MediaStream | null>(null);
  const [callRemoteStream, setCallRemoteStream] = useState<MediaStream | null>(null);
  const [callMuted, setCallMuted] = useState(false);
  const [callCameraOff, setCallCameraOff] = useState(false);
  const [callElapsedSeconds, setCallElapsedSeconds] = useState(0);
  const [callRingtone, setCallRingtone] = useState(() => localStorage.getItem("tex-chat-call-ringtone") || "classic");
  useEffect(() => { localStorage.setItem("tex-chat-call-ringtone", callRingtone); }, [callRingtone]);
  const playRingtonePreview = () => {
    try {
      const AudioContextClass = window.AudioContext || (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioContextClass) return;
      const ctx = new AudioContextClass();
      const patterns: Record<string, number[]> = { classic: [660, 880], gentle: [523, 659], pulse: [740, 988, 740] };
      const notes = patterns[callRingtone] || patterns.classic;
      notes.forEach((frequency, index) => {
        const oscillator = ctx.createOscillator();
        const gain = ctx.createGain();
        oscillator.type = "sine";
        oscillator.frequency.value = frequency;
        gain.gain.setValueAtTime(0.0001, ctx.currentTime + index * 0.22);
        gain.gain.exponentialRampToValueAtTime(0.12, ctx.currentTime + index * 0.22 + 0.025);
        gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + index * 0.22 + 0.18);
        oscillator.connect(gain); gain.connect(ctx.destination);
        oscillator.start(ctx.currentTime + index * 0.22);
        oscillator.stop(ctx.currentTime + index * 0.22 + 0.2);
      });
      window.setTimeout(() => void ctx.close(), notes.length * 250 + 300);
    } catch { /* Audio preview is optional when browser audio is unavailable. */ }
  };
  useEffect(() => {
    if (!incomingCall || activeCall) return;
    let stopped = false;
    let timer: number | undefined;
    let ctx: AudioContext | undefined;
    const play = () => {
      if (stopped) return;
      try {
        const AudioContextClass = window.AudioContext || (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!AudioContextClass) return;
        if (!ctx) ctx = new AudioContextClass();
        if (ctx.state === "suspended") void ctx.resume();
        const patterns: Record<string, number[]> = { classic: [660, 880], gentle: [523, 659], pulse: [740, 988, 740] };
        const notes = patterns[callRingtone] || patterns.classic;
        notes.forEach((frequency, index) => {
          const oscillator = ctx!.createOscillator();
          const gain = ctx!.createGain();
          oscillator.type = "sine"; oscillator.frequency.value = frequency;
          const start = ctx!.currentTime + index * 0.2;
          gain.gain.setValueAtTime(0.0001, start);
          gain.gain.exponentialRampToValueAtTime(0.10, start + 0.025);
          gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.17);
          oscillator.connect(gain); gain.connect(ctx!.destination);
          oscillator.start(start); oscillator.stop(start + 0.19);
        });
      } catch { /* Ignore unavailable audio output. */ }
    };
    play();
    timer = window.setInterval(play, 1800);
    return () => { stopped = true; if (timer !== undefined) window.clearInterval(timer); if (ctx) void ctx.close(); };
  }, [incomingCall?.id, activeCall?.id, callRingtone]);

  const callPeerRef = useRef<RTCPeerConnection | null>(null);
  const callSignalsChannelRef = useRef<ReturnType<NonNullable<typeof supabase>["channel"]> | null>(null);
  const callLocalStreamRef = useRef<MediaStream | null>(null);
  const callRemoteStreamRef = useRef<MediaStream | null>(null);
  const pendingCallIceRef = useRef<RTCIceCandidateInit[]>([]);
  const processedCallSignalsRef = useRef<Set<number>>(new Set());
  const callRemoteVideoRef = useRef<HTMLVideoElement>(null);
  const callLocalVideoRef = useRef<HTMLVideoElement>(null);
  const callRemoteAudioRef = useRef<HTMLAudioElement>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const voiceChunksRef = useRef<Blob[]>([]);
  const voiceStreamRef = useRef<MediaStream | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const [momentsOpen, setMomentsOpen] = useState(false);
  const [momentComposerOpen, setMomentComposerOpen] = useState(false);
  const [moments, setMoments] = useState<MomentItem[]>([]);
  const [viewingMoment, setViewingMoment] = useState<MomentItem | null>(null);
  const [momentText, setMomentText] = useState("");
  const [momentFile, setMomentFile] = useState<File | null>(null);
  const [momentBackground, setMomentBackground] = useState("#087e5b");
  const [momentBusy, setMomentBusy] = useState(false);
  const momentFileInput = useRef<HTMLInputElement>(null);
  const [aiOpen, setAiOpen] = useState(false);
  const [aiInput, setAiInput] = useState("");
  const [aiMode, setAiMode] = useState<"ask" | "rewrite" | "translate" | "summarize" | "smart">("ask");
  const [aiMessages, setAiMessages] = useState<{ role: "user" | "assistant"; text: string }[]>([]);
  const [aiBusy, setAiBusy] = useState(false);
  const aiEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!recordingVoice) { setVoiceElapsedSeconds(0); return; }
    const timer = window.setInterval(() => setVoiceElapsedSeconds(value => value + 1), 1000);
    return () => window.clearInterval(timer);
  }, [recordingVoice]);

  useEffect(() => { localStorage.setItem("tex-chat-theme", light ? "light" : "dark"); }, [light]);

  useEffect(() => {
    const introTimer = window.setTimeout(() => setIntroVisible(false), 2400);
    return () => window.clearTimeout(introTimer);
  }, []);

  useEffect(() => {
    if (!supabase || !Capacitor.isNativePlatform()) return;
    let cancelled = false;
    let listenerHandle: { remove: () => Promise<void> } | undefined;

    const handleOAuthCallback = async (callbackUrl: string) => {
      try {
        const callback = new URL(callbackUrl);
        if (callback.protocol !== "com.vortexbk.texchat:" || callback.hostname !== "login-callback") return;
        if (googleOAuthCallbackHandledRef.current) return;
        googleOAuthCallbackHandledRef.current = true;

        await Browser.close().catch(() => undefined);
        const callbackError = callback.searchParams.get("error_description") || callback.searchParams.get("error");
        if (callbackError) throw new Error(callbackError);

        const code = callback.searchParams.get("code");
        if (!code) throw new Error("Google sign-in returned without an authorization code.");

        const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);
        if (exchangeError) throw exchangeError;
        setError("");
      } catch (callbackError) {
        setError(callbackError instanceof Error ? callbackError.message : "Google sign-in could not be completed.");
      } finally {
        setGoogleLoading(false);
      }
    };

    void CapacitorApp.addListener("appUrlOpen", ({ url: callbackUrl }) => {
      void handleOAuthCallback(callbackUrl);
    }).then(handle => {
      if (cancelled) void handle.remove();
      else listenerHandle = handle;
    });

    void CapacitorApp.getLaunchUrl().then(launch => {
      if (launch?.url) void handleOAuthCallback(launch.url);
    }).catch(() => undefined);

    return () => {
      cancelled = true;
      if (listenerHandle) void listenerHandle.remove();
    };
  }, []);

  useEffect(() => {
    if (!supabase) { setLoading(false); setSiteControlLoaded(true); return; }
    let alive = true;
    const loadSiteControl = async () => {
      const { data, error: controlError } = await supabase.from("site_control").select("sleep_mode,sleep_message").eq("id", "main").maybeSingle();
      if (!alive) return;
      if (controlError) console.error("Could not load site controls:", controlError.message);
      if (data) {
        setSiteSleepMode(Boolean(data.sleep_mode));
        setSiteSleepMessage(data.sleep_message || "TEX CHAT is taking a short break. We will be back soon.");
      }
      setSiteControlLoaded(true);
    };
    void loadSiteControl();
    const channel = supabase.channel("tex-chat-site-control")
      .on("postgres_changes", { event: "*", schema: "public", table: "site_control", filter: "id=eq.main" }, payload => {
        const row = payload.new as { sleep_mode?: boolean; sleep_message?: string };
        if (typeof row.sleep_mode === "boolean") setSiteSleepMode(row.sleep_mode);
        if (typeof row.sleep_message === "string") setSiteSleepMessage(row.sleep_message);
      }).subscribe();
    supabase.auth.getSession().then(({ data }) => { setUser(data.session?.user ?? null); setLoading(false); });
    const { data } = supabase.auth.onAuthStateChange((_event, session) => setUser(session?.user ?? null));
    return () => { alive = false; data.subscription.unsubscribe(); void supabase!.removeChannel(channel); };
  }, []);

  useEffect(() => {
    if (!supabase || !user) {
      setIncomingCall(null);
      return;
    }
    let alive = true;
    const receiveIncoming = async (row: CallSessionRow) => {
      if (!alive || row.status !== "ringing" || row.callee_id !== user.id) return;
      const { data: callerProfile } = await supabase.from("profiles").select("display_name").eq("id", row.caller_id).maybeSingle();
      if (!alive) return;
      setIncomingCall({ ...row, caller_name: callerProfile?.display_name || "TEX CHAT member" });
    };
    const channel = supabase.channel("tex-chat-incoming-calls-" + user.id)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "call_sessions", filter: "callee_id=eq." + user.id }, payload => {
        void receiveIncoming(payload.new as CallSessionRow);
      })
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "call_sessions", filter: "callee_id=eq." + user.id }, payload => {
        const row = payload.new as CallSessionRow;
        if (row.status !== "ringing") setIncomingCall(current => current?.id === row.id ? null : current);
      })
      .subscribe();
    const recentSince = new Date(Date.now() - 45000).toISOString();
    void supabase.from("call_sessions").select("*").eq("callee_id", user.id).eq("status", "ringing").gte("created_at", recentSince).order("created_at", { ascending: false }).limit(1)
      .then(({ data, error: callLoadError }) => {
        if (callLoadError) console.warn("Could not load incoming calls:", callLoadError.message);
        if (alive && data?.[0]) void receiveIncoming(data[0] as CallSessionRow);
      });
    return () => {
      alive = false;
      void supabase!.removeChannel(channel);
    };
  }, [user?.id]);

  useEffect(() => {
    if (!supabase || !user || !activeCall) return;
    const processed = processedCallSignalsRef.current;
    const handleSignal = async (signal: CallSignalRow) => {
      if (signal.recipient_id !== user.id || processed.has(signal.id)) return;
      processed.add(signal.id);
      const peer = callPeerRef.current;
      try {
        if (signal.signal_type === "answer" && peer && peer.signalingState === "have-local-offer") {
          await peer.setRemoteDescription(new RTCSessionDescription(signal.payload as unknown as RTCSessionDescriptionInit));
          const queued = pendingCallIceRef.current.splice(0);
          for (const candidate of queued) await peer.addIceCandidate(new RTCIceCandidate(candidate));
        } else if (signal.signal_type === "ice-candidate") {
          const candidate = signal.payload as RTCIceCandidateInit;
          if (peer?.remoteDescription) await peer.addIceCandidate(new RTCIceCandidate(candidate));
          else pendingCallIceRef.current.push(candidate);
        }
      } catch (signalError) {
        setCallError(signalError instanceof Error ? signalError.message : "Call connection signal failed.");
      }
    };
    const channel = supabase.channel("tex-chat-call-signals-" + activeCall.id + "-" + user.id)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "call_signals", filter: "call_id=eq." + activeCall.id }, payload => {
        void handleSignal(payload.new as CallSignalRow);
      })
      .subscribe(status => {
        if (status === "SUBSCRIBED") {
          void supabase.from("call_signals").select("*").eq("call_id", activeCall.id).eq("recipient_id", user.id).order("created_at", { ascending: true })
            .then(({ data, error: signalLoadError }) => {
              if (signalLoadError) setCallError(signalLoadError.message);
              (data || []).forEach(signal => void handleSignal(signal as CallSignalRow));
            });
        }
      });
    callSignalsChannelRef.current = channel;
    const statusChannel = supabase.channel("tex-chat-call-status-" + activeCall.id + "-" + user.id)
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "call_sessions", filter: "id=eq." + activeCall.id }, payload => {
        const row = payload.new as CallSessionRow;
        if (row.status === "accepted" && user.id === row.caller_id) setCallPhase("connecting");
        if (["rejected", "ended", "missed"].includes(row.status)) {
          setCallPhase("ended");
          setCallError(row.status === "rejected" ? "The call was declined." : row.status === "missed" ? "The call was not answered." : "The other person ended the call.");
          window.setTimeout(() => resetCallState(), 1300);
        }
      }).subscribe();
    return () => {
      if (callSignalsChannelRef.current === channel) callSignalsChannelRef.current = null;
      void supabase!.removeChannel(channel);
      void supabase!.removeChannel(statusChannel);
    };
  }, [activeCall?.id, user?.id]);

  useEffect(() => {
    if (!callRemoteStream) return;
    const remoteVideo = callRemoteVideoRef.current;
    const remoteAudio = callRemoteAudioRef.current;
    if (remoteVideo && activeCall?.call_type === "video") remoteVideo.srcObject = callRemoteStream;
    if (remoteAudio && activeCall?.call_type === "audio") remoteAudio.srcObject = callRemoteStream;
    if (remoteVideo && activeCall?.call_type === "video") void remoteVideo.play().catch(() => undefined);
    if (remoteAudio && activeCall?.call_type === "audio") void remoteAudio.play().catch(() => undefined);
  }, [callRemoteStream, activeCall?.call_type]);

  useEffect(() => {
    if (!callLocalStream || activeCall?.call_type !== "video" || !callLocalVideoRef.current) return;
    callLocalVideoRef.current.srcObject = callLocalStream;
    void callLocalVideoRef.current.play().catch(() => undefined);
  }, [callLocalStream, activeCall?.call_type]);

  useEffect(() => {
    if (callPhase !== "connected") {
      setCallElapsedSeconds(0);
      return;
    }
    const timer = window.setInterval(() => setCallElapsedSeconds(value => value + 1), 1000);
    return () => window.clearInterval(timer);
  }, [callPhase]);

  useEffect(() => {
    if (user && user.id !== OWNER_USER_ID) setOwnerAccessRequested(false);
  }, [user]);

  useEffect(() => {
    if (!supabase || !user) {
      setAccountSuspension(null);
      setSuspensionCheckError("");
      setSuspensionCheckedUserId(null);
      return;
    }
    let alive = true;
    const refreshSuspension = async () => {
      const { data, error: checkError } = await supabase!
        .from("user_suspensions")
        .select("suspended_until,reason")
        .eq("user_id", user.id)
        .maybeSingle();
      if (!alive) return;
      if (checkError) {
        setSuspensionCheckError("We could not verify account access. Please refresh and try again.");
        setSuspensionCheckedUserId(user.id);
        return;
      }
      const activeSuspension = data && (!data.suspended_until || new Date(data.suspended_until).getTime() > Date.now())
        ? { suspended_until: data.suspended_until, reason: data.reason || "" }
        : null;
      setAccountSuspension(activeSuspension);
      setSuspensionCheckError("");
      setSuspensionCheckedUserId(user.id);
    };
    setSuspensionCheckedUserId(null);
    void refreshSuspension();
    const timer = window.setInterval(() => void refreshSuspension(), 12000);
    const channel = supabase.channel("tex-chat-account-access-" + user.id)
      .on("postgres_changes", { event: "*", schema: "public", table: "user_suspensions" }, payload => {
        const changed = (payload.new as { user_id?: string } | null)?.user_id
          || (payload.old as { user_id?: string } | null)?.user_id;
        if (changed === user.id) void refreshSuspension();
      }).subscribe();
    return () => {
      alive = false;
      window.clearInterval(timer);
      void supabase!.removeChannel(channel);
    };
  }, [user]);

  async function loadManagedUsers() {
    if (!supabase || !isSiteOwner || managedUsersLoading) return;
    setManagedUsersLoading(true);
    setManagedUsersError("");
    const { data, error: invokeError } = await supabase.functions.invoke("user-moderation", { body: { action: "list" } });
    if (invokeError) setManagedUsersError(invokeError.message || "Could not load user accounts.");
    else if (data?.error) setManagedUsersError(data.error);
    else setManagedUsers(Array.isArray(data?.users) ? data.users as OwnerManagedUser[] : []);
    setManagedUsersLoading(false);
  }

  async function moderateUser(target: OwnerManagedUser, action: "suspend" | "restore") {
    if (!supabase || !isSiteOwner || moderationBusy) return;
    const description = action === "suspend"
      ? `Suspend ${target.display_name} (${target.email}) until you manually restore access? Only this account will be blocked. Their profile, account and chat history will not be deleted.`
      : `Restore access for ${target.display_name} (${target.email})?`;
    if (!window.confirm(description)) return;
    setModerationBusy(target.id);
    setManagedUsersError("");
    const body = action === "suspend"
      ? { action, target_user_id: target.id, reason: suspensionReasonDraft.trim() }
      : { action, target_user_id: target.id };
    const { data, error: invokeError } = await supabase.functions.invoke("user-moderation", { body });
    if (invokeError) setManagedUsersError(invokeError.message || "Could not update this account.");
    else if (data?.error) setManagedUsersError(data.error);
    else {
      setSuspensionReasonDraft("");
      await loadManagedUsers();
    }
    setModerationBusy(null);
  }

  async function saveSiteControl(nextSleepMode: boolean, nextMessage: string) {
    if (!supabase || !isSiteOwner || savingSiteControl) return;
    setSavingSiteControl(true);
    setSiteControlError("");
    const cleanMessage = nextMessage.trim().slice(0, 240) || "TEX CHAT is taking a short break. We will be back soon.";
    const { data, error: updateError } = await supabase.from("site_control")
      .update({ sleep_mode: nextSleepMode, sleep_message: cleanMessage, updated_at: new Date().toISOString(), updated_by: user!.id })
      .eq("id", "main")
      .select("sleep_mode,sleep_message")
      .single();
    if (updateError) setSiteControlError(updateError.message);
    else if (data) {
      setSiteSleepMode(Boolean(data.sleep_mode));
      setSiteSleepMessage(data.sleep_message);
      setSiteControlOpen(false);
    }
    setSavingSiteControl(false);
  }

  useEffect(() => {
    if (!supabase || !user) { setProfile(null); setPeople([]); setChats([]); return; }
    let alive = true;
    const load = async () => {
      const name = user.user_metadata.display_name || user.email?.split("@")[0] || "TEX User";
      const p = { id: user.id, display_name: name, email: user.email || "", online: true, last_seen: new Date().toISOString() };
      await supabase!.from("profiles").upsert(p);
      const { data: ownProfile } = await supabase!.from("profiles").select("avatar_url,account_visibility").eq("id", user.id).maybeSingle();
      setAccountVisibility(ownProfile?.account_visibility === "public" ? "public" : "private");
      if (!alive) return;
      setProfile({ uid: user.id, displayName: name, email: p.email, photoURL: ownProfile?.avatar_url || user.user_metadata.avatar_url || "" });
      setProfileAbout(user.user_metadata.about || "");
      setProfileStatus(user.user_metadata.profile_status || "Available");
      const [peopleRes, memberRes] = await Promise.all([
        supabase!.from("profiles").select("*").neq("id", user.id).order("display_name"),
        supabase!.from("conversation_members").select("conversation_id").eq("user_id", user.id)
      ]);
      if (peopleRes.error) setError(peopleRes.error.message);
      setPeople((peopleRes.data || []).map(x => ({ uid: x.id, displayName: x.display_name, email: x.email || "", photoURL: x.avatar_url || "", online: Boolean(x.online) && !!x.last_seen && Date.now() - new Date(x.last_seen).getTime() < 75000, lastSeen: x.last_seen ? new Date(x.last_seen).getTime() : undefined })));
      const { data: incomingRequests, error: requestError } = await supabase!.from("chat_requests").select("id,sender_id").eq("recipient_id", user.id).eq("status", "pending").order("created_at", { ascending: false });
      if (requestError) setError("Chat requests: " + requestError.message);
      const senderIds = [...new Set((incomingRequests || []).map((request: any) => request.sender_id))];
      const { data: senderProfiles } = senderIds.length ? await supabase!.from("profiles").select("id,display_name,email,avatar_url,online,last_seen").in("id", senderIds) : { data: [] as any[] };
      const senderMap = new Map((senderProfiles || []).map((p: any) => [p.id, p]));
      setChatRequests((incomingRequests || []).flatMap((request: any) => { const p: any = senderMap.get(request.sender_id); return p ? [{ id: request.id, sender: { uid: p.id, displayName: p.display_name || "TEX User", email: p.email || "", photoURL: p.avatar_url || "", online: Boolean(p.online), lastSeen: p.last_seen ? new Date(p.last_seen).getTime() : undefined } }] : []; }));
      const ids = (memberRes.data || []).map(x => x.conversation_id);
      if (ids.length) {
        const { data: convs, error: convError } = await supabase!.from("conversations").select("*, conversation_members(user_id,role,cleared_at)").in("id", ids).order("updated_at", { ascending: false });
        if (convError) setError(convError.message);
        setChats((convs || []).map(c => { const ownMembership = (c.conversation_members || []).find((m: {user_id:string}) => m.user_id === user.id); return { id: c.id, title: c.title, members: (c.conversation_members || []).map((m: {user_id:string}) => m.user_id), memberRoles: Object.fromEntries((c.conversation_members || []).map((m: {user_id:string;role?: "owner" | "admin" | "member"}) => [m.user_id, m.role || "member"])), isGroup: c.is_group, lastMessage: c.last_message || "", updatedAt: new Date(c.updated_at).getTime(), clearedAt: ownMembership?.cleared_at || null }; }));
        const { data: unreadMessages } = await supabase!.from("messages").select("id,conversation_id").in("conversation_id", ids).neq("sender_id", user.id);
        const unreadIds = (unreadMessages || []).map(m => m.id);
        if (unreadIds.length) {
          const { data: readRows } = await supabase!.from("message_reads").select("message_id").eq("user_id", user.id).in("message_id", unreadIds);
          const readSet = new Set((readRows || []).map(r => r.message_id));
          const counts: Record<string, number> = {};
          (unreadMessages || []).forEach(m => { if (!readSet.has(m.id)) counts[m.conversation_id] = (counts[m.conversation_id] || 0) + 1; });
          setUnreadCounts(counts);
        } else setUnreadCounts({});
      } else { setChats([]); setUnreadCounts({}); }
    };
    void load();
    return () => { alive = false; };
  }, [user]);

  // Keep our presence fresh and refresh other members' presence.
  useEffect(() => {
    if (!supabase || !user) return;
    let alive = true;
    const updateOwnPresence = async (online: boolean) => {
      await supabase!.from("profiles").update({ online, last_seen: new Date().toISOString() }).eq("id", user.id);
    };
    const refreshPeople = async () => {
      const { data } = await supabase!.from("profiles").select("id,online,last_seen").neq("id", user.id);
      if (!alive || !data) return;
      const presence = new Map(data.map((x: any) => [x.id, { online: Boolean(x.online) && !!x.last_seen && Date.now() - new Date(x.last_seen).getTime() < 75000, lastSeen: x.last_seen ? new Date(x.last_seen).getTime() : undefined }]));
      setPeople(old => old.map(p => ({ ...p, ...(presence.get(p.uid) || { online: false }) })));
    };
    const onVisibility = () => { void updateOwnPresence(document.visibilityState === "visible"); };
    void updateOwnPresence(document.visibilityState === "visible");
    void refreshPeople();
    const heartbeat = window.setInterval(() => {
      if (document.visibilityState === "visible") void updateOwnPresence(true);
    }, 25000);
    const refresh = window.setInterval(() => { void refreshPeople(); }, 15000);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      alive = false;
      window.clearInterval(heartbeat);
      window.clearInterval(refresh);
      document.removeEventListener("visibilitychange", onVisibility);
      void updateOwnPresence(false);
    };
  }, [user]);

  useEffect(() => {
    if (!supabase || !active || !user) { setMessages([]); setMessageReactions({}); setMessageReads({}); return; }
    setUnreadCounts(old => ({ ...old, [active.id]: 0 }));
    let alive = true;
    const load = async () => {
      let messageQuery = supabase!.from("messages").select("*").eq("conversation_id", active.id); if (active.clearedAt) messageQuery = messageQuery.gt("created_at", active.clearedAt); const { data, error: e } = await messageQuery.order("created_at");
      if (e) setError(e.message);
      if (alive) {
        setMessages((data || []).map(m => ({ id: m.id, text: m.text, senderId: m.sender_id, senderName: m.sender_name, createdAt: new Date(m.created_at).getTime(), type: m.type, fileUrl: m.file_url, fileName: m.file_name, replyToId: m.reply_to_id || undefined, editedAt: m.edited_at ? new Date(m.edited_at).getTime() : undefined, pinnedAt: m.pinned_at ? new Date(m.pinned_at).getTime() : undefined, pinnedBy: m.pinned_by || undefined })));
        const ids = (data || []).map(m => m.id);
        if (ids.length) {
          const [{ data: reactionRows, error: reactionError }, { data: readRows, error: readError }] = await Promise.all([
            supabase!.from("message_reactions").select("message_id,user_id,emoji").in("message_id", ids),
            supabase!.from("message_reads").select("message_id,user_id").eq("conversation_id", active.id)
          ]);
          if (reactionError) setError("Message reactions: " + reactionError.message);
          else if (alive) setMessageReactions(groupMessageReactions(reactionRows || [], user.id));
          if (readError) setError("Read receipts: " + readError.message);
          else if (alive) setMessageReads(groupMessageReads(readRows || []));
          await markIncomingMessagesRead((data || []).map(m => ({ id: m.id, sender_id: m.sender_id, conversation_id: active.id })));
        } else { setMessageReactions({}); setMessageReads({}); }
      }
    };
    void load();
    const channel = supabase.channel("texchat-messages-" + active.id).on("postgres_changes", { event: "INSERT", schema: "public", table: "messages", filter: "conversation_id=eq." + active.id }, payload => {
      const m = payload.new as Record<string, any>;
      setMessages(old => old.some(x => x.id === m.id) ? old : [...old, { id: m.id, text: m.text, senderId: m.sender_id, senderName: m.sender_name, createdAt: new Date(m.created_at).getTime(), type: m.type, fileUrl: m.file_url, fileName: m.file_name, replyToId: m.reply_to_id || undefined }]);
      if (m.sender_id !== user.id) void markIncomingMessagesRead([{ id: m.id, sender_id: m.sender_id, conversation_id: active.id }]);
    }).on("postgres_changes", { event: "INSERT", schema: "public", table: "message_reads", filter: "conversation_id=eq." + active.id }, payload => {
      const receipt = payload.new as { message_id: string; user_id: string };
      setMessageReads(old => {
        const current = old[receipt.message_id] || [];
        return current.includes(receipt.user_id) ? old : { ...old, [receipt.message_id]: [...current, receipt.user_id] };
      });
    }).on("postgres_changes", { event: "UPDATE", schema: "public", table: "messages", filter: "conversation_id=eq." + active.id }, payload => {
      const m = payload.new as Record<string, any>;
      setMessages(old => old.map(message => message.id === m.id ? { ...message, text: m.text, editedAt: m.edited_at ? new Date(m.edited_at).getTime() : message.editedAt, pinnedAt: m.pinned_at ? new Date(m.pinned_at).getTime() : undefined, pinnedBy: m.pinned_by || undefined } : message));
    }).on("postgres_changes", { event: "DELETE", schema: "public", table: "messages" }, payload => {
      const deleted = payload.old as Record<string, any>;
      if (deleted.conversation_id === active.id && deleted.id) {
        setMessages(old => old.filter(message => message.id !== deleted.id));
      }
    }).on("postgres_changes", { event: "*", schema: "public", table: "message_reactions" }, async () => {
      const { data: currentMessages } = await supabase!.from("messages").select("id").eq("conversation_id", active.id);
      const ids = (currentMessages || []).map(m => m.id);
      if (!ids.length) { setMessageReactions({}); return; }
      const { data: rows, error: reactionError } = await supabase!.from("message_reactions").select("message_id,user_id,emoji").in("message_id", ids);
      if (reactionError) setError("Message reactions: " + reactionError.message);
      else setMessageReactions(groupMessageReactions(rows || [], user.id));
    }).subscribe();
    return () => { alive = false; void supabase!.removeChannel(channel); };
  }, [active, user]);

  function groupMessageReads(rows: { message_id: string; user_id: string }[]) {
    const grouped: Record<string, string[]> = {};
    rows.forEach(row => {
      const current = grouped[row.message_id] || [];
      if (!current.includes(row.user_id)) grouped[row.message_id] = [...current, row.user_id];
    });
    return grouped;
  }

  async function markIncomingMessagesRead(rows: { id: string; sender_id: string; conversation_id: string }[]) {
    if (!supabase || !user) return;
    const unread = rows.filter(row => row.sender_id !== user.id);
    if (!unread.length) return;
    const receipts = unread.map(row => ({ message_id: row.id, conversation_id: row.conversation_id, user_id: user.id }));
    const { error: readError } = await supabase.from("message_reads").upsert(receipts, { onConflict: "message_id,user_id", ignoreDuplicates: true });
    if (readError) setError("Could not update read receipts: " + readError.message);
  }

  function groupMessageReactions(rows: { message_id: string; user_id: string; emoji: string }[], currentUserId: string) {
    const grouped: Record<string, { emoji: string; count: number; mine: boolean }[]> = {};
    rows.forEach(row => {
      const list = grouped[row.message_id] || [];
      const existing = list.find(item => item.emoji === row.emoji);
      if (existing) { existing.count += 1; if (row.user_id === currentUserId) existing.mine = true; }
      else list.push({ emoji: row.emoji, count: 1, mine: row.user_id === currentUserId });
      grouped[row.message_id] = list;
    });
    return grouped;
  }

  async function toggleMessageReaction(message: ChatMessage, emoji: string) {
    if (!supabase || !user) return;
    const current = messageReactions[message.id] || [];
    const existing = current.find(item => item.emoji === emoji);
    const previous = messageReactions;
    const next = existing?.mine
      ? current.map(item => item.emoji === emoji ? { ...item, count: Math.max(0, item.count - 1), mine: false } : item).filter(item => item.count > 0)
      : existing
        ? current.map(item => item.emoji === emoji ? { ...item, count: item.count + 1, mine: true } : item)
        : [...current, { emoji, count: 1, mine: true }];
    setMessageReactions(old => ({ ...old, [message.id]: next }));
    const result = existing?.mine
      ? await supabase.from("message_reactions").delete().eq("message_id", message.id).eq("user_id", user.id).eq("emoji", emoji)
      : await supabase.from("message_reactions").upsert({ message_id: message.id, user_id: user.id, emoji }, { onConflict: "message_id,user_id" });
    if (result.error) { setMessageReactions(previous); setError("Could not update reaction: " + result.error.message); }
  }

  useEffect(() => {
    if (!supabase || !user) return;
    const channel = supabase.channel("texchat-unread-global-" + user.id)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "messages" }, payload => {
        const m = payload.new as Record<string, any>;
        if (m.sender_id === user.id || m.conversation_id === active?.id) return;
        setUnreadCounts(old => ({ ...old, [m.conversation_id]: (old[m.conversation_id] || 0) + 1 }));
        const chat = chats.find(item => item.id === m.conversation_id);
        setIncomingNotice({ conversationId: m.conversation_id, title: chat?.title || m.sender_name || "New message", text: m.text || (m.type === "image" ? "Photo" : m.type === "audio" ? "Voice message" : "New attachment") });
        if (noticeTimerRef.current) window.clearTimeout(noticeTimerRef.current);
        noticeTimerRef.current = window.setTimeout(() => setIncomingNotice(null), 5000);
      }).subscribe();
    return () => { void supabase!.removeChannel(channel); if (noticeTimerRef.current) window.clearTimeout(noticeTimerRef.current); };
  }, [user, active?.id, chats]);

  const filteredPeople = useMemo(() => people.filter(p => (p.displayName + " " + p.email).toLowerCase().includes(search.toLowerCase())), [people, search]);
  const filteredChats = useMemo(() => chats.filter(c => c.title.toLowerCase().includes(search.toLowerCase()) && (mobileChatFilter === "all" || (mobileChatFilter === "unread" ? (unreadCounts[c.id] || 0) > 0 : c.isGroup))), [chats, search, mobileChatFilter, unreadCounts]);
  const visibleMessages = useMemo(() => messages.filter(m => !messageSearch.trim() || (m.text + " " + m.senderName).toLowerCase().includes(messageSearch.toLowerCase())), [messages, messageSearch]);
  const activePerson = active && !active.isGroup ? people.find(p => p.uid !== user?.id && active.members.includes(p.uid)) : null;
  const presenceLabel = (person?: ChatUser | null) => {
    if (!person) return "TEX CHAT MEMBER";
    if (person.online) return "Online";
    if (!person.lastSeen) return "Offline";
    const minutes = Math.max(1, Math.floor((Date.now() - person.lastSeen) / 60000));
    if (minutes < 60) return `Last seen ${minutes}m ago`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `Last seen ${hours}h ago`;
    return "Offline";
  };

  function resetCallState() {
    callPeerRef.current?.close();
    callPeerRef.current = null;
    callLocalStreamRef.current?.getTracks().forEach(track => track.stop());
    callLocalStreamRef.current = null;
    callRemoteStreamRef.current = null;
    pendingCallIceRef.current = [];
    processedCallSignalsRef.current.clear();
    setCallLocalStream(null);
    setCallRemoteStream(null);
    setCallMuted(false);
    setCallCameraOff(false);
    setCallElapsedSeconds(0);
    setCallPhase("idle");
    setActiveCall(null);
  }

  function createCallPeerConnection(call: CallSessionRow, stream: MediaStream) {
    if (!supabase || !user) throw new Error("Sign in before starting a call.");
    const recipientId = call.caller_id === user.id ? call.callee_id : call.caller_id;
    const peer = new RTCPeerConnection({
      iceServers: [
        { urls: "stun:stun.l.google.com:19302" },
        { urls: "stun:stun1.l.google.com:19302" }
      ],
      iceCandidatePoolSize: 8
    });
    stream.getTracks().forEach(track => peer.addTrack(track, stream));
    peer.onicecandidate = event => {
      if (!event.candidate) return;
      void supabase.from("call_signals").insert({
        call_id: call.id,
        sender_id: user.id,
        recipient_id: recipientId,
        signal_type: "ice-candidate",
        payload: event.candidate.toJSON()
      }).then(({ error: insertError }) => {
        if (insertError) setCallError(insertError.message);
      });
    };
    peer.ontrack = event => {
      const remote = event.streams?.[0] || new MediaStream([event.track]);
      callRemoteStreamRef.current = remote;
      setCallRemoteStream(remote);
    };
    peer.onconnectionstatechange = () => {
      if (peer.connectionState === "connected") setCallPhase("connected");
      else if (["new", "connecting", "disconnected"].includes(peer.connectionState)) setCallPhase("connecting");
      else if (peer.connectionState === "failed") setCallError("Call connection failed. Try another network and call again.");
    };
    callPeerRef.current = peer;
    return peer;
  }

  async function startCall(callType: "audio" | "video") {
    if (!supabase || !user || !active) return;
    if (active.isGroup) { setError("Voice and video calls are currently available in one-to-one chats."); return; }
    if (activeCall || incomingCall) { setError("Finish the current call before starting another one."); return; }
    const calleeId = active.members.find(memberId => memberId !== user.id);
    if (!calleeId) { setError("Could not find the other member in this conversation."); return; }
    let stream: MediaStream | null = null;
    let createdCall: CallSessionRow | null = null;
    try {
      if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) throw new Error("Microphone and camera access requires the secure HTTPS app.");
      stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true },
        video: callType === "video" ? { facingMode: "user", width: { ideal: 1280 }, height: { ideal: 720 } } : false
      });
      callLocalStreamRef.current = stream;
      setCallLocalStream(stream);
      const { data, error: createError } = await supabase.from("call_sessions").insert({
        conversation_id: active.id,
        caller_id: user.id,
        callee_id: calleeId,
        call_type: callType,
        status: "ringing"
      }).select("*").single();
      if (createError || !data) throw createError || new Error("Could not create the call.");
      createdCall = data as CallSessionRow;
      const peer = createCallPeerConnection(createdCall, stream);
      setActiveCall(createdCall);
      setCallPhase("calling");
      const offer = await peer.createOffer();
      await peer.setLocalDescription(offer);
      const { error: offerError } = await supabase.from("call_signals").insert({
        call_id: createdCall.id,
        sender_id: user.id,
        recipient_id: calleeId,
        signal_type: "offer",
        payload: peer.localDescription?.toJSON() || offer
      });
      if (offerError) throw offerError;
    } catch (callStartError) {
      if (createdCall) {
        await supabase.from("call_sessions").update({ status: "missed", ended_at: new Date().toISOString(), updated_at: new Date().toISOString() }).eq("id", createdCall.id);
      }
      stream?.getTracks().forEach(track => track.stop());
      callLocalStreamRef.current = null;
      setCallLocalStream(null);
      resetCallState();
      setError(callStartError instanceof Error ? callStartError.message : "Could not start the call.");
    }
  }

  async function acceptIncomingCall() {
    if (!supabase || !user || !incomingCall || activeCall || acceptingCall) return;
    const call = incomingCall;
    setAcceptingCall(true);
    setCallError("");
    setCallPhase("connecting");
    let stream: MediaStream | null = null;
    try {
      if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) throw new Error("Microphone and camera access requires the secure HTTPS app.");
      stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true },
        video: call.call_type === "video" ? { facingMode: "user", width: { ideal: 1280 }, height: { ideal: 720 } } : false
      });
      callLocalStreamRef.current = stream;
      setCallLocalStream(stream);
      const peer = createCallPeerConnection(call, stream);

      // The caller creates the call row before it writes the WebRTC offer.
      // Wait briefly for that offer instead of rejecting a valid call too early.
      let offerPayload: Record<string, unknown> | null = null;
      for (let attempt = 0; attempt < 24 && !offerPayload; attempt++) {
        const { data: offerRow, error: offerLoadError } = await supabase.from("call_signals")
          .select("payload").eq("call_id", call.id).eq("signal_type", "offer")
          .eq("sender_id", call.caller_id).order("created_at", { ascending: false })
          .limit(1).maybeSingle();
        if (offerLoadError) throw offerLoadError;
        if (offerRow?.payload) offerPayload = offerRow.payload as Record<string, unknown>;
        else await new Promise(resolve => window.setTimeout(resolve, 250));
      }
      if (!offerPayload) throw new Error("The caller is still preparing the connection. Ask them to call again.");

      await peer.setRemoteDescription(new RTCSessionDescription(offerPayload as unknown as RTCSessionDescriptionInit));
      const queued = pendingCallIceRef.current.splice(0);
      for (const candidate of queued) await peer.addIceCandidate(new RTCIceCandidate(candidate));
      const answer = await peer.createAnswer();
      await peer.setLocalDescription(answer);
      const { error: answerError } = await supabase.from("call_signals").insert({
        call_id: call.id,
        sender_id: user.id,
        recipient_id: call.caller_id,
        signal_type: "answer",
        payload: peer.localDescription?.toJSON() || answer
      });
      if (answerError) throw answerError;
      const { error: statusError } = await supabase.from("call_sessions").update({ status: "accepted", updated_at: new Date().toISOString() }).eq("id", call.id);
      if (statusError) throw statusError;

      // Only replace the incoming-call screen after the answer has been sent.
      setActiveCall(call);
      setIncomingCall(null);
    } catch (acceptError) {
      await supabase.from("call_sessions").update({ status: "rejected", ended_at: new Date().toISOString(), updated_at: new Date().toISOString() }).eq("id", call.id);
      stream?.getTracks().forEach(track => track.stop());
      callLocalStreamRef.current = null;
      setCallLocalStream(null);
      setIncomingCall(null);
      resetCallState();
      setError(acceptError instanceof Error ? acceptError.message : "Could not answer the call.");
    } finally {
      setAcceptingCall(false);
    }
  }

  async function declineIncomingCall() {
    if (!supabase || !incomingCall) return;
    const call = incomingCall;
    setIncomingCall(null);
    const { error: declineError } = await supabase.from("call_sessions").update({ status: "rejected", ended_at: new Date().toISOString(), updated_at: new Date().toISOString() }).eq("id", call.id);
    if (declineError) setError(declineError.message);
  }

  async function endCall() {
    if (activeCall && supabase) {
      const { error: endError } = await supabase.from("call_sessions").update({ status: "ended", ended_at: new Date().toISOString(), updated_at: new Date().toISOString() }).eq("id", activeCall.id);
      if (endError) setError(endError.message);
    }
    resetCallState();
  }

  function toggleCallMute() {
    const next = !callMuted;
    callLocalStreamRef.current?.getAudioTracks().forEach(track => { track.enabled = !next; });
    setCallMuted(next);
  }

  function toggleCallCamera() {
    const next = !callCameraOff;
    callLocalStreamRef.current?.getVideoTracks().forEach(track => { track.enabled = !next; });
    setCallCameraOff(next);
  }

  async function loadMoments() {
    if (!supabase || !user) return;
    const { data, error: loadError } = await supabase.from("moments").select("*").gt("expires_at", new Date().toISOString()).order("created_at", { ascending: false });
    if (loadError) { setError(loadError.message); return; }
    const rows = data || [];
    const ids = [...new Set(rows.map((m: any) => m.user_id))];
    const { data: profilesData } = ids.length ? await supabase.from("profiles").select("id,display_name,avatar_url").in("id", ids) : { data: [] as any[] };
    const profileMap = new Map((profilesData || []).map((p: any) => [p.id, p]));
    const momentIds = rows.map((m: any) => m.id);
    const { data: likesData, error: likesError } = momentIds.length ? await supabase.from("moment_likes").select("moment_id,user_id").in("moment_id", momentIds) : { data: [] as any[], error: null };
    if (likesError) setError(likesError.message);
    const likesByMoment = new Map<string, { count: number; mine: boolean }>();
    (likesData || []).forEach((like: any) => {
      const current = likesByMoment.get(like.moment_id) || { count: 0, mine: false };
      current.count += 1;
      if (like.user_id === user.id) current.mine = true;
      likesByMoment.set(like.moment_id, current);
    });
    const hydrated = await Promise.all(rows.map(async (m: any) => {
      const p = profileMap.get(m.user_id);
      let media_url: string | undefined;
      if (m.media_path) {
        const { data: signed } = await supabase!.storage.from("moments").createSignedUrl(m.media_path, 60 * 60);
        media_url = signed?.signedUrl;
      }
      const likes = likesByMoment.get(m.id) || { count: 0, mine: false };
      return { ...m, display_name: p?.display_name || "TEX User", avatar_url: p?.avatar_url || "", media_url, like_count: likes.count, liked_by_me: likes.mine } as MomentItem;
    }));
    setMoments(hydrated);
  }

  useEffect(() => { if (momentsOpen && user) void loadMoments(); }, [momentsOpen, user]);

  async function publishMoment() {
    if (!supabase || !user || (!momentText.trim() && !momentFile)) return;
    setMomentBusy(true); setError("");
    let media_path: string | null = null;
    try {
      if (momentFile) {
        if (!momentFile.type.startsWith("image/")) throw new Error("Choose an image file.");
        if (momentFile.size > 10 * 1024 * 1024) throw new Error("Images must be 10 MB or smaller.");
        const safeName = momentFile.name.replace(/[^a-zA-Z0-9._-]/g, "_");
        media_path = user.id + "/" + Date.now() + "-" + safeName;
        const { error: uploadError } = await supabase.storage.from("moments").upload(media_path, momentFile, { contentType: momentFile.type });
        if (uploadError) throw uploadError;
      }
      const { error: insertError } = await supabase.from("moments").insert({ user_id: user.id, text: momentText.trim(), media_path, background: momentBackground });
      if (insertError) {
        if (media_path) await supabase.storage.from("moments").remove([media_path]);
        throw insertError;
      }
      setMomentText(""); setMomentFile(null); setMomentComposerOpen(false);
      await loadMoments();
    } catch (e) { setError(e instanceof Error ? e.message : "Could not publish this Moment."); }
    finally { setMomentBusy(false); }
  }

  async function toggleMomentLike(moment: MomentItem) {
    if (!supabase || !user) return;
    const wasLiked = moment.liked_by_me;
    const updated = { ...moment, liked_by_me: !wasLiked, like_count: Math.max(0, moment.like_count + (wasLiked ? -1 : 1)) };
    setMoments(old => old.map(item => item.id === moment.id ? updated : item));
    setViewingMoment(old => old?.id === moment.id ? updated : old);
    const result = wasLiked
      ? await supabase.from("moment_likes").delete().eq("moment_id", moment.id).eq("user_id", user.id)
      : await supabase.from("moment_likes").insert({ moment_id: moment.id, user_id: user.id });
    if (result.error) {
      setMoments(old => old.map(item => item.id === moment.id ? moment : item));
      setViewingMoment(old => old?.id === moment.id ? moment : old);
      setError(result.error.message);
    }
  }

  async function deleteMoment(moment: MomentItem) {
    if (!supabase || moment.user_id !== user?.id) return;
    const { error: deleteError } = await supabase.from("moments").delete().eq("id", moment.id);
    if (deleteError) { setError(deleteError.message); return; }
    if (moment.media_path) await supabase.storage.from("moments").remove([moment.media_path]);
    setViewingMoment(null);
    await loadMoments();
  }

  async function login() {
    if (!supabase) return;
    setError("");
    const result = mode === "signup"
      ? await supabase.auth.signUp({ email, password, options: { data: { display_name: displayName.trim() || email.split("@")[0] } } })
      : await supabase.auth.signInWithPassword({ email, password });
    if (result.error) setError(result.error.message);
    else if (mode === "signup" && !result.data.session) setError("Open the email confirmation link to verify your account.");
  }
  async function loginWithGoogle() {
    if (!supabase || googleLoading) return;
    setError("");
    setGoogleLoading(true);
    googleOAuthCallbackHandledRef.current = false;
    const isNative = Capacitor.isNativePlatform();

    try {
      const { data, error: oauthError } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: isNative ? "com.vortexbk.texchat://login-callback" : window.location.origin,
          queryParams: { prompt: "select_account" },
          ...(isNative ? { skipBrowserRedirect: true } : {})
        }
      });
      if (oauthError) throw oauthError;

      if (isNative) {
        if (!data.url) throw new Error("Could not start Google sign-in. Please try again.");
        await Browser.open({ url: data.url });
      }
    } catch (oauthError) {
      setError(oauthError instanceof Error ? oauthError.message : "Google sign-in could not be started.");
      setGoogleLoading(false);
    }
  }
  async function logout() { if (supabase) { if (user) await supabase.from("profiles").update({ online: false, last_seen: new Date().toISOString() }).eq("id", user.id); await supabase.auth.signOut(); } }

  async function uploadAvatar(file?: File) {
    if (!supabase || !user || !file) return;
    if (!file.type.startsWith("image/")) { setError("Please choose an image file."); return; }
    if (file.size > 5 * 1024 * 1024) { setError("Profile photos must be 5 MB or smaller."); return; }
    setUploadingAvatar(true); setError("");
    try {
      const ext = (file.name.split(".").pop() || "jpg").toLowerCase().replace(/[^a-z0-9]/g, "") || "jpg";
      const path = user.id + "/avatar-" + Date.now() + "." + ext;
      const { error: uploadError } = await supabase.storage.from("avatars").upload(path, file, { upsert: true, contentType: file.type });
      if (uploadError) throw uploadError;
      const { data } = supabase.storage.from("avatars").getPublicUrl(path);
      const photoURL = data.publicUrl;
      const { error: dbError } = await supabase.from("profiles").update({ avatar_url: photoURL }).eq("id", user.id);
      if (dbError) throw dbError;
      const { error: authError } = await supabase.auth.updateUser({ data: { avatar_url: photoURL } });
      if (authError) throw authError;
      setProfile(old => old ? { ...old, photoURL } : old);
    } catch (e) { setError(e instanceof Error ? e.message : "Could not upload profile photo."); }
    finally { setUploadingAvatar(false); if (avatarInput.current) avatarInput.current.value = ""; }
  }

  async function checkForUpdates() {
    setCheckingUpdates(true);
    setUpdateMessage("");
    try {
      const manifestUrl = new URL("app-version.json", window.location.href);
      manifestUrl.searchParams.set("t", String(Date.now()));
      const response = await fetch(manifestUrl.toString(), { cache: "no-store" });
      if (!response.ok) throw new Error("Could not reach the update server.");
      const data = await response.json();
      if (typeof data.latestVersion !== "string") throw new Error("Update information is invalid.");
      setUpdateInfo(data);
      const current = APP_VERSION.split(".").map(Number);
      const latest = data.latestVersion.split(".").map(Number);
      const newer = latest.some((part: number, index: number) => part > (current[index] || 0) && latest.slice(0, index).every((v: number, i: number) => v === (current[i] || 0)));
      setUpdateMessage(newer ? "A new version is available." : "You're using the latest version.");
    } catch (e) {
      setUpdateMessage(e instanceof Error ? e.message : "Update check failed. Please try again.");
    } finally {
      setCheckingUpdates(false);
    }
  }

  async function saveProfile() {
    const name = profileName.trim();
    if (!supabase || !user || !name) return;
    setSavingProfile(true); setError("");
    const { error: authError } = await supabase.auth.updateUser({ data: { display_name: name, about: profileAbout.trim(), profile_status: profileStatus } });
    if (authError) { setError(authError.message); setSavingProfile(false); return; }
    const { error: profileError } = await supabase.from("profiles").update({ display_name: name, account_visibility: accountVisibility }).eq("id", user.id);
    if (profileError) { setError(profileError.message); setSavingProfile(false); return; }
    setProfile(old => old ? { ...old, displayName: name } : old);
    setPeople(old => old.map(p => p.uid === user.id ? { ...p, displayName: name } : p));
    setProfileOpen(false); setSavingProfile(false);
  }

  async function openChat(person: ChatUser) {
    if (!supabase || !user) return;
    const { data: existing } = await supabase.from("conversations").select("id,title,is_group,conversation_members(user_id)").eq("is_group", false);
    const found = (existing || []).find(c => {
      const ids = (c.conversation_members || []).map((m: {user_id:string}) => m.user_id);
      return ids.length === 2 && ids.includes(user.id) && ids.includes(person.uid);
    });
    let id = found?.id;
    if (!id && person.uid !== user.id) {
      const { data: targetProfile } = await supabase.from("profiles").select("account_visibility").eq("id", person.uid).maybeSingle();
      if (targetProfile?.account_visibility !== "public") {
        const { data: prior } = await supabase.from("chat_requests").select("id").eq("sender_id", user.id).eq("recipient_id", person.uid).eq("status", "pending").maybeSingle();
        if (prior) { setError("Your chat request is already pending."); setPeopleOpen(false); return; }
        const { error: requestError } = await supabase.from("chat_requests").insert({ sender_id: user.id, recipient_id: person.uid });
        if (requestError) setError(requestError.message);
        else setError("Chat request sent. You can start chatting after it is accepted.");
        setPeopleOpen(false);
        return;
      }
    }
    if (!id) {
      const { data, error: e } = await supabase.from("conversations").insert({ title: person.displayName, is_group: false, last_message: "" }).select().single();
      if (e || !data) { setError(e?.message || "Chat create failed"); return; }
      id = data.id;
      const { error: selfMemberError } = await supabase.from("conversation_members").insert({ conversation_id: id, user_id: user.id });
      if (selfMemberError) { setError(selfMemberError.message); return; }
      const { error: otherMemberError } = await supabase.from("conversation_members").insert({ conversation_id: id, user_id: person.uid });
      if (otherMemberError) { setError(otherMemberError.message); return; }
    }
    setActive({ id, title: person.displayName, members: [user.id, person.uid], isGroup: false });
    setPeopleOpen(false);
  }

  async function respondToChatRequest(requestId: string, accept: boolean) {
    if (!supabase || !user) return;
    setRequestBusy(requestId); setError("");
    const { data, error: requestError } = await supabase.rpc("respond_to_chat_request", { target_request: requestId, accept_request: accept });
    if (requestError) { setError(requestError.message); setRequestBusy(null); return; }
    const request = chatRequests.find(item => item.id === requestId);
    setChatRequests(old => old.filter(item => item.id !== requestId));
    if (accept && data && request) {
      const next: Conversation = { id: data, title: request.sender.displayName, members: [user.id, request.sender.uid], isGroup: false };
      setChats(old => [next, ...old.filter(item => item.id !== data)]);
      setActive(next); setPeopleOpen(false);
    }
    setRequestBusy(null);
  }

  async function copyMessage(message: ChatMessage) {
    const content = message.text || message.fileName || "";
    if (!content) return;
    try {
      await navigator.clipboard.writeText(content);
    } catch {
      setError("Clipboard access is unavailable in this browser.");
    }
  }

  async function uploadVoiceMessage(blob: Blob) {
    if (!supabase || !user || !active) return;
    if (!blob.size) { setError("No audio was recorded. Please try again."); return; }
    if (blob.size > 10 * 1024 * 1024) { setError("Voice messages must be 10 MB or smaller."); return; }
    setUploading(true);
    setError("");
    try {
      const mime = blob.type || "audio/webm";
      const extension = mime.includes("mp4") ? "m4a" : mime.includes("ogg") ? "ogg" : "webm";
      const path = active.id + "/" + user.id + "/voice-" + Date.now() + "." + extension;
      const { error: uploadError } = await supabase.storage.from("chat-files").upload(path, blob, { contentType: mime });
      if (uploadError) throw uploadError;
      const { data: signed, error: signedError } = await supabase.storage.from("chat-files").createSignedUrl(path, 60 * 60 * 24 * 7);
      if (signedError || !signed?.signedUrl) throw signedError || new Error("Could not create an audio link.");
      const { error: messageError } = await supabase.from("messages").insert({
        conversation_id: active.id, sender_id: user.id, sender_name: profile?.displayName || "TEX User",
        text: "Voice message", type: "audio", file_url: signed.signedUrl, file_name: "Voice message",
        reply_to_id: replyingTo?.id || null
      });
      if (messageError) throw messageError;
      setReplyingTo(null);
      await supabase.from("conversations").update({ last_message: "Voice message", updated_at: new Date().toISOString() }).eq("id", active.id);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not send this voice message.");
    } finally {
      setUploading(false);
    }
  }

  async function startVoiceRecording() {
    if (!window.isSecureContext) {
      setError("Microphone access needs a secure HTTPS connection. Open TEX CHAT using its https:// address.");
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setError("Voice recording is not supported in this browser. Please update your browser and try again.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
      voiceStreamRef.current = stream;
      voiceChunksRef.current = [];
      const supportedTypes = ["audio/webm;codecs=opus", "audio/mp4", "audio/ogg;codecs=opus", "audio/webm"];
      const preferredType = supportedTypes.find(type => MediaRecorder.isTypeSupported(type));
      const recorder = preferredType ? new MediaRecorder(stream, { mimeType: preferredType }) : new MediaRecorder(stream);
      recorderRef.current = recorder;
      recorder.ondataavailable = event => { if (event.data.size) voiceChunksRef.current.push(event.data); };
      recorder.onerror = () => {
        setError("Recording failed. Check microphone permission and try again.");
        voiceStreamRef.current?.getTracks().forEach(track => track.stop());
        voiceStreamRef.current = null;
        recorderRef.current = null;
        setRecordingVoice(false);
      };
      recorder.onstop = () => {
        const recordedType = recorder.mimeType || voiceChunksRef.current.find(chunk => chunk.type)?.type || "audio/webm";
        const blob = new Blob(voiceChunksRef.current, { type: recordedType });
        voiceStreamRef.current?.getTracks().forEach(track => track.stop());
        voiceStreamRef.current = null;
        recorderRef.current = null;
        setRecordingVoice(false);
        if (blob.size) void uploadVoiceMessage(blob);
        else setError("No audio was recorded. Hold the microphone for a moment and try again.");
      };
      recorder.start(1000);
      setRecordingVoice(true);
      setError("");
    } catch (e) {
      const name = e instanceof Error ? e.name : "";
      const message = name === "NotAllowedError" || name === "PermissionDeniedError"
        ? "Microphone permission was denied. Allow microphone access for TEX CHAT and try again."
        : name === "NotFoundError"
          ? "No microphone was found on this device."
          : name === "NotReadableError"
            ? "The microphone is busy in another app. Close that app and try again."
            : "Could not access the microphone. Check your browser permission and try again.";
      setError(message);
      voiceStreamRef.current?.getTracks().forEach(track => track.stop());
      voiceStreamRef.current = null;
      setRecordingVoice(false);
    }
  }

  function stopVoiceRecording() {
    if (recorderRef.current && recorderRef.current.state !== "inactive") recorderRef.current.stop();
  }

  async function sendMessage() {
    const text = draft.trim();
    if (!supabase || !text || !user || !active) return;
    setDraft("");
    const { error: e } = await supabase.from("messages").insert({ conversation_id: active.id, sender_id: user.id, sender_name: profile?.displayName || "TEX User", text, type: "text", reply_to_id: replyingTo?.id || null });
    if (e) { setDraft(text); setError(e.message); return; }
    setReplyingTo(null);
    await supabase.from("conversations").update({ last_message: text, updated_at: new Date().toISOString() }).eq("id", active.id);
  }

  async function createGroup() {
    if (!supabase || !user || !groupName.trim() || !selectedMembers.length) return;
    setError("");
    const { data: groupId, error: createError } = await supabase.rpc("create_group", {
      group_title: groupName.trim(),
      member_ids: selectedMembers
    });
    if (createError || !groupId) { setError(createError?.message || "Could not create the group."); return; }
    const memberRoles: Record<string, "owner" | "admin" | "member"> = { [user.id]: "owner" };
    selectedMembers.forEach(id => { memberRoles[id] = "member"; });
    const nextGroup: Conversation = { id: groupId, title: groupName.trim(), members: [user.id, ...selectedMembers], memberRoles, isGroup: true };
    setActive(nextGroup);
    setChats(old => [nextGroup, ...old.filter(c => c.id !== groupId)]);
    setGroupOpen(false); setGroupName(""); setSelectedMembers([]);
  }

  async function changeGroupRole(memberId: string, role: "admin" | "member") {
    if (!supabase || !active || !active.isGroup) return;
    const { error: actionError } = await supabase.rpc("manage_group_role", {
      target_conversation: active.id, target_user: memberId, new_role: role
    });
    if (actionError) { setError(actionError.message); return; }
    const memberRoles = { ...(active.memberRoles || {}), [memberId]: role };
    const updated = { ...active, memberRoles };
    setActive(updated);
    setChats(old => old.map(c => c.id === active.id ? updated : c));
  }

  async function removeGroupMember(memberId: string) {
    if (!supabase || !active || !active.isGroup) return;
    const { error: actionError } = await supabase.rpc("remove_group_member", {
      target_conversation: active.id, target_user: memberId
    });
    if (actionError) { setError(actionError.message); return; }
    const updated = { ...active, members: active.members.filter(id => id !== memberId) };
    const memberRoles = { ...(updated.memberRoles || {}) };
    delete memberRoles[memberId];
    updated.memberRoles = memberRoles;
    setActive(updated);
    setChats(old => old.map(c => c.id === active.id ? updated : c));
    if (memberId === user?.id) { setActive(null); setChatInfoOpen(false); }
  }

  async function editMessage(message: ChatMessage) {
    if (!supabase || !user || message.senderId !== user.id || message.type !== "text") return;
    const nextText = window.prompt("Edit your message", message.text);
    if (nextText === null) return;
    const cleanText = nextText.trim();
    if (!cleanText) { setError("A message cannot be empty."); return; }
    if (cleanText === message.text) return;
    const editedAt = new Date().toISOString();
    const { error: updateError } = await supabase.from("messages")
      .update({ text: cleanText, edited_at: editedAt })
      .eq("id", message.id)
      .eq("sender_id", user.id);
    if (updateError) { setError(updateError.message); return; }
    setMessages(old => old.map(m => m.id === message.id ? { ...m, text: cleanText, editedAt: new Date(editedAt).getTime() } : m));
  }

  async function forwardMessage(target: Conversation) {
    if (!supabase || !user || !forwardingMessage || forwardingBusy) return;
    setForwardingBusy(true);
    setError("");
    const { error: forwardError } = await supabase.from("messages").insert({
      conversation_id: target.id,
      sender_id: user.id,
      sender_name: profile?.displayName || "TEX User",
      text: forwardingMessage.text,
      type: "text"
    });
    setForwardingBusy(false);
    if (forwardError) { setError("Could not forward message: " + forwardError.message); return; }
    await supabase.from("conversations").update({
      last_message: forwardingMessage.text,
      updated_at: new Date().toISOString()
    }).eq("id", target.id);
    setForwardingMessage(null);
    setError("Message forwarded to " + target.title + ".");
  }


  async function togglePinMessage(message: ChatMessage) {
    if (!supabase || !user || !active) return;
    const isAdmin = ["owner", "admin"].includes(active.memberRoles?.[user.id] || "");
    if (active.isGroup && !isAdmin) { setError("Only group admins can pin messages."); return; }
    const nextPinnedAt = message.pinnedAt ? null : new Date().toISOString();
    const { error: pinError } = await supabase.from("messages")
      .update({ pinned_at: nextPinnedAt, pinned_by: nextPinnedAt ? user.id : null })
      .eq("id", message.id)
      .eq("conversation_id", active.id);
    if (pinError) { setError("Could not update pinned message: " + pinError.message); return; }
    setMessages(old => old.map(m => m.id === message.id
      ? { ...m, pinnedAt: nextPinnedAt ? new Date(nextPinnedAt).getTime() : undefined, pinnedBy: nextPinnedAt ? user.id : undefined }
      : m));
  }

  async function deleteMessage(message: ChatMessage) {
    if (!supabase || !active) return;
    const { error: actionError } = await supabase.rpc("delete_group_message", { target_message: message.id });
    if (actionError) { setError(actionError.message); return; }
    setMessages(old => old.filter(m => m.id !== message.id));
  }

  function resetActiveConversationView(conversationId: string, updatedConversation?: Conversation) {
    setMessages([]);
    setMessageReactions({});
    setMessageReads({});
    setUnreadCounts(old => ({ ...old, [conversationId]: 0 }));
    setReplyingTo(null);
    setChatMenuOpen(false);
    setChatInfoOpen(false);
    setMessageSearchOpen(false);
    setMessageSearch("");
    if (updatedConversation) {
      setActive(updatedConversation);
      setChats(old => old.map(c => c.id === conversationId ? updatedConversation : c));
    }
  }

  async function clearActiveChat() {
    if (!supabase || !user || !active) return;
    const confirmed = window.confirm("Clear this chat only for you? Other members will keep their messages and attachments. New messages will still appear.");
    if (!confirmed) return;
    setError("");
    const conversationId = active.id;
    const { data, error: clearError } = await supabase.rpc("clear_chat_for_me", { target_conversation: conversationId });
    if (clearError) { setError("Could not clear this chat for you: " + clearError.message); return; }

    // Read back the database value instead of relying on a client-side timestamp.
    const { data: membership, error: readError } = await supabase
      .from("conversation_members")
      .select("cleared_at")
      .eq("conversation_id", conversationId)
      .eq("user_id", user.id)
      .maybeSingle();
    if (readError) {
      setError("Clear was saved, but the chat refresh needs a retry: " + readError.message);
      return;
    }
    const clearedAt = membership?.cleared_at || (typeof data === "string" ? data : new Date().toISOString());
    const updated = { ...active, clearedAt };
    resetActiveConversationView(conversationId, updated);
    setError("Chat cleared for you. Other members still have their messages.");
  }

  async function clearActiveChatForEveryone() {
    if (!supabase || !user || !active || clearingEveryone) return;
    const snapshot = active;
    const groupDescription = snapshot.isGroup ? "all group members" : "both people in this personal chat";
    const confirmed = window.confirm(
      `Clear every message, attachment, reaction and read receipt for ${groupDescription}? This cannot be undone. The conversation itself will remain.`
    );
    if (!confirmed) return;
    setClearingEveryone(true);
    setError("");
    try {
      // Clear the database first with the caller's own authenticated session.
      const { data: deletedCount, error: clearError } = await supabase.rpc("clear_chat_for_everyone", {
        target_conversation: snapshot.id
      });
      if (clearError) throw clearError;

      const { data: membership, error: readError } = await supabase
        .from("conversation_members")
        .select("cleared_at")
        .eq("conversation_id", snapshot.id)
        .eq("user_id", user.id)
        .maybeSingle();
      const clearTime = membership?.cleared_at || new Date().toISOString();
      const updated = { ...snapshot, lastMessage: "", clearedAt: clearTime, updatedAt: Date.now() };
      resetActiveConversationView(snapshot.id, updated);

      // File cleanup is separate and best-effort, so a storage issue cannot undo
      // or block the successful message clear.
      let storageWarning = "";
      const { data: cleanup, error: cleanupError } = await supabase.functions.invoke("chat-management", {
        body: { action: "remove_files", conversation_id: snapshot.id }
      });
      if (cleanupError) storageWarning = cleanupError.message;
      else if (cleanup?.error || cleanup?.storage_warning) storageWarning = cleanup?.error || cleanup?.storage_warning;
      if (readError) {
        setError(`Cleared ${Number(deletedCount) || 0} message(s) for everyone. Refresh once to sync this chat.`);
      } else if (storageWarning) {
        setError(`Cleared ${Number(deletedCount) || 0} message(s) for everyone. Some attachments may still remain.`);
      } else {
        setError(`Chat cleared for everyone. ${Number(deletedCount) || 0} message(s) removed.`);
      }
    } catch (e) {
      setError(e instanceof Error ? "Could not clear this chat for everyone: " + e.message : "Could not clear this chat for everyone.");
    } finally {
      setClearingEveryone(false);
    }
  }

  async function addSelectedMembersToGroup() {
    if (!supabase || !user || !active?.isGroup || addingMembers || !selectedAdditionalMembers.length) return;
    setAddingMembers(true);
    setError("");
    const selectedIds = [...selectedAdditionalMembers];
    const { data, error: addError } = await supabase.rpc("add_group_members", {
      target_conversation: active.id,
      target_users: selectedIds
    });
    if (addError) {
      setError("Could not add members: " + addError.message);
      setAddingMembers(false);
      return;
    }
    const newIds = selectedIds.filter(id => !active.members.includes(id));
    const newRoles = { ...(active.memberRoles || {}) };
    newIds.forEach(id => { newRoles[id] = "member"; });
    const updated = { ...active, members: [...active.members, ...newIds], memberRoles: newRoles };
    setActive(updated);
    setChats(old => old.map(c => c.id === active.id ? updated : c));
    setSelectedAdditionalMembers([]);
    setAddMembersSearch("");
    setAddMembersOpen(false);
    setChatInfoOpen(true);
    setError(`${Number(data) || newIds.length} member(s) added to the group.`);
    setAddingMembers(false);
  }

  async function deleteActiveGroup() {
    if (!supabase || !user || !active?.isGroup || active.memberRoles?.[user.id] !== "owner") return;
    const confirmed = window.confirm("Permanently delete this group and its messages for every member? This cannot be undone.");
    if (!confirmed) return;
    const groupId = active.id;
    const { error: deleteError } = await supabase.rpc("delete_group", { target_conversation: groupId });
    if (deleteError) { setError("Could not delete this group: " + deleteError.message); return; }
    setChats(old => old.filter(c => c.id !== groupId));
    setActive(null);
    setMessages([]);
    setChatInfoOpen(false);
    setChatMenuOpen(false);
    setUnreadCounts(old => { const next = { ...old }; delete next[groupId]; return next; });
  }

  async function renameActiveGroup() {
    if (!supabase || !active?.isGroup) return;
    const nextName = window.prompt("Enter a new group name", active.title)?.trim();
    if (!nextName || nextName === active.title) return;
    const { error: actionError } = await supabase.rpc("rename_group", {
      target_conversation: active.id, new_title: nextName
    });
    if (actionError) { setError(actionError.message); return; }
    const updated = { ...active, title: nextName };
    setActive(updated);
    setChats(old => old.map(c => c.id === active.id ? updated : c));
  }

  async function sendToTexAI() {
    if (!supabase || !user || aiBusy) return;
    const input = aiInput.trim();
    let instruction = "";
    if (aiMode === "ask") {
      if (!input) return;
      instruction = input;
    } else if (aiMode === "rewrite") {
      if (!input) return;
      instruction = "Rewrite this message clearly and naturally. Return only the rewritten message:\\n\\n" + input;
    } else if (aiMode === "translate") {
      if (!input) return;
      instruction = "Translate this text. If it is Malayalam, translate to English; if it is English, translate to Malayalam. Return only the translation:\\n\\n" + input;
    } else if (aiMode === "summarize") {
      const context = messages.slice(-30).map(m => (m.senderName || "Member") + ": " + m.text).join("\\n");
      if (!context && !input) { setError("Open a conversation or enter text to summarize."); return; }
      instruction = "Summarize this conversation in concise bullet points. Do not invent details:\\n\\n" + (context || input);
    } else {
      const context = messages.slice(-15).map(m => (m.senderId === user.id ? "Me" : m.senderName) + ": " + m.text).join("\\n");
      if (!context) { setError("Open a conversation first to generate smart replies."); return; }
      instruction = "Suggest 3 short, natural reply options to the latest message in this conversation. Return only the options, and do not send anything automatically:\\n\\n" + context;
    }
    const userText = aiMode === "smart" ? "Suggest replies for my latest conversation" : aiMode === "summarize" ? "Summarize conversation" : input;
    setAiMessages(old => [...old, { role: "user", text: userText }]);
    setAiInput("");
    setAiBusy(true);
    setError("");
    try {
      const { data, error: invokeError } = await supabase.functions.invoke("tex-ai", { body: { message: instruction } });
      if (invokeError) throw invokeError;
      if (!data?.reply || typeof data.reply !== "string") throw new Error("TEX AI returned an empty response.");
      setAiMessages(old => [...old, { role: "assistant", text: data.reply }]);
    } catch (e) {
      setError(e instanceof Error ? e.message : "TEX AI could not respond. Please try again.");
    } finally {
      setAiBusy(false);
      window.setTimeout(() => aiEndRef.current?.scrollIntoView({ behavior: "smooth", block: "end" }), 50);
    }
  }

  async function uploadAttachment(file?: File) {
    if (!supabase || !file || !user || !active) return;
    if (file.size > 20 * 1024 * 1024) { setError("Files must be 20 MB or smaller."); return; }
    setUploading(true);
    try {
      const path = active.id + "/" + user.id + "/" + Date.now() + "-" + file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
      const { error: uploadError } = await supabase.storage.from("chat-files").upload(path, file);
      if (uploadError) throw uploadError;
      const { data: signed, error: signedError } = await supabase.storage.from("chat-files").createSignedUrl(path, 60 * 60 * 24 * 7);
      if (signedError) throw signedError;
      if (!signed?.signedUrl) throw new Error("Could not create a link for this file.");
      const kind = file.type.startsWith("image/") ? "image" : "file";
      const { error: messageError } = await supabase.from("messages").insert({ conversation_id: active.id, sender_id: user.id, sender_name: profile?.displayName || "TEX User", text: file.name, type: kind, file_url: signed.signedUrl, file_name: file.name });
      if (messageError) throw messageError;
      await supabase.from("conversations").update({ last_message: kind === "image" ? "Photo" : "File: " + file.name, updated_at: new Date().toISOString() }).eq("id", active.id);
    } catch (e) { setError(e instanceof Error ? e.message : "File upload failed."); }
    finally { setUploading(false); if (fileInput.current) fileInput.current.value = ""; }
  }

  if (introVisible) return <div className={`intro-screen${light ? " light" : ""}`}><button className="screen-theme-toggle" onClick={()=>setLight(!light)} aria-label="Toggle light and dark mode">{light?<Moon size={18}/>:<Sun size={18}/>}</button><div className="intro-orbit intro-orbit-one"/><div className="intro-orbit intro-orbit-two"/><div className="intro-content"><div className="intro-logo"><span>T</span></div><p className="intro-kicker">A NEW WAY TO CONNECT</p><h1>Welcome to <em>TEX CHAT</em></h1><p className="intro-subtitle">Your people. Your space. All in one place.</p><div className="intro-loader"><i/></div><span className="intro-loading-label">PREPARING YOUR SPACE</span></div><div className="intro-footer"><span>PRIVATE BY DESIGN</span><span>© 2026 TEX CHAT</span></div></div>;
  if (loading || !siteControlLoaded || (user && suspensionCheckedUserId !== user.id)) return <div className="loading-screen"><div className="brand-mark">T</div><span>Loading TEX CHAT</span></div>;
  if (!supabase) return <div className="setup-screen"><div className="brand-mark">T</div><p className="eyebrow">YOUR SPACE TO CONNECT</p><h1>Welcome to <span>TEX CHAT</span></h1><p className="muted">Add your Supabase project credentials to start using the app.</p><div className="setup-card"><b>SETUP STEPS</b><ol><li><a href="https://supabase.com/dashboard" target="_blank" rel="noreferrer">Supabase Dashboard</a> and create a project.</li><li>Copy your Project URL and anon/public key from Project Settings → API.</li><li>Add them to your <code>.env.local</code> file.</li><li>Run <code>supabase/schema.sql</code> in the SQL Editor.</li></ol></div><small>Never expose your secret or service-role key in browser code or GitHub.</small></div>;

  if (siteSleepMode && !isSiteOwner && !ownerAccessRequested) return <div className={`site-sleep-screen${light ? " light" : ""}`}><div className="site-sleep-card"><div className="site-sleep-mark">T</div><span className="site-sleep-kicker">VORTEX · TEX CHAT</span><div className="site-sleep-indicator"><i/> TEMPORARILY OFFLINE</div><h1>We're taking a short break.</h1><p>{siteSleepMessage}</p><span className="site-sleep-foot">Thank you for your patience.</span><button className="site-sleep-owner" onClick={async()=>{if(user) await logout();setOwnerAccessRequested(true);}}>Owner sign in</button></div></div>;
  if (user && suspensionCheckError) return <div className="account-suspended-screen"><div className="account-suspended-card"><div className="account-suspended-icon"><Lock size={25}/></div><p className="eyebrow">TEX CHAT ACCOUNT ACCESS</p><h1>Access check unavailable</h1><p>{suspensionCheckError}</p><button className="create-group-btn" onClick={()=>window.location.reload()}>Try again</button><button className="account-suspended-signout" onClick={()=>void logout()}>Sign out</button></div></div>;
  if (user && accountSuspension) return <div className="account-suspended-screen"><div className="account-suspended-card"><div className="account-suspended-icon"><Lock size={25}/></div><p className="eyebrow">TEX CHAT ACCOUNT ACCESS</p><h1>Account temporarily restricted</h1><p>This account cannot use TEX CHAT right now. Your account, chats and files have not been deleted.</p>{accountSuspension.reason&&<div className="account-suspended-reason"><b>Reason</b><span>{accountSuspension.reason}</span></div>}<div className="account-suspended-time"><b>{accountSuspension.suspended_until?"Access expected to return":"Access paused"}</b><span>{accountSuspension.suspended_until?new Date(accountSuspension.suspended_until).toLocaleString():"Until the Owner restores it"}</span></div><small>Access is restored automatically when the temporary period ends, unless the Owner restores it sooner.</small><button className="account-suspended-signout" onClick={()=>void logout()}>Sign out</button></div></div>;
  if (!user) return <div className={`login-screen${light ? " light" : ""}`}><div className="login-art"><div className="orb orb-one"/><div className="orb orb-two"/><div className="art-copy"><div className="brand-lockup"><div className="brand-mark">T</div><b>TEX<span>CHAT</span></b></div><h1>Conversations<br/>that move <em>you.</em></h1><p>Your people. Your space. Your conversations.</p><div className="art-footer"><span><i/> PRIVATE BY DESIGN</span><span>01 / CONNECT</span></div></div></div><div className="login-panel"><div className="login-top"><span>WELCOME TO TEX CHAT</span><div className="login-top-actions"><span className="secure"><ShieldCheck size={14}/> SECURE SIGN IN</span><button className="screen-theme-toggle login-theme-toggle" onClick={()=>setLight(!light)} aria-label="Toggle light and dark mode">{light?<Moon size={17}/>:<Sun size={17}/>}</button></div></div><div className="login-content"><div className="mini-mark"><MessageCircle size={22}/></div><p className="eyebrow">YOUR DIGITAL LOUNGE</p><h2>{mode === "signup" ? <>Create your<br/><em>space.</em></> : <>Good to have<br/>you <em>here.</em></>}</h2><p className="muted">Create an account or sign in with your email address.</p><button className="continue-google-button" type="button" disabled={googleLoading} onClick={()=>void loginWithGoogle()}><span className="google-letter">G</span>{googleLoading ? "Connecting to Google..." : "Continue with Google"}</button><div className="login-divider"><span>OR CONTINUE WITH EMAIL</span></div>{mode === "signup" && <input className="group-name-input" value={displayName} onChange={e=>setDisplayName(e.target.value)} placeholder="Your display name"/>}<input className="group-name-input" type="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="Email address"/><div className="password-field-wrap"><input className="group-name-input password-field-input" type={showPassword ? "text" : "password"} value={password} onChange={e=>setPassword(e.target.value)} placeholder="Password (at least 6 characters)"/><button className="password-visibility-btn" type="button" onClick={()=>setShowPassword(v=>!v)} aria-label={showPassword ? "Hide password" : "Show password"} title={showPassword ? "Hide password" : "Show password"}>{showPassword ? <EyeOff size={17}/> : <Eye size={17}/>}</button></div><button className="google-button email-auth-button" onClick={()=>void login()}>{mode === "signup" ? "Create account" : "Sign in"} <ArrowUpRight size={17}/></button><button className="text-switch" onClick={()=>setMode(mode === "signup" ? "login" : "signup")}>{mode === "signup" ? "Already registered? Sign in" : "New to TEX CHAT? Create account"}</button>{error && <p className="error">{error}</p>}<p className="terms">Keep your account secure. Never share your password.</p></div><div className="login-bottom">© 2026 TEX CHAT <span>BUILT FOR REAL CONNECTIONS</span></div></div></div>;

  return <main className={`app-shell${light ? " light" : ""}${active ? " chat-open" : ""}${aiOpen ? " ai-open" : ""}`}>
    {!active&&!aiOpen&&<header className="mobile-home-header">
      <div className="mobile-brand">TEX<span>CHAT</span></div>
      <div className="mobile-header-actions">
        <button className="icon-btn" onClick={()=>{setMomentsOpen(true);setActive(null);}} aria-label="Open updates"><Camera size={19}/></button>
        <button className="icon-btn" onClick={()=>setLight(!light)} aria-label="Toggle theme">{light?<Moon size={18}/>:<Sun size={18}/>}</button>
        <button className="icon-btn" onClick={()=>{setProfileName(profile?.displayName||"");setProfileAbout(user.user_metadata.about||"");setProfileStatus(user.user_metadata.profile_status||"Available");setProfileOpen(true);}} aria-label="Open profile"><MoreHorizontal size={20}/></button>
      </div>
    </header>}
    <aside className="sidebar"><div className="side-brand"><div className="brand-mark small">T</div><div><b>TEX<span>CHAT</span></b><small>MESSAGING SPACE</small></div></div><div className="workspace-label">WORKSPACE <span>PERSONAL</span></div><button className="moments-nav" onClick={()=>{setMomentsOpen(true);setActive(null);setAiOpen(false);}}><Clock3 size={16}/> Moments <span>{moments.length || ""}</span></button><button className="tex-ai-nav" onClick={()=>{setAiOpen(true);setActive(null);setMomentsOpen(false);}}><Sparkles size={16}/> TEX AI <span>NEW</span></button><div className="side-search"><Search size={16}/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search conversations"/></div><div className="mobile-filter-row"><button className={mobileChatFilter==="all"?"active":""} onClick={()=>setMobileChatFilter("all")}>All</button><button className={mobileChatFilter==="unread"?"active":""} onClick={()=>setMobileChatFilter("unread")}>Unread</button><button className={mobileChatFilter==="groups"?"active":""} onClick={()=>setMobileChatFilter("groups")}>Groups</button></div><div className="section-heading"><span>MESSAGES</span><div style={{display:"flex",gap:3}}><button className="icon-btn" onClick={()=>setPeopleOpen(!peopleOpen)} title="New chat"><Plus size={17}/></button><button className="icon-btn" onClick={()=>setGroupOpen(true)} title="Create group"><Users size={16}/></button></div></div><div className="chat-list">{filteredChats.map(c=><button key={c.id} className={"chat-item "+(active?.id===c.id?"selected":"")} onClick={()=>{setActive(c);setUnreadCounts(old=>({...old,[c.id]:0}));setIncomingNotice(null);}}><div className="avatar">{people.find(p=>p.displayName===c.title)?.photoURL ? <img src={people.find(p=>p.displayName===c.title)!.photoURL} alt={c.title}/> : initials(c.title)}</div><div className="chat-meta"><b>{c.title}</b><span>{c.lastMessage || "Start a conversation"}</span></div>{(unreadCounts[c.id]||0)>0&&<span className="unread-badge">{unreadCounts[c.id]>99?"99+":unreadCounts[c.id]}</span>}</button>)}{!filteredChats.length&&<div className="empty-side">No conversations yet.<br/>Start a new chat to get going.</div>}</div><div className="section-heading people-heading"><span>PEOPLE</span><span className="count">{people.length}</span></div><div className="people-list">{people.slice(0,5).map(p=><button key={p.uid} className="person-item" onClick={()=>void openChat(p)}><div className="avatar tiny">{p.photoURL ? <img src={p.photoURL} alt={p.displayName}/> : initials(p.displayName)}</div><span>{p.displayName}</span><i className={p.online?"presence-dot is-online":"presence-dot"} title={p.online?"Online":"Offline"}/></button>)}</div><div className="side-bottom"><div className="user-card"><div className="avatar profile-avatar">{profile?.photoURL ? <img src={profile.photoURL} alt={profile.displayName}/> : initials(profile?.displayName || "T")}</div><div className="user-meta"><b>{profile?.displayName}</b><span>{profileStatus}</span></div><button className="icon-btn" onClick={()=>{setProfileName(profile?.displayName || "");setProfileAbout(user.user_metadata.about || "");setProfileStatus(user.user_metadata.profile_status || "Available");setProfileOpen(true);}} title="Edit profile"><MoreHorizontal size={17}/></button></div><button className="profile-edit-trigger" onClick={()=>{setProfileName(profile?.displayName || "");setProfileAbout(user.user_metadata.about || "");setProfileStatus(user.user_metadata.profile_status || "Available");setProfileOpen(true);}}>Edit profile <ArrowUpRight size={14}/></button></div></aside>
    <section className="main-panel"><header className="topbar"><div className="breadcrumb">TEX CHAT <span>/</span> <b>{aiOpen ? "TEX AI" : active?.title || "MESSAGES"}</b></div><div className="top-actions"><span className="status-pill"><i/> REAL-TIME CHAT</span><button className="top-profile-btn moments-top-trigger" onClick={()=>{setMomentsOpen(true);setActive(null);}}><Clock3 size={14}/> Moments</button>{isSiteOwner&&<button className="owner-control-trigger" aria-label="Owner Controls" title="Owner Controls" onClick={()=>{setSiteControlError("");setOwnerTab("website");setSiteControlOpen(true);}}><ShieldCheck size={14}/> Owner Controls</button>}<button className="top-profile-btn profile-entry-btn" onClick={()=>{setProfileName(profile?.displayName || "");setProfileAbout(user.user_metadata.about || "");setProfileStatus(user.user_metadata.profile_status || "Available");setProfileOpen(true);}}><span className="top-profile-avatar">{profile?.photoURL ? <img src={profile.photoURL} alt=""/> : initials(profile?.displayName || "T")}</span><span>Profile</span></button><button className="icon-btn" onClick={()=>{setSettingsSection("main");setSettingsOpen(true);}} title="Settings"><Settings2 size={18}/></button><button className="icon-btn" onClick={()=>setLight(!light)} title="Toggle theme">{light?<Moon size={18}/>:<Sun size={18}/>}</button><button className="icon-btn" onClick={()=>void logout()} title="Sign out"><LogOut size={17}/></button></div></header>
    {aiOpen ? <div className="tex-ai-workspace">
      <div className="tex-ai-heading"><div className="tex-ai-mark"><Sparkles size={24}/></div><div><p className="eyebrow">YOUR AI COMPANION</p><h1>TEX AI</h1><span>Ask, write, translate and understand.</span></div></div>
      <div className="tex-ai-tools">
        <button className={aiMode==="ask"?"selected":""} onClick={()=>setAiMode("ask")}><Bot size={15}/> Ask AI</button>
        <button className={aiMode==="rewrite"?"selected":""} onClick={()=>setAiMode("rewrite")}><WandSparkles size={15}/> Rewrite</button>
        <button className={aiMode==="translate"?"selected":""} onClick={()=>setAiMode("translate")}><Languages size={15}/> Translate</button>
        <button className={aiMode==="summarize"?"selected":""} onClick={()=>setAiMode("summarize")}><MessageCircle size={15}/> Summarize</button>
        <button className={aiMode==="smart"?"selected":""} onClick={()=>setAiMode("smart")}><Sparkles size={15}/> Smart Replies</button>
      </div>
      <div className="tex-ai-chat">
        {!aiMessages.length && <div className="tex-ai-empty"><Sparkles size={27}/><h2>What can I help with?</h2><p>Ask a question or choose a tool above to get started.</p></div>}
        {aiMessages.map((item,index)=><div key={index} className={"tex-ai-message "+item.role}><div className="tex-ai-message-icon">{item.role==="assistant"?<Sparkles size={15}/>:initials(profile?.displayName||"You")}</div><div><span>{item.role==="assistant"?"TEX AI":"YOU"}</span><p>{item.text}</p></div></div>)}
        {aiBusy && <div className="tex-ai-message assistant"><div className="tex-ai-message-icon"><Sparkles size={15}/></div><div><span>TEX AI</span><p className="tex-ai-thinking">Thinking...</p></div></div>}
        <div ref={aiEndRef}/>
      </div>
      <div className="tex-ai-composer">
        <textarea value={aiInput} onChange={e=>setAiInput(e.target.value)} onKeyDown={e=>{if(e.key==="Enter"&&!e.shiftKey){e.preventDefault();void sendToTexAI();}}} placeholder={aiMode==="ask"?"Ask TEX AI anything...":aiMode==="rewrite"?"Paste a message to rewrite...":aiMode==="translate"?"Enter text to translate...":aiMode==="summarize"?"Optional: paste text, or summarize the open conversation...":"Open a conversation, then generate reply ideas..."} maxLength={4000}/>
        <div className="tex-ai-composer-footer"><span>AI can make mistakes. Review important information.</span><button className="send-btn" onClick={()=>void sendToTexAI()} disabled={aiBusy || (aiMode!=="smart" && aiMode!=="summarize" && !aiInput.trim())}><Send size={17}/></button></div>
      </div>
    </div> : active?<><div className="conversation-header"><button className="mobile-chat-back" onClick={()=>setActive(null)} aria-label="Back to chats"><ArrowLeft size={20}/></button><button className="avatar large profile-view-trigger" onClick={()=>{const person=people.find(p=>p.displayName===active.title)||activePerson;if(person)setViewingProfile(person);}} title="View profile" aria-label={"View "+active.title+" profile"}>{people.find(p=>p.displayName===active.title)?.photoURL ? <img src={people.find(p=>p.displayName===active.title)!.photoURL} alt={active.title}/> : initials(active.title)}</button><div><h2>{active.title}</h2><p className={activePerson?.online?"presence-label is-online":"presence-label"}><i/> {presenceLabel(activePerson)}</p></div><div className="conversation-tools">{!active.isGroup&&<><button className="icon-btn" onClick={()=>void startCall("audio")} disabled={!!activeCall||!!incomingCall} title="Start voice call"><Phone size={18}/></button><button className="icon-btn" onClick={()=>void startCall("video")} disabled={!!activeCall||!!incomingCall} title="Start video call"><Video size={18}/></button></>}<button className="icon-btn" onClick={()=>{setMessageSearchOpen(v=>!v);setMessageSearch("");}} title="Search messages"><Search size={18}/></button><button className="icon-btn" onClick={()=>setChatInfoOpen(true)} title="Conversation details"><Users size={18}/></button><button className="icon-btn" onClick={()=>setChatMenuOpen(v=>!v)} title="More options"><MoreHorizontal size={18}/></button></div></div>{chatMenuOpen&&<div className="chat-menu"><button onClick={()=>{setChatInfoOpen(true);setChatMenuOpen(false);}}>View conversation details</button><button onClick={()=>{setMessageSearchOpen(true);setChatMenuOpen(false);}}>Search messages</button><button onClick={()=>void clearActiveChat()}>Clear chat for me</button>{(!active.isGroup||["owner","admin"].includes(active.memberRoles?.[user.id]||""))&&<button className="danger-menu-item" disabled={clearingEveryone} onClick={()=>void clearActiveChatForEveryone()}>{clearingEveryone?"Clearing...":"Clear chat for everyone"}</button>}{active.isGroup&&active.memberRoles?.[user.id]==="owner"&&<button className="danger-menu-item" onClick={()=>void deleteActiveGroup()}>Delete group for everyone</button>}<button onClick={()=>{setActive(null);setChatMenuOpen(false);}}>Close conversation</button></div>}{messageSearchOpen&&<div className="message-search"><Search size={16}/><input autoFocus value={messageSearch} onChange={e=>setMessageSearch(e.target.value)} placeholder="Search in this conversation..."/><button className="icon-btn" onClick={()=>{setMessageSearchOpen(false);setMessageSearch("");}}><X size={16}/></button></div>}<div className="message-area" style={{ backgroundImage: chatWallpaper === "custom" && customWallpaper ? `linear-gradient(#ffffff55,#ffffff55),url("${customWallpaper}")` : wallpaperOptions.find(option => option.id === chatWallpaper)?.background || undefined, backgroundSize: "cover", backgroundPosition: "center" }}>{messages.filter(m=>m.pinnedAt).length>0&&<div className="pinned-message-banner"><Pin size={15}/><div><b>Pinned message</b><span>{messages.filter(m=>m.pinnedAt).sort((x,y)=>(y.pinnedAt||0)-(x.pinnedAt||0))[0].text||"Pinned attachment"}</span></div></div>}{!visibleMessages.length?<div className="first-message"><div className="first-icon"><MessageCircle size={25}/></div><h3>This is where it begins.</h3><p>Send a message to start the conversation.</p></div> :visibleMessages.map(m=><div key={m.id} className={"message-row "+(m.senderId===user.id?"mine":"")}><div className="message-bubble">{m.replyToId&&<div className="reply-quote"><b>Replying to {messages.find(x=>x.id===m.replyToId)?.senderName || "message"}</b><span>{messages.find(x=>x.id===m.replyToId)?.text || "Original message"}</span></div>}{m.senderId!==user.id&&<b className="sender-name">{m.senderName}</b>}{m.type==="image"&&m.fileUrl?<a href={m.fileUrl} target="_blank" rel="noreferrer"><img src={m.fileUrl} alt={m.fileName||"Shared image"} style={{maxWidth:"min(300px,60vw)",maxHeight:260,borderRadius:8,display:"block"}}/></a>:m.type==="file"&&m.fileUrl?<a href={m.fileUrl} target="_blank" rel="noreferrer"><Paperclip size={17}/>{m.fileName||m.text}</a>:m.type==="audio"&&m.fileUrl?<VoiceMessagePlayer src={m.fileUrl}/>:<p>{m.text}</p>}<div className="message-time">{new Date(m.createdAt).toLocaleTimeString([], {hour:"2-digit",minute:"2-digit"})} {m.editedAt&&<span className="edited-label">Edited</span>} {m.senderId===user.id&&<span className={"read-receipt "+((messageReads[m.id]||[]).some(id=>id!==user.id)?"seen":"")} title={(messageReads[m.id]||[]).filter(id=>id!==user.id).length ? (active.isGroup ? "Seen by "+(messageReads[m.id]||[]).filter(id=>id!==user.id).length+" member(s)" : "Seen") : "Sent"}><CheckCheck size={13}/>{(messageReads[m.id]||[]).some(id=>id!==user.id)&&<small>{active.isGroup?"Seen by "+(messageReads[m.id]||[]).filter(id=>id!==user.id).length:"Seen"}</small>}</span>}</div><div className="message-reactions">{(messageReactions[m.id] || []).map(reaction=><button key={reaction.emoji} className={"reaction-chip "+(reaction.mine?"mine":"")} onClick={()=>void toggleMessageReaction(m,reaction.emoji)} title={reaction.mine?"Remove your reaction":"React with "+reaction.emoji}>{reaction.emoji}<span>{reaction.count}</span></button>)}<div className="reaction-picker">{["❤️","😂","👍","🔥","😮","😢"].map(emoji=><button key={emoji} onClick={()=>void toggleMessageReaction(m,emoji)} title={"React "+emoji}>{emoji}</button>)}</div></div><div className="message-actions">{(!active.isGroup||["owner","admin"].includes(active.memberRoles?.[user.id]||""))&&<button className={"message-reply-btn "+(m.pinnedAt?"pin-active":"")} onClick={()=>void togglePinMessage(m)} title={m.pinnedAt?"Unpin message":"Pin message"}><Pin size={13}/> {m.pinnedAt?"Unpin":"Pin"}</button>}<button className="message-reply-btn" onClick={()=>setReplyingTo(m)} title="Reply to message"><Reply size={13}/> Reply</button>{m.senderId===user.id&&m.type==="text"&&<button className="message-reply-btn" onClick={()=>void editMessage(m)} title="Edit message"><Edit3 size={13}/> Edit</button>}<button className="message-reply-btn" onClick={()=>void copyMessage(m)} title="Copy message"><Copy size={13}/> Copy</button>{m.type==="text"&&<button className="message-reply-btn" onClick={()=>setForwardingMessage(m)} title="Forward message"><ArrowUpRight size={13}/> Forward</button>}{(m.senderId===user.id||(active.isGroup&&["owner","admin"].includes(active.memberRoles?.[user.id]||"")))&&<button className="message-reply-btn" onClick={()=>void deleteMessage(m)} title="Delete message"><Trash2 size={13}/> Delete</button>}</div></div></div>)}</div><div className="composer-wrap">{replyingTo&&<div className="replying-preview"><div><b>Replying to {replyingTo.senderName}</b><span>{replyingTo.text || "Attachment"}</span></div><button className="icon-btn" onClick={()=>setReplyingTo(null)} title="Cancel reply"><X size={15}/></button></div>}<div className="composer"><button className="icon-btn" onClick={()=>setDoodleOpen(true)} title="Open doodle mode"><Pencil size={18}/></button><button className="icon-btn" onClick={()=>fileInput.current?.click()} title="Attachment"><Paperclip size={18}/></button><input ref={fileInput} hidden type="file" accept="image/*,.pdf,.txt,.doc,.docx" onChange={e=>void uploadAttachment(e.target.files?.[0])}/><input value={draft} onChange={e=>setDraft(e.target.value)} onKeyDown={e=>{if(e.key==="Enter"){e.preventDefault();void sendMessage();}}} placeholder={uploading?"Uploading file...":"Write a message..."} disabled={uploading}/><button className="icon-btn" onClick={()=>setEmojiOpen(v=>!v)} title="Add emoji"><Smile size={18}/></button>{recordingVoice?<button className="send-btn voice-stop-btn is-recording" onClick={stopVoiceRecording} title="Stop and send voice message"><span className="voice-rec-live-dot"/><span className="voice-rec-clock">{formatVoiceTime(voiceElapsedSeconds)}</span><Square size={14}/></button>:<button className="icon-btn" onClick={()=>void startVoiceRecording()} disabled={uploading} title="Record voice message"><Mic size={18}/></button>}<button className="send-btn" onClick={()=>void sendMessage()} disabled={!draft.trim()||uploading}><Send size={17}/></button></div>{emojiOpen&&<div className="emoji-picker">{["😀","😁","😂","😊","😍","🥳","👍","❤️","🔥","🙏","🎉","✨","😎","🤝","💯","😢"].map(emoji=><button key={emoji} onClick={()=>{setDraft(old=>old+emoji);setEmojiOpen(false);}}>{emoji}</button>)}</div>}<div className="composer-hint">ENTER TO SEND <span>•</span> REAL-TIME SYNC</div></div></>:<div className="welcome-panel"><div className="welcome-grid"/><div className="welcome-content"><div className="welcome-icon"><MessageCircle size={30}/></div><p className="eyebrow">A BETTER WAY TO TALK</p><h1>Make room for<br/><em>good conversations.</em></h1><p>Choose a conversation or start a new one.</p><button className="primary-button" onClick={()=>setPeopleOpen(true)}>Start a conversation <ArrowUpRight size={16}/></button><div className="welcome-note"><span><ShieldCheck size={14}/> PRIVATE CHATS</span><span><CheckCheck size={14}/> REAL-TIME SYNC</span></div></div></div>}
    {forwardingMessage&&<div className="modal-backdrop" onClick={()=>!forwardingBusy&&setForwardingMessage(null)}><div className="people-modal forward-modal" onClick={e=>e.stopPropagation()}><div className="modal-head"><div><p className="eyebrow">SHARE MESSAGE</p><h2>Forward to.</h2></div><button className="icon-btn" disabled={forwardingBusy} onClick={()=>setForwardingMessage(null)}><X size={19}/></button></div><div className="forward-preview">{forwardingMessage.text}</div><div className="modal-people">{chats.filter(chat=>chat.id!==active?.id).map(chat=><button key={chat.id} disabled={forwardingBusy} onClick={()=>void forwardMessage(chat)}><div className="avatar">{initials(chat.title)}</div><div><b>{chat.title}</b><span>{chat.isGroup?"Group conversation":"Direct conversation"}</span></div><ArrowUpRight size={17}/></button>)}{!chats.some(chat=>chat.id!==active?.id)&&<div className="moments-empty">No other conversations available yet.</div>}</div>{forwardingBusy&&<p className="forwarding-note">Forwarding message...</p>}</div></div>}{error&&<div className="toast-error"><span>{error}</span><button onClick={()=>setError("")}><X size={15}/></button></div>}</section>
    {!active&&<nav className="mobile-bottom-nav" aria-label="Mobile navigation">
      <button className={!momentsOpen&&!peopleOpen?"active":""} onClick={()=>{setActive(null);setAiOpen(false);setMomentsOpen(false);setPeopleOpen(false);}}><MessageCircle size={19}/><span>Chats</span></button>
      <button className={momentsOpen?"active":""} onClick={()=>{setMomentsOpen(true);setActive(null);setAiOpen(false);setPeopleOpen(false);}}><Clock3 size={19}/><span>Updates</span></button>
      <button className={peopleOpen?"active":""} onClick={()=>{setPeopleOpen(true);setMomentsOpen(false);setActive(null);setAiOpen(false);}}><Users size={19}/><span>People</span></button>
      <button className={aiOpen?"active":""} onClick={()=>{setAiOpen(true);setActive(null);setMomentsOpen(false);setPeopleOpen(false);}}><Sparkles size={19}/><span>TEX AI</span></button>
    </nav>}
    {momentsOpen&&<div className="modal-backdrop moments-backdrop" onClick={()=>setMomentsOpen(false)}><div className="people-modal moments-modal" onClick={e=>e.stopPropagation()}><div className="modal-head"><div><p className="eyebrow">24-HOUR UPDATES</p><h2>Moments.</h2></div><button className="icon-btn" onClick={()=>setMomentsOpen(false)}><X size={19}/></button></div><button className="my-moment-create" onClick={()=>{setMomentComposerOpen(true);setMomentFile(null);setMomentText("");}}><div className="moment-avatar own-moment">{profile?.photoURL?<img src={profile.photoURL} alt="You"/>:initials(profile?.displayName||"You")}<i><Plus size={13}/></i></div><div><b>My Moments</b><span>Add a text or photo update</span></div><Camera size={18}/></button><div className="moments-list-title">MY UPDATES</div><div className="moments-list">{moments.filter(m=>m.user_id===user.id).map(m=><button className="moment-person" key={m.id} onClick={()=>setViewingMoment(m)}><div className="moment-avatar"><div className="moment-ring">{m.media_url?<img src={m.media_url} alt="My Moment"/>:initials(profile?.displayName||"You")}</div></div><div><b>My Moment</b><span>{new Date(m.created_at).toLocaleString([], {hour:"2-digit",minute:"2-digit",day:"numeric",month:"short"})}</span></div><ArrowUpRight size={16}/></button>)}</div><div className="moments-list-title">RECENT UPDATES</div><div className="moments-list">{moments.filter(m=>m.user_id!==user.id).map(m=><button className="moment-person" key={m.id} onClick={()=>setViewingMoment(m)}><div className="moment-avatar"><div className="moment-ring">{m.avatar_url?<img src={m.avatar_url} alt={m.display_name}/>:initials(m.display_name)}</div></div><div><b>{m.display_name}</b><span>{new Date(m.created_at).toLocaleString([], {hour:"2-digit",minute:"2-digit",day:"numeric",month:"short"})}</span></div><ArrowUpRight size={16}/></button>)}{!moments.some(m=>m.user_id!==user.id)&&<div className="moments-empty">No new Moments yet. When people share updates, they will appear here.</div>}</div></div></div>}
    {momentComposerOpen&&<div className="modal-backdrop moments-backdrop" onClick={()=>!momentBusy&&setMomentComposerOpen(false)}><div className="people-modal moment-compose-modal" onClick={e=>e.stopPropagation()}><div className="modal-head"><div><p className="eyebrow">SHARE A LITTLE UPDATE</p><h2>Create a Moment.</h2></div><button className="icon-btn" onClick={()=>setMomentComposerOpen(false)}><X size={19}/></button></div><textarea className="group-name-input moment-textarea" value={momentText} onChange={e=>setMomentText(e.target.value)} placeholder="What's happening?" maxLength={500}/><div className="moment-colors">{["#087e5b","#075b47","#3d9a72","#8dbf9d","#d9f4e4"].map(c=><button key={c} className={momentBackground===c?"chosen":""} style={{background:c}} onClick={()=>setMomentBackground(c)} aria-label="Choose background color"/>)}</div><input ref={momentFileInput} hidden type="file" accept="image/png,image/jpeg,image/webp" onChange={e=>setMomentFile(e.target.files?.[0]||null)}/><button className="moment-attach" onClick={()=>momentFileInput.current?.click()}><Camera size={17}/>{momentFile?momentFile.name:"Add a photo"}{momentFile&&<X size={15} onClick={e=>{e.stopPropagation();setMomentFile(null);if(momentFileInput.current)momentFileInput.current.value="";}}/>}</button><p className="moment-expiry-note"><Clock3 size={13}/> Moments disappear after 24 hours.</p><button className="create-group-btn" disabled={momentBusy||(!momentText.trim()&&!momentFile)} onClick={()=>void publishMoment()}>{momentBusy?"Publishing...":"Share Moment"} <ArrowUpRight size={16}/></button></div></div>}
    {viewingMoment&&<div className="modal-backdrop moment-view-backdrop" onClick={()=>setViewingMoment(null)}><div className="moment-viewer" onClick={e=>e.stopPropagation()} style={{background:viewingMoment.media_url?"#080a10":viewingMoment.background}}><div className="moment-view-top"><div className="moment-view-progress"><i/></div><div className="moment-view-user"><div className="avatar">{viewingMoment.avatar_url?<img src={viewingMoment.avatar_url} alt={viewingMoment.display_name}/>:initials(viewingMoment.display_name)}</div><div><b>{viewingMoment.display_name}</b><span>{new Date(viewingMoment.created_at).toLocaleString([], {hour:"2-digit",minute:"2-digit",day:"numeric",month:"short"})}</span></div><button className="icon-btn" onClick={()=>setViewingMoment(null)}><X size={18}/></button></div></div>{viewingMoment.media_url&&<img className="moment-view-image" src={viewingMoment.media_url} alt="Moment"/>}{viewingMoment.text&&<div className="moment-view-text">{viewingMoment.text}</div>}<div className="moment-view-actions"><button className={"moment-like-btn "+(viewingMoment.liked_by_me?"liked":"")} onClick={()=>void toggleMomentLike(viewingMoment)} aria-label={viewingMoment.liked_by_me?"Unlike Moment":"Like Moment"}><Heart size={18} fill={viewingMoment.liked_by_me?"currentColor":"none"}/><span>{viewingMoment.liked_by_me?"Liked":"Like"}</span><b>{viewingMoment.like_count}</b></button>{viewingMoment.user_id===user.id&&<button className="moment-delete-btn" onClick={()=>void deleteMoment(viewingMoment)}><Trash2 size={15}/> Delete Moment</button>}</div></div></div>}
    {doodleOpen&&<DoodleCanvas onClose={()=>setDoodleOpen(false)} onSend={async file=>{await uploadAttachment(file);setDoodleOpen(false);}}/>}
    {viewingProfile&&<div className="modal-backdrop profile-view-backdrop" onClick={()=>setViewingProfile(null)}><div className="profile-view-modal" onClick={e=>e.stopPropagation()}><button className="icon-btn profile-view-close" onClick={()=>setViewingProfile(null)} aria-label="Close profile"><X size={19}/></button><div className="profile-view-photo">{viewingProfile.photoURL?<img src={viewingProfile.photoURL} alt={viewingProfile.displayName}/>:initials(viewingProfile.displayName)}</div><h2>{viewingProfile.displayName}</h2><p className={viewingProfile.online?"profile-view-online":"profile-view-offline"}><i/>{viewingProfile.online?"Online":presenceLabel(viewingProfile)}</p></div></div>}
    {requestsOpen&&<div className="modal-backdrop" onClick={()=>setRequestsOpen(false)}><div className="people-modal" onClick={e=>e.stopPropagation()}><div className="modal-head"><div><p className="eyebrow">INBOX</p><h2>Message requests.</h2></div><button className="icon-btn" onClick={()=>setRequestsOpen(false)}><X size={19}/></button></div><div className="modal-people">{chatRequests.map(request=><div className="group-person request-person" key={request.id}><div className="avatar">{request.sender.photoURL?<img src={request.sender.photoURL} alt={request.sender.displayName}/>:initials(request.sender.displayName)}</div><div className="request-person-info"><b>{request.sender.displayName}</b><span>{request.sender.email}</span></div><button className="request-accept" disabled={requestBusy===request.id} onClick={()=>void respondToChatRequest(request.id,true)}>Accept</button><button className="request-decline" disabled={requestBusy===request.id} onClick={()=>void respondToChatRequest(request.id,false)}>Decline</button></div>)}</div></div></div>}
    {settingsOpen&&<div className="settings-overlay" onClick={()=>setSettingsOpen(false)}><div className="settings-page" onClick={e=>e.stopPropagation()}><header className="settings-header"><div><p className="eyebrow">TEX CHAT PREFERENCES</p><h2>Settings</h2><span>Make your space work the way you like.</span></div><button className="icon-btn" onClick={()=>setSettingsOpen(false)} aria-label="Close settings"><X size={19}/></button></header>{settingsSection!=="main"&&<button className="settings-back" onClick={()=>setSettingsSection("main")}><ArrowLeft size={15}/> All settings</button>}{settingsSection==="main"?<div className="settings-grid">{[{id:"account",icon:<ShieldCheck/>,title:"Account",desc:"Account details and sign-in"},{id:"privacy",icon:<Lock/>,title:"Privacy",desc:"Visibility and message requests"},{id:"lists",icon:<ListChecks/>,title:"Lists",desc:"People and conversations"},{id:"chats",icon:<MessageSquare/>,title:"Chats",desc:"Chat display preferences"},{id:"appearance",icon:<Palette/>,title:"Appearance",desc:"Theme and visual preferences"},{id:"notifications",icon:<Bell/>,title:"Notifications",desc:"Message and call alerts"},{id:"storage",icon:<Database/>,title:"Storage and data",desc:"Data usage and storage info"},{id:"accessibility",icon:<Accessibility/>,title:"Accessibility",desc:"Motion and readability"}].map(item=><button className="settings-item" key={item.id} onClick={()=>setSettingsSection(item.id)}><span className="settings-item-icon">{item.icon}</span><span><b>{item.title}</b><small>{item.desc}</small></span><ChevronRight size={17}/></button>)}</div>:<section className="settings-detail"><h3>{{account:"Account",privacy:"Privacy",lists:"Lists",chats:"Chats",appearance:"Appearance",notifications:"Notifications","storage":"Storage and data",accessibility:"Accessibility"}[settingsSection]}</h3>{settingsSection==="account"&&<><p>Signed in as <b>{profile?.email||user.email}</b></p><button className="settings-row" onClick={()=>{setSettingsOpen(false);setProfileName(profile?.displayName||"");setProfileOpen(true);}}>Edit profile <ChevronRight size={16}/></button><button className="settings-row" onClick={()=>{setSettingsOpen(false);setProfileOpen(true);}}>App Updates <ChevronRight size={16}/></button></>}{settingsSection==="privacy"&&<><p>Control who can start a conversation with you.</p><div className="settings-row"><span><b>Account visibility</b><small>{accountVisibility==="private"?"Private account":"Public account"}</small></span><select className="group-name-input settings-select" value={accountVisibility} onChange={e=>setAccountVisibility(e.target.value as "private"|"public")}><option value="private">Private</option><option value="public">Public</option></select></div><button className="settings-row" onClick={()=>{setSettingsOpen(false);setProfileOpen(true);}}>Message requests <ChevronRight size={16}/></button></>}{settingsSection==="lists"&&<><p>Your existing conversations and people lists.</p><div className="settings-row"><span><b>People</b><small>{people.length} contacts</small></span></div><div className="settings-row"><span><b>Conversations</b><small>{chats.length} chats and groups</small></span></div></>}{settingsSection==="chats"&&<><p>Choose how TEX CHAT looks while you message.</p><div className="settings-row"><span><b>App theme</b><small>Applies across the app</small></span><button className="settings-toggle" onClick={()=>setLight(v=>!v)}>{light?"Light":"Dark"}</button></div><div className="wallpaper-settings"><div className="wallpaper-settings-heading"><span><b>Chat wallpaper</b><small>Choose a background for your message area. Saved on this device.</small></span><button className="settings-toggle" onClick={()=>wallpaperInput.current?.click()}>Upload image</button><input ref={wallpaperInput} hidden type="file" accept="image/*" onChange={e=>{saveCustomWallpaper(e.target.files?.[0]);e.currentTarget.value="";}}/></div><div className="wallpaper-options">{wallpaperOptions.map(option=><button key={option.id} className={"wallpaper-option "+(chatWallpaper===option.id?"selected":"")} onClick={()=>setChatWallpaper(option.id)} aria-label={option.label} title={option.label}><span style={{background:option.background||"linear-gradient(135deg,#e9eee9,#f8faf8)"}}/>{option.label}</button>)}{customWallpaper&&<button className={"wallpaper-option "+(chatWallpaper==="custom"?"selected":"")} onClick={()=>setChatWallpaper("custom")}><span style={{backgroundImage:`url("${customWallpaper}")`}}/>My photo</button>}</div><div className="wallpaper-footer"><small>Custom image limit: 1.5 MB. This wallpaper is private to this browser/device.</small>{chatWallpaper!=="none"&&<button className="wallpaper-reset" onClick={()=>setChatWallpaper("none")}>Reset</button>}</div></div></>}{settingsSection==="appearance"&&<><p>Choose your preferred app appearance.</p><div className="settings-row"><span><b>Theme</b><small>Light or dark interface</small></span><button className="settings-toggle" onClick={()=>setLight(v=>!v)}>{light?"Light":"Dark"}</button></div></>}{settingsSection==="notifications"&&<><p>Control notification preferences for this browser.</p><div className="settings-row"><span><b>Notifications</b><small>Preference saved on this device</small></span><button className={'settings-toggle '+(notificationsEnabled?"enabled":"")} onClick={()=>setNotificationsEnabled(v=>!v)}>{notificationsEnabled?"On":"Off"}</button></div><div className="settings-row"><span><b>Call ringtone</b><small>Sound played for incoming voice and video calls</small></span><select className="group-name-input settings-select" value={callRingtone} onChange={e=>setCallRingtone(e.target.value)}><option value="classic">Classic</option><option value="gentle">Gentle</option><option value="pulse">Pulse</option></select></div><button className="settings-row" onClick={playRingtonePreview}><span><b>Preview ringtone</b><small>Play the selected sound</small></span><Play size={16}/></button><small className="settings-note">This preference does not yet request browser notification permission or change server-side alerts.</small></>}{settingsSection==="storage"&&<><p>Storage tools are being prepared.</p><div className="settings-row"><span><b>Chat media</b><small>Manage uploaded photos and files from the relevant conversation.</small></span></div><div className="settings-row"><span><b>Clear cache</b><small>No local cache clearing action is available yet.</small></span><span className="settings-soon">Coming soon</span></div></>}{settingsSection==="accessibility"&&<><p>Adjust motion preferences for this device.</p><div className="settings-row"><span><b>Reduce animations</b><small>Limit non-essential interface motion</small></span><button className={'settings-toggle '+(reducedMotion?"enabled":"")} onClick={()=>setReducedMotion(v=>!v)}>{reducedMotion?"On":"Off"}</button></div></>}</section>}</div></div>}\n    {profileOpen&&<div className="profile-page-overlay" onClick={()=>setProfileOpen(false)}><div className="profile-page profile-redesign" onClick={e=>e.stopPropagation()}>
  <div className="profile-redesign-header"><div><p className="eyebrow">ACCOUNT SETTINGS</p><h2>Your profile</h2><span>Manage your TEX CHAT identity and preferences.</span></div><button className="icon-btn" onClick={()=>setProfileOpen(false)} aria-label="Close profile"><X size={19}/></button></div>
  <div className="profile-identity-card"><button className="avatar profile-large photo-picker" onClick={()=>avatarInput.current?.click()} title="Change profile photo">{profile?.photoURL ? <img src={profile.photoURL} alt="Profile"/> : initials(profile?.displayName || "T")}<span>+</span></button><input ref={avatarInput} hidden type="file" accept="image/png,image/jpeg,image/webp" onChange={e=>void uploadAvatar(e.target.files?.[0])}/><div className="profile-identity-copy"><b>{profile?.displayName || "TEX CHAT user"}</b><span>{profile?.email}</span><small>{uploadingAvatar ? "Uploading photo..." : "Tap your photo to change it"}</small></div><span className="profile-online-tag"><i/> Account</span></div>
  <section className="profile-section-card"><div className="profile-section-heading"><div><b>Personal information</b><span>How people see you on TEX CHAT</span></div></div><label className="group-label">DISPLAY NAME</label><input className="group-name-input" value={profileName} onChange={e=>setProfileName(e.target.value)} placeholder="Your name" maxLength={40}/><div className="profile-two-fields"><div><label className="group-label">STATUS</label><select className="group-name-input profile-status-select" value={profileStatus} onChange={e=>setProfileStatus(e.target.value)}><option>Available</option><option>Busy</option><option>Away</option><option>Do not disturb</option></select></div><div><label className="group-label">ABOUT YOU</label><input className="group-name-input" value={profileAbout} onChange={e=>setProfileAbout(e.target.value)} placeholder="A few words..." maxLength={120}/></div></div><button className="create-group-btn profile-save-btn" disabled={!profileName.trim()||savingProfile} onClick={()=>void saveProfile()}>{savingProfile ? "Saving..." : "Save changes"} <ArrowUpRight size={16}/></button></section>
  <section className="profile-section-card"><div className="profile-section-heading"><div><b>Privacy & messages</b><span>Choose who can start a conversation</span></div><ShieldCheck size={19}/></div><div className="privacy-setting-row"><div><b>Account visibility</b><span>{accountVisibility==="private"?"People must send a request before starting a chat.":"Anyone can start a chat with you."}</span></div><select className="group-name-input privacy-select" value={accountVisibility} onChange={e=>setAccountVisibility(e.target.value as "private"|"public")}><option value="private">Private</option><option value="public">Public</option></select></div><button className="request-inbox-trigger" onClick={()=>setRequestsOpen(true)}><MessageCircle size={17}/> <span className="request-trigger-copy"><b>Message requests</b><small>Review people who want to chat</small></span><span className="request-count">{chatRequests.length}</span><ArrowUpRight size={16}/></button></section>
  <section className="profile-section-card app-update-panel"><div className="app-update-heading"><div><p className="eyebrow">VORTEX ECOSYSTEM</p><h3>App Updates</h3></div><span className="app-version-tag">v{APP_VERSION}</span></div><p className="app-update-description">Check the latest TEX CHAT version and see what's new.</p><div className="app-update-version-row"><span>Installed version</span><b>v{APP_VERSION}</b></div>{updateInfo&&<div className="app-update-version-row"><span>Latest version</span><b>v{updateInfo.latestVersion}</b></div>}{updateMessage&&<p className="app-update-status">{updateMessage}</p>}{updateInfo?.releaseNotes?.length ? <div className="app-release-notes"><b>What's New</b><ul>{updateInfo.releaseNotes.map((note,index)=><li key={index}>{note}</li>)}</ul></div> : null}{updateInfo?.apkUrl&&updateInfo.latestVersion!==APP_VERSION&&<a className="app-update-download" href={updateInfo.apkUrl} target="_blank" rel="noreferrer">Download latest APK <ArrowUpRight size={15}/></a>}<button className="app-update-check" disabled={checkingUpdates} onClick={()=>void checkForUpdates()}>{checkingUpdates?"Checking...":"Check for updates"} <ArrowUpRight size={15}/></button><small className="app-update-footnote">Website updates appear automatically when you're online. An APK update is needed only for native app changes.</small></section>
  <button className="profile-signout" onClick={()=>void logout()}><LogOut size={15}/> Sign out</button>
</div></div>}{chatInfoOpen&&active&&<div className="modal-backdrop" onClick={()=>setChatInfoOpen(false)}><div className="people-modal" onClick={e=>e.stopPropagation()}><div className="modal-head"><div><p className="eyebrow">{active.isGroup?"GROUP SETTINGS":"CONVERSATION"}</p><h2>{active.title}</h2></div><button className="icon-btn" onClick={()=>setChatInfoOpen(false)}><X size={19}/></button></div>{active.isGroup&&["owner","admin"].includes(active.memberRoles?.[user.id]||"")&&<><button className="group-admin-action" onClick={()=>void renameActiveGroup()}>Edit group name <ArrowUpRight size={14}/></button><button className="group-admin-action" onClick={()=>{setSelectedAdditionalMembers([]);setAddMembersSearch("");setChatInfoOpen(false);setAddMembersOpen(true);}}><Plus size={15}/> Add members</button></>}{active.isGroup&&active.memberRoles?.[user.id]==="owner"&&<button className="group-remove-action delete-group-detail" onClick={()=>void deleteActiveGroup()}><Trash2 size={15}/> Delete group for everyone</button>}<p className="group-label">MEMBERS</p><div className="modal-people">{active.members.map(id=>{const member=id===user.id?profile:people.find(p=>p.uid===id);const role=active.memberRoles?.[id]||"member";const myRole=active.memberRoles?.[user.id]||"member";return <div className="group-person admin-member-row" key={id}><div className="avatar">{member?.photoURL?<img src={member.photoURL} alt={member.displayName}/>:initials(member?.displayName||"T")}</div><div className="admin-member-info"><b>{member?.displayName||"TEX CHAT member"}{id===user.id?" (You)":""}</b><span>{role.toUpperCase()}{member?.email?" · "+member.email:""}</span></div>{active.isGroup&&id!==user.id&&<div className="admin-member-actions">{myRole==="owner"&&role!=="owner"&&<button className="group-admin-action compact" onClick={()=>void changeGroupRole(id,role==="admin"?"member":"admin")}>{role==="admin"?"Remove admin":"Make admin"}</button>}{["owner","admin"].includes(myRole)&&role!=="owner"&&(role!=="admin"||myRole==="owner")&&<button className="group-remove-action" onClick={()=>void removeGroupMember(id)} title="Remove member"><Trash2 size={14}/></button>}</div>}</div>;})}</div></div></div>}
    {addMembersOpen&&active?.isGroup&&<div className="modal-backdrop add-members-backdrop" onClick={()=>setAddMembersOpen(false)}><div className="people-modal add-members-modal" onClick={e=>e.stopPropagation()}><div className="modal-head"><div><p className="eyebrow">GROUP MANAGEMENT</p><h2>Add members.</h2><span className="request-count-label">Select people to add to {active.title}.</span></div><button className="icon-btn" onClick={()=>setAddMembersOpen(false)} aria-label="Close add members"><X size={19}/></button></div><div className="modal-search"><Search size={17}/><input autoFocus placeholder="Search name or email..." value={addMembersSearch} onChange={e=>setAddMembersSearch(e.target.value)}/></div><div className="modal-people add-members-list">{people.filter(p=>!active.members.includes(p.uid)&&(p.displayName+" "+p.email).toLowerCase().includes(addMembersSearch.toLowerCase())).map(p=><label key={p.uid} className="group-person"><input type="checkbox" checked={selectedAdditionalMembers.includes(p.uid)} onChange={e=>setSelectedAdditionalMembers(old=>e.target.checked?[...old,p.uid]:old.filter(id=>id!==p.uid))}/><div className="avatar">{p.photoURL?<img src={p.photoURL} alt={p.displayName}/>:initials(p.displayName)}</div><div><b>{p.displayName}</b><span>{p.email}</span></div></label>)}</div>{!people.some(p=>!active.members.includes(p.uid)&&(p.displayName+" "+p.email).toLowerCase().includes(addMembersSearch.toLowerCase()))&&<div className="owner-users-empty">No available people found.</div>}<button className="create-group-btn" disabled={!selectedAdditionalMembers.length||addingMembers} onClick={()=>void addSelectedMembersToGroup()}>{addingMembers?"Adding...":`Add ${selectedAdditionalMembers.length||""} member(s)`} <Plus size={16}/></button></div></div>}
    {groupOpen&&<div className="modal-backdrop" onClick={()=>setGroupOpen(false)}><div className="people-modal" onClick={e=>e.stopPropagation()}><div className="modal-head"><div><p className="eyebrow">YOUR CREW, YOUR SPACE</p><h2>Create a group.</h2></div><button className="icon-btn" onClick={()=>setGroupOpen(false)}><X size={19}/></button></div><input className="group-name-input" value={groupName} onChange={e=>setGroupName(e.target.value)} placeholder="Give your group a name"/><p className="group-label">ADD MEMBERS</p><div className="modal-people">{people.map(p=><label key={p.uid} className="group-person"><input type="checkbox" checked={selectedMembers.includes(p.uid)} onChange={e=>setSelectedMembers(old=>e.target.checked?[...old,p.uid]:old.filter(id=>id!==p.uid))}/><div className="avatar">{initials(p.displayName)}</div><div><b>{p.displayName}</b><span>{p.email}</span></div></label>)}</div><button className="create-group-btn" disabled={!groupName.trim()||!selectedMembers.length} onClick={()=>void createGroup()}>Create group <ArrowUpRight size={16}/></button></div></div>}
    {peopleOpen&&<div className="modal-backdrop" onClick={()=>setPeopleOpen(false)}><div className="people-modal" onClick={e=>e.stopPropagation()}><div className="modal-head"><div><p className="eyebrow">NEW CONVERSATION</p><h2>Find your people.</h2><span className="request-count-label">{chatRequests.length} pending request{chatRequests.length===1?"":"s"}</span></div><button className="icon-btn" onClick={()=>setPeopleOpen(false)}><X size={19}/></button></div><div className="modal-search"><Search size={17}/><input autoFocus placeholder="Search name or email..." value={search} onChange={e=>setSearch(e.target.value)}/></div><div className="modal-people">{filteredPeople.map(p=><button key={p.uid} onClick={()=>void openChat(p)}><div className="avatar">{initials(p.displayName)}</div><div><b>{p.displayName}</b><span className={p.online?"person-presence is-online":"person-presence"}>{p.online?"Online":presenceLabel(p)}</span></div><ArrowUpRight size={17}/></button>)}</div></div></div>}
    {incomingNotice&&<button className="unread-toast" onClick={()=>{const target=chats.find(c=>c.id===incomingNotice.conversationId);if(target){setActive(target);setUnreadCounts(old=>({...old,[target.id]:0}));}setIncomingNotice(null);}}><span className="unread-toast-dot"/><span className="unread-toast-copy"><b>{incomingNotice.title}</b><small>{incomingNotice.text}</small></span><X size={15} onClick={e=>{e.stopPropagation();setIncomingNotice(null);}}/></button>}
    {siteControlOpen&&isSiteOwner&&<div className="owner-control-overlay" onClick={()=>setSiteControlOpen(false)}><section className="owner-control-panel" onClick={e=>e.stopPropagation()}><header><div><p className="eyebrow">VORTEX · PRIVATE ACCESS</p><h2>Owner Control Center</h2><span>Website controls and member access management.</span></div><button className="icon-btn" onClick={()=>setSiteControlOpen(false)} aria-label="Close owner controls"><X size={19}/></button></header><nav className="owner-control-tabs"><button className={ownerTab==="website"?"active":""} onClick={()=>setOwnerTab("website")}>Website</button><button className={ownerTab==="users"?"active":""} onClick={()=>{setOwnerTab("users");if(!managedUsers.length)void loadManagedUsers();}}>User access <span>{managedUsers.filter(item=>item.suspended).length||""}</span></button></nav>{ownerTab==="website"?<><div className="owner-control-status"><span className={siteSleepMode?"sleeping":"awake"}><i/>{siteSleepMode?"Website sleeping":"Website online"}</span><small>Only your owner account can change this.</small></div><label className="owner-control-label" htmlFor="site-sleep-message">SLEEP SCREEN MESSAGE</label><textarea id="site-sleep-message" className="owner-control-message" value={siteSleepMessage} maxLength={240} onChange={e=>setSiteSleepMessage(e.target.value)} placeholder="Write a short message for visitors..."/><small className="owner-control-hint">{siteSleepMessage.length}/240 characters</small>{siteControlError&&<p className="owner-control-error">{siteControlError}</p>}<div className="owner-control-actions"><button className="owner-wake-button" disabled={savingSiteControl||!siteSleepMode} onClick={()=>void saveSiteControl(false,siteSleepMessage)}>{savingSiteControl?"Saving...":"Wake Up Website"}</button><button className="owner-sleep-button" disabled={savingSiteControl||siteSleepMode} onClick={()=>void saveSiteControl(true,siteSleepMessage)}>{savingSiteControl?"Saving...":"Turn Sleep Mode ON"}</button></div><p className="owner-control-note">Sleep Mode blocks the normal app for visitors. Your Owner account keeps access to the dashboard and can wake the website at any time.</p></>:<section className="owner-users-section"><div className="owner-users-heading"><div><b>Manage members</b><small>Temporarily pause a member's access without deleting their account or chat history.</small></div><button className="owner-refresh-users" disabled={managedUsersLoading} onClick={()=>void loadManagedUsers()}><ArrowUpRight size={14}/>{managedUsersLoading?"Loading":"Refresh"}</button></div><div className="owner-user-controls manual-suspension-controls"><div className="owner-manual-duration"><Lock size={14}/><span><b>Manual suspension</b><small>Remains paused until you press Restore.</small></span></div><label><span>Reason (optional)</span><input value={suspensionReasonDraft} onChange={e=>setSuspensionReasonDraft(e.target.value)} maxLength={200} placeholder="e.g. Temporary account review"/></label></div><div className="owner-user-search"><Search size={15}/><input value={managedUserSearch} onChange={e=>setManagedUserSearch(e.target.value)} placeholder="Search by name or email"/></div>{managedUsersError&&<p className="owner-control-error">{managedUsersError}</p>}{managedUsersLoading&&!managedUsers.length?<div className="owner-users-empty">Loading member accounts...</div>:<div className="owner-user-list">{managedUsers.filter(item=>(item.display_name+" "+item.email).toLowerCase().includes(managedUserSearch.toLowerCase())).map(item=><article className={"owner-user-row "+(item.suspended?"is-suspended":"")} key={item.id}><div className="owner-user-avatar">{item.avatar_url?<img src={item.avatar_url} alt=""/>:item.display_name.slice(0,1).toUpperCase()}</div><div className="owner-user-copy"><b>{item.display_name}</b><span>{item.email}</span><small>{item.suspended?(item.suspended_until?"Paused until "+new Date(item.suspended_until).toLocaleString():"Paused until manually restored"):(item.online?"Online":"Offline")}</small>{item.suspended&&item.reason&&<small className="owner-user-reason">Reason: {item.reason}</small>}</div><div className="owner-user-action">{item.suspended?<><span className="owner-user-state paused">Paused</span><button className="owner-user-restore" disabled={moderationBusy===item.id} onClick={()=>void moderateUser(item,"restore")}>{moderationBusy===item.id?"Restoring...":"Restore"}</button></>:<><span className="owner-user-state active">Active</span><button className="owner-user-suspend" disabled={moderationBusy===item.id} onClick={()=>void moderateUser(item,"suspend")}>{moderationBusy===item.id?"Saving...":"Suspend"}</button></>}</div></article>)}{!managedUsersLoading&&!managedUsers.length&&<div className="owner-users-empty">No member accounts found.</div>}{!managedUsersLoading&&managedUsers.length>0&&!managedUsers.some(item=>(item.display_name+" "+item.email).toLowerCase().includes(managedUserSearch.toLowerCase()))&&<div className="owner-users-empty">No matching users.</div>}</div>}<p className="owner-control-note">A suspension blocks sign-in and TEX CHAT services. A suspended account stays paused until you manually restore it. No other member is affected. Your Owner account cannot be suspended here.</p></section>}</section></div>}
    {incomingCall&&!activeCall&&<div className="call-overlay incoming-call-overlay">
      <section className="call-dialog incoming-call-dialog">
        <div className="call-dialog-glow"/>
        <div className="call-kind-orb">{incomingCall.call_type==="video"?<Video size={25}/>:<Phone size={25}/>}</div>
        <p className="call-eyebrow">INCOMING {incomingCall.call_type==="video"?"VIDEO":"VOICE"} CALL</p>
        <h2>{incomingCall.caller_name||"TEX CHAT member"}</h2>
        <p className="call-subtitle">is calling you...</p>
        <div className="incoming-call-actions">
          <button className="call-action-button decline" onClick={()=>void declineIncomingCall()}><PhoneOff size={19}/><span>Decline</span></button>
          <button className="call-action-button accept" disabled={acceptingCall} onClick={()=>void acceptIncomingCall()}><Phone size={19}/><span>{acceptingCall?"Connecting...":"Accept"}</span></button>
        </div>
      </section>
    </div>}
    {activeCall&&<div className="call-overlay active-call-overlay">
      <section className={"call-stage "+(activeCall.call_type==="video"?"video-call-stage":"audio-call-stage")}>
        <header className="call-stage-header">
          <div><span className="call-eyebrow">{activeCall.call_type==="video"?"TEX CHAT VIDEO CALL":"TEX CHAT VOICE CALL"}</span><h2>{activeCall.caller_id===user?.id?(active?.title||"Calling member"):(activeCall.caller_name||active?.title||"TEX CHAT member")}</h2></div>
          <span className={"call-live-state "+(callPhase==="connected"?"connected":"")}>{callPhase==="connected"?formatVoiceTime(callElapsedSeconds):callPhase==="ended"?"Call ended":callPhase==="calling"?"Calling...":"Connecting..."}</span>
        </header>
        {activeCall.call_type==="video"?<div className="call-video-layout">
          {callRemoteStream?<video ref={callRemoteVideoRef} className="call-remote-video" autoPlay playsInline/>:<div className="call-video-placeholder"><div className="call-kind-orb"><Video size={26}/></div><b>Waiting for video...</b><span>{callPhase==="calling"?"Ringing the other member":"Connecting your cameras"}</span></div>}
          {callLocalStream&&<video ref={callLocalVideoRef} className="call-local-video" autoPlay playsInline muted/>}
        </div>:<div className="call-audio-waiting">
          <div className="call-audio-avatar">{initials(activeCall.caller_id===user?.id?(active?.title||"TEX"):activeCall.caller_name||active?.title||"TEX")}</div>
          <div className="call-audio-wave"><i/><i/><i/><i/><i/><i/><i/><i/><i/><i/><i/><i/><i/><i/><i/></div>
          <p>{callPhase==="calling"?"Ringing...":callPhase==="connected"?"You're connected":"Connecting securely..."}</p>
          <audio ref={callRemoteAudioRef} autoPlay/>
        </div>}
        {callError&&<p className="call-inline-error">{callError}</p>}
        <div className="call-controls">
          <button className={"call-control-button"+(callMuted?" is-on":"")} onClick={toggleCallMute} title={callMuted?"Unmute microphone":"Mute microphone"}>{callMuted?<MicOff size={20}/>:<Mic size={20}/>}<span>{callMuted?"Unmute":"Mute"}</span></button>
          {activeCall.call_type==="video"&&<button className={"call-control-button"+(callCameraOff?" is-on":"")} onClick={toggleCallCamera} title={callCameraOff?"Turn camera on":"Turn camera off"}>{callCameraOff?<CameraOff size={20}/>:<Camera size={20}/>}<span>{callCameraOff?"Camera on":"Camera off"}</span></button>}
          <button className="call-control-button end" onClick={()=>void endCall()} title="End call"><PhoneOff size={21}/><span>End call</span></button>
        </div>
      </section>
    </div>}
  </main>;
}
