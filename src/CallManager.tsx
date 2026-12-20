import { useEffect, useRef, useState } from "react";
import { createClient } from "@supabase/supabase-js";
import { Mic, MicOff, Phone, PhoneOff, Video, VideoOff, X } from "lucide-react";

type CallType = "audio" | "video";
type CallSession = { id: string; conversation_id: string; caller_id: string; callee_id: string; call_type: CallType; status: string };
type Props = { conversationId: string; currentUserId: string; peerId: string; peerName: string; isGroup: boolean };

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const supabaseAnon = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;
const supabase = supabaseUrl && supabaseAnon ? createClient(supabaseUrl, supabaseAnon) : null;
const rtcConfig: RTCConfiguration = { iceServers: [{ urls: "stun:stun.l.google.com:19302" }] };

export default function CallManager({ conversationId, currentUserId, peerId, peerName, isGroup }: Props) {
  const [incoming, setIncoming] = useState<CallSession | null>(null);
  const [call, setCall] = useState<CallSession | null>(null);
  const [remoteStream, setRemoteStream] = useState<MediaStream | null>(null);
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [muted, setMuted] = useState(false);
  const [cameraOff, setCameraOff] = useState(false);
  const [busy, setBusy] = useState(false);
  const [callError, setCallError] = useState("");
  const pcRef = useRef<RTCPeerConnection | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const localVideoRef = useRef<HTMLVideoElement>(null);
  const remoteVideoRef = useRef<HTMLVideoElement>(null);
  const remoteAudioRef = useRef<HTMLAudioElement>(null);
  const activeCallRef = useRef<CallSession | null>(null);
  const queuedIceRef = useRef<RTCIceCandidateInit[]>([]);

  useEffect(() => { activeCallRef.current = call; }, [call]);

  useEffect(() => {
    if (!supabase) return;
    const channel = supabase.channel("texchat-call-inbox-" + currentUserId)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "call_sessions", filter: "callee_id=eq." + currentUserId }, payload => {
        const row = payload.new as CallSession;
        if (row.status === "ringing") setIncoming(row);
      })
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "call_sessions", filter: "callee_id=eq." + currentUserId }, payload => {
        const row = payload.new as CallSession;
        if (row.status !== "ringing") setIncoming(old => old?.id === row.id ? null : old);
        if ((row.status === "ended" || row.status === "rejected" || row.status === "missed") && row.id === activeCallRef.current?.id) cleanup();
      })
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "call_sessions", filter: "caller_id=eq." + currentUserId }, payload => {
        const row = payload.new as CallSession;
        if (row.id !== activeCallRef.current?.id) return;
        if (row.status === "accepted") setCall(old => old?.id === row.id ? { ...old, status: "accepted" } : old);
        if (row.status === "rejected" || row.status === "ended" || row.status === "missed") cleanup();
      })
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "call_signals", filter: "recipient_id=eq." + currentUserId }, payload => {
        const signal = payload.new as { call_id: string; signal_type: string; payload: any };
        if (signal.call_id !== activeCallRef.current?.id) return;
        const pc = pcRef.current;
        if (!pc) return;
        if (signal.signal_type === "answer" && signal.payload?.sdp) {
          void pc.setRemoteDescription(new RTCSessionDescription(signal.payload.sdp)).then(async () => {
            for (const candidate of queuedIceRef.current) await pc.addIceCandidate(new RTCIceCandidate(candidate));
            queuedIceRef.current = [];
          }).catch(error => setCallError(error instanceof Error ? error.message : "Could not connect the call."));
        } else if (signal.signal_type === "ice-candidate" && signal.payload?.candidate) {
          const candidate = signal.payload.candidate as RTCIceCandidateInit;
          if (pc.remoteDescription) void pc.addIceCandidate(new RTCIceCandidate(candidate)).catch(() => undefined);
          else queuedIceRef.current.push(candidate);
        }
      }).subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [currentUserId]);

  useEffect(() => {
    if (localVideoRef.current && localStream) localVideoRef.current.srcObject = localStream;
    if (remoteVideoRef.current && remoteStream) remoteVideoRef.current.srcObject = remoteStream;
    if (remoteAudioRef.current && remoteStream) remoteAudioRef.current.srcObject = remoteStream;
  }, [call, localStream, remoteStream]);

  function cleanup() {
    pcRef.current?.close();
    pcRef.current = null;
    localStreamRef.current?.getTracks().forEach(track => track.stop());
    localStreamRef.current = null;
    setLocalStream(null);
    setRemoteStream(null);
    setCall(null);
    setMuted(false);
    setCameraOff(false);
    queuedIceRef.current = [];
  }

  async function preparePeer(session: CallSession, stream: MediaStream) {
    const pc = new RTCPeerConnection(rtcConfig);
    pcRef.current = pc;
    stream.getTracks().forEach(track => pc.addTrack(track, stream));
    pc.ontrack = event => {
      const incomingStream = event.streams[0] || new MediaStream([event.track]);
      setRemoteStream(incomingStream);
    };
    pc.onicecandidate = event => {
      if (!event.candidate || !supabase) return;
      void supabase.from("call_signals").insert({
        call_id: session.id, sender_id: currentUserId, recipient_id: session.caller_id === currentUserId ? session.callee_id : session.caller_id,
        signal_type: "ice-candidate", payload: { candidate: event.candidate.toJSON() }
      });
    };
    pc.onconnectionstatechange = () => {
      if (pc.connectionState === "failed" || pc.connectionState === "disconnected") setCallError("Connection interrupted. Try ending the call and calling again.");
    };
    return pc;
  }

  async function startCall(type: CallType) {
    if (!supabase || busy || isGroup || !peerId) return;
    setBusy(true); setCallError("");
    let createdSession: CallSession | null = null;
    try {
      const { data, error } = await supabase.from("call_sessions").insert({
        conversation_id: conversationId, caller_id: currentUserId, callee_id: peerId, call_type: type, status: "ringing"
      }).select("*").single();
      if (error) throw error;
      const session = data as CallSession;
      createdSession = session;
      setCall(session);
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: type === "video" });
      localStreamRef.current = stream;
      setLocalStream(stream);
      const pc = await preparePeer(session, stream);
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      const { error: signalError } = await supabase.from("call_signals").insert({
        call_id: session.id, sender_id: currentUserId, recipient_id: peerId, signal_type: "offer", payload: { sdp: pc.localDescription }
      });
      if (signalError) throw signalError;
    } catch (error) {
      setCallError(error instanceof Error ? error.message : "Could not start the call. Check microphone and camera permissions.");
      if (createdSession && supabase) await supabase.from("call_sessions").update({ status: "ended", ended_at: new Date().toISOString() }).eq("id", createdSession.id);
      cleanup();
    } finally { setBusy(false); }
  }

  async function acceptCall() {
    if (!supabase || !incoming || busy) return;
    setBusy(true); setCallError("");
    const session = incoming;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: session.call_type === "video" });
      localStreamRef.current = stream;
      setLocalStream(stream);
      setCall(session); setIncoming(null);
      const pc = await preparePeer(session, stream);
      const { data: offers, error } = await supabase.from("call_signals").select("payload").eq("call_id", session.id).eq("signal_type", "offer").order("created_at", { ascending: true }).limit(1);
      if (error) throw error;
      const offer = offers?.[0]?.payload?.sdp;
      if (!offer) throw new Error("The caller's connection offer was not found. Please try again.");
      await pc.setRemoteDescription(new RTCSessionDescription(offer));
      const { data: earlyIce } = await supabase.from("call_signals").select("payload").eq("call_id", session.id).eq("signal_type", "ice-candidate").eq("sender_id", session.caller_id);
      for (const row of earlyIce || []) { if (row.payload?.candidate) await pc.addIceCandidate(new RTCIceCandidate(row.payload.candidate)); }
      for (const candidate of queuedIceRef.current) await pc.addIceCandidate(new RTCIceCandidate(candidate));
      queuedIceRef.current = [];
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      const { error: signalError } = await supabase.from("call_signals").insert({
        call_id: session.id, sender_id: currentUserId, recipient_id: session.caller_id, signal_type: "answer", payload: { sdp: pc.localDescription }
      });
      if (signalError) throw signalError;
      const { error: updateError } = await supabase.from("call_sessions").update({ status: "accepted" }).eq("id", session.id);
      if (updateError) throw updateError;
    } catch (error) {
      setCallError(error instanceof Error ? error.message : "Could not accept the call.");
      await supabase.from("call_sessions").update({ status: "rejected", ended_at: new Date().toISOString() }).eq("id", session.id);
      cleanup(); setIncoming(null);
    } finally { setBusy(false); }
  }

  async function declineCall() {
    if (!supabase || !incoming) return;
    const session = incoming;
    setIncoming(null);
    await supabase.from("call_sessions").update({ status: "rejected", ended_at: new Date().toISOString() }).eq("id", session.id);
  }

  async function endCall() {
    const session = call;
    cleanup();
    if (supabase && session) await supabase.from("call_sessions").update({ status: "ended", ended_at: new Date().toISOString() }).eq("id", session.id);
  }

  function toggleMute() {
    const next = !muted;
    localStreamRef.current?.getAudioTracks().forEach(track => { track.enabled = !next; });
    setMuted(next);
  }
  function toggleCamera() {
    const next = !cameraOff;
    localStreamRef.current?.getVideoTracks().forEach(track => { track.enabled = !next; });
    setCameraOff(next);
  }

  if (isGroup) return null;
  return <>
    <div className="tex-call-actions">
      <button className="icon-btn tex-call-action" onClick={() => void startCall("audio")} disabled={busy || !!call} title="Voice call" aria-label="Voice call"><Phone size={18}/></button>
      <button className="icon-btn tex-call-action" onClick={() => void startCall("video")} disabled={busy || !!call} title="Video call" aria-label="Video call"><Video size={18}/></button>
    </div>
    {incoming?.conversation_id === conversationId && <div className="tex-call-incoming"><div className="tex-call-incoming-copy"><span>INCOMING {incoming.call_type.toUpperCase()} CALL</span><b>{peerName}</b></div><button className="tex-call-decline" onClick={() => void declineCall()} disabled={busy}><PhoneOff size={17}/></button><button className="tex-call-accept" onClick={() => void acceptCall()} disabled={busy}><Phone size={17}/> {busy ? "Connecting..." : "Accept"}</button></div>}
    {call && <div className="tex-call-overlay">
      <div className="tex-call-window">
        <div className="tex-call-top"><div><span>{call.call_type === "video" ? "VIDEO CALL" : "VOICE CALL"}</span><h3>{peerName}</h3><small>{call.status === "accepted" ? "Connected" : "Calling..."}</small></div><button className="icon-btn" onClick={() => void endCall()} aria-label="End call"><X size={18}/></button></div>
        {call.call_type === "video" ? <div className="tex-call-video-stage"><video ref={remoteVideoRef} autoPlay playsInline/><video className="tex-call-local-video" ref={localVideoRef} autoPlay muted playsInline/></div> : <div className="tex-call-audio-stage"><div className="tex-call-avatar">{peerName.slice(0,1).toUpperCase()}</div><b>{peerName}</b><span>{call.status === "accepted" ? "Call connected" : "Ringing..."}</span><audio ref={remoteAudioRef} autoPlay/> </div>}
        <div className="tex-call-controls"><button onClick={toggleMute} title={muted ? "Unmute" : "Mute"}>{muted ? <MicOff size={19}/> : <Mic size={19}/>}</button>{call.call_type === "video" && <button onClick={toggleCamera} title={cameraOff ? "Turn camera on" : "Turn camera off"}>{cameraOff ? <VideoOff size={19}/> : <Video size={19}/>}</button>}<button className="tex-call-hangup" onClick={() => void endCall()} title="End call"><PhoneOff size={19}/></button></div>
        {callError && <p className="tex-call-error">{callError}</p>}
      </div>
    </div>}
    {callError && !call && <div className="tex-call-error-toast"><span>{callError}</span><button onClick={() => setCallError("")}><X size={15}/></button></div>}
  </>;
}
