'use client';

import { useState, useEffect, useRef, useCallback, useReducer } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Mic,
  MicOff,
  Video,
  VideoOff,
  PhoneOff,
  Monitor,
  MonitorOff,
  RefreshCw,
  AlertCircle,
  AlertTriangle,
  FileText,
  Upload,
  X,
  NotebookPen,
} from 'lucide-react';
import CallHeader from '@/components/video/CallHeader';
import SessionNotesPanel from '@/components/video/SessionNotesPanel';
import CallUploadDialog from '@/components/video/CallUploadDialog';
import { listFiles } from '@/lib/fileApi';

const DEFAULT_ICE_SERVERS = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
  { urls: 'stun:stun2.l.google.com:19302' },
];

const AUDIO_CONSTRAINTS = {
  echoCancellation: true,
  noiseSuppression: true,
  autoGainControl: true,
};

const VIDEO_CONSTRAINTS = {
  width: { ideal: 1280 },
  height: { ideal: 720 },
  facingMode: 'user',
};

const DEFAULT_REMOTE_STATE = { cameraOff: false, micMuted: false, screenSharing: false };

// Add ICE candidates that arrived before the remote description was set
async function drainCandidates(pc, queueRef) {
  while (queueRef.current.length > 0) {
    const cand = queueRef.current.shift();
    try {
      await pc.addIceCandidate(cand);
    } catch (e) {
      console.warn('[WebRTC] Error adding queued ICE candidate:', e);
    }
  }
}

export default function WebRTCVideoCall({
  token,
  roomName,
  identity,
  name,
  onLeave,
  iceServers = DEFAULT_ICE_SERVERS,
  wsUrl,
  role = 'patient', // 'doctor' | 'patient'
  meeting, // the appointment: who is in it, when it ends, and (for the doctor) the notes so far
}) {
  const isDoctor = role === 'doctor';
  const queryClient = useQueryClient();
  const meetingId = meeting?.id || roomName;
  const other = isDoctor ? meeting?.patient : meeting?.doctor;
  const otherId = other?.id;
  const withTitle = (n = '') => (isDoctor || /^(dr|prof)\.?\s/i.test(n.trim()) ? n.trim() : `Dr. ${n.trim()}`);
  const otherName = other?.name ? withTitle(other.name) : remotePeerFallbackName();
  function remotePeerFallbackName() {
    return isDoctor ? 'the patient' : 'your specialist';
  }
  const [localStream, setLocalStream] = useState(null);
  const [remotePeer, setRemotePeer] = useState(null);
  const [remoteState, setRemoteState] = useState(DEFAULT_REMOTE_STATE);
  const [mediaReady, setMediaReady] = useState(false);
  const [isMicMuted, setIsMicMuted] = useState(false);
  const [isCameraOff, setIsCameraOff] = useState(false);
  const [isScreenSharing, setIsScreenSharing] = useState(false);
  const [connectionStatus, setConnectionStatus] = useState('connecting'); // 'connecting' | 'connected' | 'waiting' | 'failed'
  const [deviceError, setDeviceError] = useState(null);
  const [deviceWarning, setDeviceWarning] = useState(null);
  const [needsPlayClick, setNeedsPlayClick] = useState(false);

  // Force a re-render when remote track state (muted/ended) changes
  const [, bump] = useReducer((x) => x + 1, 0);

  const localVideoRef = useRef(null);
  const remoteVideoRef = useRef(null);
  const pcRef = useRef(null);
  const wsRef = useRef(null);
  const localStreamRef = useRef(null);
  const remoteStreamRef = useRef(new MediaStream());
  const iceCandidatesQueue = useRef([]);
  const screenTrackRef = useRef(null);
  const screenStreamRef = useRef(null);
  const isScreenSharingRef = useRef(false);
  const isOffererRef = useRef(false);
  const iceServersRef = useRef(iceServers);
  iceServersRef.current = iceServers;
  const refreshFilesRef = useRef(() => {});

  // ---------------------------------------------------------------------------
  // Helpers
  // ---------------------------------------------------------------------------

  const getWebSocketUrl = useCallback(() => {
    if (wsUrl) return wsUrl;

    const baseEndpoint = process.env.NEXT_PUBLIC_BASE_ENDPOINT || 'http://localhost:8000';
    try {
      const url = new URL(baseEndpoint);
      const wsProtocol = url.protocol === 'https:' ? 'wss:' : 'ws:';
      return `${wsProtocol}//${url.host}/ws/meeting`;
    } catch {
      const wsProtocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      return `${wsProtocol}//${window.location.host}/ws/meeting`;
    }
  }, [wsUrl]);

  const sendSignal = useCallback((msg) => {
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      try {
        ws.send(JSON.stringify(msg));
        return true;
      } catch (_) { }
    }
    return false;
  }, []);

  // The RTP sender for audio or video (works on both offerer and answerer side)
  const getSender = useCallback((kind) => {
    const t = pcRef.current?.getTransceivers().find((tr) => tr.receiver?.track?.kind === kind);
    return t ? t.sender : null;
  }, []);

  const attachRemote = useCallback(() => {
    const el = remoteVideoRef.current;
    if (!el) return;
    if (el.srcObject !== remoteStreamRef.current) el.srcObject = remoteStreamRef.current;
    const p = el.play();
    if (p && p.catch) {
      p.catch((err) => {
        // Autoplay with sound blocked until the user interacts with the page
        if (err && err.name === 'NotAllowedError') setNeedsPlayClick(true);
      });
    }
  }, []);

  // Callback ref: the remote <video> mounts/unmounts as peers come and go
  const setRemoteVideoEl = useCallback(
    (el) => {
      remoteVideoRef.current = el;
      if (el) attachRemote();
    },
    [attachRemote]
  );

  // Tear down the peer connection and forget the remote media
  const resetPeer = useCallback(() => {
    const pc = pcRef.current;
    if (pc) {
      pc.onicecandidate = null;
      pc.ontrack = null;
      pc.oniceconnectionstatechange = null;
      try {
        pc.close();
      } catch (_) { }
      pcRef.current = null;
    }
    iceCandidatesQueue.current = [];
    remoteStreamRef.current = new MediaStream();
    if (remoteVideoRef.current) remoteVideoRef.current.srcObject = null;
    bump();
  }, []);

  // The track we should currently be sending for a given kind
  const currentTrackFor = (kind) => {
    if (kind === 'video' && isScreenSharingRef.current && screenTrackRef.current) {
      return screenTrackRef.current;
    }
    return localStreamRef.current?.getTracks().find((t) => t.kind === kind) || null;
  };

  const createPeerConnection = useCallback(
    (asOfferer) => {
      if (pcRef.current) return pcRef.current;

      const servers = iceServersRef.current;
      const pc = new RTCPeerConnection({
        iceServers: servers && servers.length > 0 ? servers : DEFAULT_ICE_SERVERS,
      });

      // The offerer creates one audio and one video transceiver up front. Cameras, mics
      // and screen shares are then swapped in with replaceTrack, so no renegotiation is needed.
      // (The answerer gets its transceivers from the remote offer, see the 'offer' case.)
      if (asOfferer) {
        const stream = localStreamRef.current;
        ['audio', 'video'].forEach((kind) => {
          const track = currentTrackFor(kind);
          pc.addTransceiver(track || kind, {
            direction: 'sendrecv',
            streams: track && stream ? [stream] : [],
          });
        });
      }

      pc.onicecandidate = (e) => {
        if (e.candidate) sendSignal({ type: 'ice-candidate', candidate: e.candidate });
      };

      pc.ontrack = (e) => {
        console.log('[WebRTC] Received remote track:', e.track.kind);
        const rs = remoteStreamRef.current;
        if (!rs.getTracks().includes(e.track)) rs.addTrack(e.track);
        e.track.onunmute = bump;
        e.track.onmute = bump;
        e.track.onended = bump;
        attachRemote();
        bump();
      };

      pc.oniceconnectionstatechange = async () => {
        if (pcRef.current !== pc) return;
        const s = pc.iceConnectionState;
        console.log('[WebRTC] ICE Connection State:', s);
        if (s === 'connected' || s === 'completed') {
          setConnectionStatus('connected');
        } else if (s === 'disconnected') {
          setConnectionStatus('waiting');
        } else if (s === 'failed' && isOffererRef.current) {
          // Only the offerer restarts ICE, so both sides never offer at once
          try {
            console.warn('[WebRTC] ICE failed. Restarting ICE...');
            const offer = await pc.createOffer({ iceRestart: true });
            await pc.setLocalDescription(offer);
            sendSignal({ type: 'offer', sdp: pc.localDescription });
          } catch (err) {
            console.error('[WebRTC] ICE restart failed:', err);
          }
        }
      };

      pcRef.current = pc;
      return pc;
    },
    [attachRemote, sendSignal]
  );

  // ---------------------------------------------------------------------------
  // Leave
  // ---------------------------------------------------------------------------

  const handleLeave = useCallback(() => {
    if (screenTrackRef.current) {
      screenTrackRef.current.stop();
      screenTrackRef.current = null;
    }
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((track) => track.stop());
    }
    const ws = wsRef.current;
    wsRef.current = null; // handlers ignore events from a socket that is no longer current
    if (ws) {
      try {
        if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify({ type: 'leave' }));
      } catch (_) { }
      ws.close();
    }
    if (pcRef.current) {
      try {
        pcRef.current.close();
      } catch (_) { }
      pcRef.current = null;
    }
    if (onLeave) onLeave();
    else window.location.href = '/';
  }, [onLeave]);

  // ---------------------------------------------------------------------------
  // Local media (camera + mic) with fallbacks
  // ---------------------------------------------------------------------------

  useEffect(() => {
    let active = true;

    async function initMedia() {
      let stream = null;

      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        if (active) {
          setIsCameraOff(true);
          setIsMicMuted(true);
          setDeviceError(
            'Camera and microphone need a secure (https) connection. You joined in listen-only mode.'
          );
          setMediaReady(true);
        }
        return;
      }

      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: VIDEO_CONSTRAINTS,
          audio: AUDIO_CONSTRAINTS,
        });
        if (active) {
          setIsCameraOff(false);
          setIsMicMuted(false);
        }
      } catch (videoErr) {
        console.warn('[WebRTC] Full video+audio media request failed:', videoErr);

        try {
          stream = await navigator.mediaDevices.getUserMedia({ audio: AUDIO_CONSTRAINTS });
          if (active) {
            setIsCameraOff(true);
            setIsMicMuted(false);
            setDeviceWarning(
              videoErr.name === 'NotReadableError'
                ? 'Camera is in use by another tab or app. Connected with microphone only.'
                : 'Camera is unavailable. Connected with microphone only.'
            );
          }
        } catch (audioErr) {
          console.warn('[WebRTC] Microphone fallback also failed:', audioErr);
          if (active) {
            setIsCameraOff(true);
            setIsMicMuted(true);
            setDeviceError(
              videoErr.name === 'NotAllowedError' || audioErr.name === 'NotAllowedError'
                ? 'Camera/microphone access was denied. You joined in listen-only mode.'
                : 'Could not access camera or microphone. You joined in listen-only mode.'
            );
          }
        }
      }

      if (!active) {
        if (stream) stream.getTracks().forEach((t) => t.stop());
        return;
      }

      if (stream) {
        localStreamRef.current = stream;
        setLocalStream(stream);
      }
      // Always flag media as ready so the signaling connection proceeds
      setMediaReady(true);
    }

    initMedia();

    return () => {
      active = false;
    };
  }, []);

  // Release devices when the component unmounts
  useEffect(() => {
    return () => {
      if (screenTrackRef.current) screenTrackRef.current.stop();
      if (localStreamRef.current) localStreamRef.current.getTracks().forEach((t) => t.stop());
    };
  }, []);

  // Keep the local preview in sync (the <video> element is always mounted)
  useEffect(() => {
    const el = localVideoRef.current;
    if (!el) return;
    const src = isScreenSharing ? screenStreamRef.current : localStream;
    if (el.srcObject !== src) el.srcObject = src;
  }, [localStream, isScreenSharing]);

  // ---------------------------------------------------------------------------
  // Signaling
  // ---------------------------------------------------------------------------

  useEffect(() => {
    if (!token || !roomName || !mediaReady) return;

    const signalingEndpoint = `${getWebSocketUrl()}?token=${encodeURIComponent(
      token
    )}&meetingId=${encodeURIComponent(roomName)}`;
    console.log('[WebRTC] Connecting to signaling server');

    const ws = new WebSocket(signalingEndpoint);
    wsRef.current = ws;

    const pingInterval = setInterval(() => {
      if (ws.readyState === WebSocket.OPEN) {
        try {
          ws.send(JSON.stringify({ type: 'ping' }));
        } catch (_) { }
      }
    }, 15000);

    ws.onopen = () => {
      console.log('[WebRTC] Connected to signaling server');
      setConnectionStatus('waiting');
    };

    const handleMessage = async (event) => {
      if (wsRef.current !== ws) return; // stale socket
      const data = JSON.parse(event.data);

      switch (data.type) {
        case 'joined': {
          console.log('[WebRTC] Joined room. Peers:', data.peers);
          const peers = data.peers || [];
          if (peers.length > 0) {
            // Someone is already here: the newcomer is always the offerer
            setRemotePeer(peers[0]);
            isOffererRef.current = true;
            resetPeer();
            const pc = createPeerConnection(true);
            const offer = await pc.createOffer();
            await pc.setLocalDescription(offer);
            sendSignal({ type: 'offer', sdp: pc.localDescription });
          }
          break;
        }

        case 'user-joined': {
          console.log('[WebRTC] New user joined room:', data.peer);
          setRemotePeer(data.peer);
          setRemoteState(DEFAULT_REMOTE_STATE);
          isOffererRef.current = false;
          // Fresh start. The newcomer will send us an offer.
          resetPeer();
          break;
        }

        case 'offer': {
          console.log('[WebRTC] Received offer from:', data.sender);
          if (data.sender) setRemotePeer(data.sender);

          let pc = pcRef.current;
          if (pc && isOffererRef.current && pc.signalingState !== 'stable') {
            console.warn('[WebRTC] Ignoring offer while our own offer is pending');
            break;
          }
          const isFirstOffer = !pc || !pc.remoteDescription;
          if (!pc) pc = createPeerConnection(false);

          await pc.setRemoteDescription(new RTCSessionDescription(data.sdp));

          if (isFirstOffer) {
            // Transceivers were created by the remote offer. Attach our tracks and send back.
            for (const t of pc.getTransceivers()) {
              const kind = t.receiver?.track?.kind;
              if (!kind) continue;
              const track = currentTrackFor(kind);
              try {
                if (track) await t.sender.replaceTrack(track);
              } catch (e) {
                console.warn('[WebRTC] replaceTrack on answer failed:', e);
              }
              try {
                t.direction = 'sendrecv';
              } catch (_) { }
            }
          }

          await drainCandidates(pc, iceCandidatesQueue);

          const answer = await pc.createAnswer();
          await pc.setLocalDescription(answer);
          sendSignal({ type: 'answer', sdp: pc.localDescription });
          break;
        }

        case 'answer': {
          console.log('[WebRTC] Received answer from peer');
          const pc = pcRef.current;
          if (pc && pc.signalingState === 'have-local-offer') {
            await pc.setRemoteDescription(new RTCSessionDescription(data.sdp));
            await drainCandidates(pc, iceCandidatesQueue);
          }
          break;
        }

        case 'ice-candidate': {
          if (!data.candidate) break;
          const pc = pcRef.current;
          if (pc && pc.remoteDescription && pc.remoteDescription.type) {
            try {
              await pc.addIceCandidate(data.candidate);
            } catch (e) {
              console.warn('[WebRTC] Failed to add ICE candidate:', e);
            }
          } else {
            iceCandidatesQueue.current.push(data.candidate);
          }
          break;
        }

        case 'file-shared':
          refreshFilesRef.current();
          break;

        case 'media-state': {
          if (data.state) setRemoteState({ ...DEFAULT_REMOTE_STATE, ...data.state });
          break;
        }

        case 'user-left': {
          console.log('[WebRTC] Participant left the call');
          setRemotePeer(null);
          setRemoteState(DEFAULT_REMOTE_STATE);
          setConnectionStatus('waiting');
          isOffererRef.current = false;
          resetPeer();
          break;
        }

        case 'error': {
          console.error('[WebRTC] Server error:', data.message);
          setDeviceError(data.message || 'Room connection error');
          break;
        }

        default:
          break;
      }
    };

    // Process signaling messages strictly one at a time, in arrival order
    let chain = Promise.resolve();
    ws.onmessage = (event) => {
      chain = chain
        .then(() => handleMessage(event))
        .catch((err) => console.error('[WebRTC] Failed to process message:', err));
    };

    ws.onerror = (err) => {
      if (wsRef.current !== ws) return;
      console.error('[WebRTC] Signaling WebSocket error:', err);
      setConnectionStatus('failed');
    };

    ws.onclose = (event) => {
      clearInterval(pingInterval);
      if (wsRef.current !== ws) return; // intentional close or replaced
      console.log('[WebRTC] Signaling socket closed:', event.code, event.reason);
      setConnectionStatus('failed');
      if (event.code !== 1000) {
        setDeviceError(event.reason || 'Lost connection to the meeting server.');
      }
      if (event.code >= 4000) {
        setRemotePeer(null);
        resetPeer();
      }
    };

    return () => {
      clearInterval(pingInterval);
      try {
        if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify({ type: 'leave' }));
      } catch (_) { }
      if (wsRef.current === ws) wsRef.current = null;
      ws.close();
      setRemotePeer(null);
      isOffererRef.current = false;
      resetPeer();
    };
  }, [token, roomName, mediaReady, createPeerConnection, getWebSocketUrl, resetPeer, sendSignal]);

  // Tell the other side whether our camera/mic/screen are on, so it can show an avatar
  // instead of black frames. Re-sent whenever the peer changes or our state changes.
  useEffect(() => {
    if (!remotePeer) return;
    const hasVideoTrack = (localStream?.getVideoTracks().length ?? 0) > 0;
    sendSignal({
      type: 'media-state',
      state: {
        cameraOff: isCameraOff || !hasVideoTrack,
        micMuted: isMicMuted,
        screenSharing: isScreenSharing,
      },
    });
  }, [remotePeer, isCameraOff, isMicMuted, isScreenSharing, localStream, sendSignal]);

  // ---------------------------------------------------------------------------
  // Controls
  // ---------------------------------------------------------------------------

  const toggleMic = async () => {
    const audioTrack = localStreamRef.current?.getAudioTracks()[0];
    if (audioTrack) {
      audioTrack.enabled = !audioTrack.enabled;
      setIsMicMuted(!audioTrack.enabled);
      return;
    }

    // No mic yet (denied or missing at join): try to acquire it now
    try {
      const s = await navigator.mediaDevices.getUserMedia({ audio: AUDIO_CONSTRAINTS });
      const newTrack = s.getAudioTracks()[0];
      const stream = localStreamRef.current || new MediaStream();
      stream.addTrack(newTrack);
      localStreamRef.current = stream;
      setLocalStream(new MediaStream(stream.getTracks()));
      setIsMicMuted(false);
      setDeviceError(null);
      await getSender('audio')?.replaceTrack(newTrack);
    } catch (err) {
      console.error('Failed to acquire microphone on retry:', err);
    }
  };

  const toggleCamera = async () => {
    const videoTrack = localStreamRef.current?.getVideoTracks()[0];
    if (videoTrack) {
      videoTrack.enabled = !videoTrack.enabled;
      setIsCameraOff(!videoTrack.enabled);
      return;
    }

    // No camera yet (locked by another tab/app at join): try again now
    try {
      const s = await navigator.mediaDevices.getUserMedia({ video: VIDEO_CONSTRAINTS });
      const newTrack = s.getVideoTracks()[0];
      const stream = localStreamRef.current || new MediaStream();
      stream.addTrack(newTrack);
      localStreamRef.current = stream;
      setLocalStream(new MediaStream(stream.getTracks()));
      setIsCameraOff(false);
      setDeviceWarning(null);
      setDeviceError(null);
      // If we are sharing the screen, the camera goes back out when sharing stops
      if (!isScreenSharingRef.current) await getSender('video')?.replaceTrack(newTrack);
    } catch (err) {
      console.error('Failed to acquire camera on retry:', err);
      setDeviceWarning('Camera is still in use by another tab or unavailable.');
    }
  };

  const stopScreenShare = useCallback(async () => {
    const t = screenTrackRef.current;
    if (t) {
      t.onended = null;
      t.stop();
    }
    screenTrackRef.current = null;
    screenStreamRef.current = null;
    isScreenSharingRef.current = false;
    const cam = localStreamRef.current?.getVideoTracks()[0] || null;
    try {
      await getSender('video')?.replaceTrack(cam);
    } catch (e) {
      console.warn('[WebRTC] Failed to restore camera track:', e);
    }
    setIsScreenSharing(false);
  }, [getSender]);

  const toggleScreenShare = async () => {
    if (isScreenSharingRef.current) {
      await stopScreenShare();
      return;
    }
    if (!navigator.mediaDevices?.getDisplayMedia) {
      setDeviceWarning('Screen sharing is not supported in this browser.');
      return;
    }
    try {
      const screenStream = await navigator.mediaDevices.getDisplayMedia({ video: true });
      const screenTrack = screenStream.getVideoTracks()[0];
      try {
        screenTrack.contentHint = 'detail';
      } catch (_) { }
      screenStreamRef.current = screenStream;
      screenTrackRef.current = screenTrack;
      isScreenSharingRef.current = true;

      await getSender('video')?.replaceTrack(screenTrack);

      // Browser's own "Stop sharing" button
      screenTrack.onended = () => {
        stopScreenShare();
      };

      setIsScreenSharing(true);
    } catch (err) {
      console.warn('Screen share cancelled or failed:', err);
    }
  };

  // ---------------------------------------------------------------------------
  // Call timer, connection quality, shared files and notes
  // ---------------------------------------------------------------------------

  const [now, setNow] = useState(() => Date.now());
  const [startedAt, setStartedAt] = useState(null);
  const [quality, setQuality] = useState('connecting'); // 'good' | 'weak' | 'reconnecting' | 'connecting'
  const [notesOpen, setNotesOpen] = useState(false);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [toasts, setToasts] = useState([]);
  const notesRef = useRef(null);
  const seenFiles = useRef(null);

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  // The timer starts when the two people are first connected
  useEffect(() => {
    if (connectionStatus === 'connected' && !startedAt) setStartedAt(Date.now());
  }, [connectionStatus, startedAt]);

  // How the connection is doing, from what the browser measures every few seconds
  useEffect(() => {
    let alive = true;
    let lastLost = 0;
    let lastRecv = 0;
    const check = async () => {
      const pc = pcRef.current;
      if (!pc) return alive && setQuality('connecting');
      const st = pc.iceConnectionState;
      if (st === 'disconnected' || st === 'failed') return alive && setQuality('reconnecting');
      if (st !== 'connected' && st !== 'completed') return alive && setQuality('connecting');
      try {
        const stats = await pc.getStats();
        let rtt = null;
        let lost = 0;
        let recv = 0;
        stats.forEach((r) => {
          if (r.type === 'candidate-pair' && r.state === 'succeeded' && r.nominated && typeof r.currentRoundTripTime === 'number') rtt = r.currentRoundTripTime;
          if (r.type === 'inbound-rtp' && !r.isRemote) {
            lost += r.packetsLost || 0;
            recv += r.packetsReceived || 0;
          }
        });
        const dLost = lost - lastLost;
        const dRecv = recv - lastRecv;
        lastLost = lost;
        lastRecv = recv;
        const lossRate = dRecv + dLost > 0 ? dLost / (dRecv + dLost) : 0;
        if (alive) setQuality((rtt !== null && rtt > 0.4) || lossRate > 0.08 ? 'weak' : 'good');
      } catch (_) {
        if (alive) setQuality('good');
      }
    };
    check();
    const t = setInterval(check, 3000);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, [connectionStatus]);

  // Files shared on this call. The other side's upload is announced over the call, and the list is also checked
  // every few seconds in case that message is missed.
  const { data: callFiles = [] } = useQuery({
    queryKey: ['callFiles', meetingId, role],
    queryFn: () => listFiles(otherId, { asPatient: !isDoctor, appointmentId: meetingId }),
    select: (r) => r?.data || [],
    enabled: !!otherId && !!meetingId,
    refetchInterval: 4000,
  });
  const refreshFiles = useCallback(() => queryClient.invalidateQueries({ queryKey: ['callFiles', meetingId] }), [queryClient, meetingId]);
  refreshFilesRef.current = refreshFiles;

  // A short notice when the other person shares something (not for what was there before the call, nor for our own uploads)
  useEffect(() => {
    if (seenFiles.current === null) {
      seenFiles.current = new Set(callFiles.map((f) => f.id));
      return;
    }
    const fresh = callFiles.filter((f) => !seenFiles.current.has(f.id));
    fresh.forEach((f) => seenFiles.current.add(f.id));
    const theirs = fresh.filter((f) => !f.fromMe);
    if (theirs.length) {
      setToasts((t) => [...t, ...theirs.map((f) => ({ id: f.id, file: f }))].slice(-3));
      theirs.forEach((f) => setTimeout(() => setToasts((t) => t.filter((x) => x.id !== f.id)), 12000));
    }
  }, [callFiles]);

  const viewFile = async (f) => {
    try {
      const { getFileLink } = await import('@/lib/fileApi');
      const res = await getFileLink(f.id, { asPatient: !isDoctor });
      window.open(res.data.url, '_blank', 'noopener,noreferrer');
    } catch (_) { }
  };

  // Ending the call: save any notes still being typed, then leave
  const endCall = async () => {
    try {
      await notesRef.current?.flush?.();
    } catch (_) { }
    queryClient.invalidateQueries({ queryKey: ['doctorAppointments'] });
    handleLeave();
  };

  // ---------------------------------------------------------------------------
  // Render
  // ---------------------------------------------------------------------------

  const remoteVideoTrack = remoteStreamRef.current
    .getVideoTracks()
    .find((t) => t.readyState === 'live');
  const remoteHasVideo =
    !!remoteVideoTrack &&
    !remoteVideoTrack.muted &&
    (!remoteState.cameraOff || remoteState.screenSharing);

  const showLocalVideo =
    isScreenSharing || (!isCameraOff && (localStream?.getVideoTracks().length ?? 0) > 0);

  const remoteLabel = remotePeer?.name || otherName;
  const controlBtn = (on) =>
    `flex h-12 w-12 items-center justify-center rounded-full transition-colors active:scale-95 ${on ? 'bg-white/15 text-white hover:bg-white/25' : 'bg-white/15 text-white hover:bg-white/25'}`;
  const labelCls = 'text-[13px] font-medium text-white/80';

  return (
    <div className="flex h-dvh flex-col bg-ink text-white select-none">
      <CallHeader
        title={`Session with ${otherName}`}
        live={connectionStatus === 'connected'}
        startedAt={startedAt}
        now={now}
        scheduledEnd={meeting?.scheduledEnd}
        quality={quality}
      />

      <div className="relative flex min-h-0 flex-1">
        {/* ---- Video stage ---- */}
        <div className="relative min-w-0 flex-1 overflow-hidden bg-[#0B1220]">
          {/* The other person: large. Always mounted so audio keeps playing; the avatar covers it when there is no video. */}
          <video
            ref={setRemoteVideoEl}
            autoPlay
            playsInline
            className={`absolute inset-0 h-full w-full bg-black ${remoteState.screenSharing ? 'object-contain' : 'object-cover'} ${remotePeer ? '' : 'invisible'}`}
          />

          {remotePeer && !remoteHasVideo && (
            <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#0B1220]">
              <div className="flex h-24 w-24 items-center justify-center rounded-full bg-primary-light font-heading text-[36px] font-bold text-primary">
                {remoteLabel.replace(/^dr\.?\s+/i, '').charAt(0).toUpperCase() || 'P'}
              </div>
              <p className="mt-3 text-[16px] font-semibold">{remoteLabel}</p>
              <p className="text-[13px] text-white/60">{connectionStatus === 'connected' ? 'Camera off' : 'Connecting...'}</p>
            </div>
          )}

          {remotePeer && (
            <div className="absolute left-4 top-4 z-10 flex items-center gap-2 rounded-control bg-black/50 px-3 py-1.5 text-[13px] font-medium backdrop-blur-sm">
              {remoteLabel}
              {remoteState.micMuted && <MicOff className="h-3.5 w-3.5 text-warning" aria-label="Muted" />}
            </div>
          )}

          {needsPlayClick && (
            <button
              type="button"
              onClick={() => {
                setNeedsPlayClick(false);
                attachRemote();
              }}
              className="absolute inset-0 z-20 bg-black/70 text-[16px] font-semibold text-white"
            >
              Tap to turn on the sound
            </button>
          )}

          {/* Waiting for the other person */}
          {!remotePeer && (
            <div className="absolute inset-0 flex items-center justify-center p-6">
              <div className="max-w-sm rounded-card bg-black/50 px-6 py-5 text-center backdrop-blur-sm" role="status">
                <span className="relative mx-auto mb-3 flex h-3 w-3">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-primary opacity-75" />
                  <span className="relative inline-flex h-3 w-3 rounded-full bg-primary" />
                </span>
                <p className="text-[16px] font-semibold">Waiting for {otherName} to join</p>
                <p className="mt-1 text-[13px] leading-[1.5] text-white/70">The call connects as soon as they arrive.</p>
              </div>
            </div>
          )}

          {/* Messages about the camera or microphone */}
          <div className="absolute right-4 top-4 z-10 flex max-w-sm flex-col gap-2">
            {deviceWarning && (
              <div className="flex items-start gap-2.5 rounded-control bg-warning-light p-3 text-[13px] text-warning-text" role="status">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <div className="flex-1">
                  <p>{deviceWarning}</p>
                  <button type="button" onClick={toggleCamera} className="mt-1 inline-flex min-h-[32px] items-center gap-1 font-semibold underline">
                    <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                    Try the camera again
                  </button>
                </div>
              </div>
            )}
            {deviceError && (
              <div className="flex items-start gap-2.5 rounded-control bg-error-light p-3 text-[13px] text-error" role="alert">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <p className="flex-1">{deviceError}</p>
              </div>
            )}
          </div>

          {/* You: the small picture, bottom right */}
          <div className="absolute bottom-28 right-3 z-10 aspect-[4/3] w-[34vw] max-w-[230px] overflow-hidden rounded-card bg-[#1B2740] ring-2 ring-white/80 shadow-elev-3 sm:bottom-24 sm:right-4 sm:w-[220px]">
            <video ref={localVideoRef} autoPlay playsInline muted className={`h-full w-full ${isScreenSharing ? 'object-contain' : 'scale-x-[-1] object-cover'}`} />
            {!showLocalVideo && (
              <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#1B2740] text-center">
                <span className="flex h-12 w-12 items-center justify-center rounded-full bg-white/15 font-heading text-[20px] font-bold">{(name || 'Y').replace(/^dr\.?\s+/i, '').charAt(0).toUpperCase()}</span>
                <span className="mt-1 text-[13px] text-white/70">Camera off</span>
              </div>
            )}
            <span className="absolute bottom-1.5 left-1.5 flex items-center gap-1 rounded-sm bg-black/50 px-1.5 py-0.5 text-[13px] font-medium">
              You{isScreenSharing ? ' · sharing' : ''}
              {isMicMuted && <MicOff className="h-3 w-3 text-warning" aria-label="Muted" />}
            </span>
          </div>

          {/* A file the other person just shared */}
          {toasts.length > 0 && (
            <div className="absolute bottom-28 left-3 z-20 flex w-[min(92vw,340px)] flex-col gap-2 sm:bottom-24 sm:left-4" aria-live="polite">
              {toasts.map((t) => (
                <div key={t.id} className="flex items-center gap-3 rounded-card bg-surface p-3 text-ink shadow-elev-3">
                  <FileText className="h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[14px] font-semibold">{t.file.name}</p>
                    <p className="text-[13px] text-muted">{isDoctor ? 'Shared by the patient' : 'Shared by your specialist'}</p>
                  </div>
                  <button type="button" onClick={() => viewFile(t.file)} className="min-h-[44px] rounded-control px-3 text-[14px] font-semibold text-primary hover:bg-primary-light">
                    View
                  </button>
                  <button type="button" onClick={() => setToasts((x) => x.filter((y) => y.id !== t.id))} className="flex h-9 w-9 items-center justify-center rounded-control text-muted hover:bg-subtle" aria-label="Dismiss">
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* Controls */}
          <div className="absolute bottom-4 left-1/2 z-30 -translate-x-1/2">
            <div className="flex items-start gap-3 rounded-full bg-ink/95 px-4 py-2.5 shadow-elev-3 ring-1 ring-white/10 sm:gap-5 sm:px-6">
              <button type="button" onClick={toggleMic} className="flex flex-col items-center gap-1" aria-pressed={isMicMuted} aria-label={isMicMuted ? 'Unmute microphone' : 'Mute microphone'}>
                <span className={`${controlBtn(!isMicMuted)} ${isMicMuted ? '!bg-warning-light !text-warning-text' : ''}`}>{isMicMuted ? <MicOff className="h-5 w-5" /> : <Mic className="h-5 w-5" />}</span>
                <span className={labelCls}>{isMicMuted ? 'Unmute' : 'Mute'}</span>
              </button>
              <button type="button" onClick={toggleCamera} className="flex flex-col items-center gap-1" aria-pressed={isCameraOff} aria-label={isCameraOff ? 'Turn the camera on' : 'Turn the camera off'}>
                <span className={`${controlBtn(!isCameraOff)} ${isCameraOff ? '!bg-warning-light !text-warning-text' : ''}`}>{isCameraOff ? <VideoOff className="h-5 w-5" /> : <Video className="h-5 w-5" />}</span>
                <span className={labelCls}>Camera</span>
              </button>
              <button type="button" onClick={toggleScreenShare} className="hidden flex-col items-center gap-1 sm:flex" aria-pressed={isScreenSharing} aria-label={isScreenSharing ? 'Stop sharing your screen' : 'Share your screen'}>
                <span className={`${controlBtn(true)} ${isScreenSharing ? '!bg-primary' : ''}`}>{isScreenSharing ? <MonitorOff className="h-5 w-5" /> : <Monitor className="h-5 w-5" />}</span>
                <span className={labelCls}>Share</span>
              </button>
              <button type="button" onClick={() => setUploadOpen(true)} className="flex flex-col items-center gap-1" aria-label={isDoctor ? 'Upload a prescription' : 'Share a report with your doctor'}>
                <span className={controlBtn(true)}>
                  <Upload className="h-5 w-5" />
                </span>
                <span className={labelCls}>{isDoctor ? 'Prescription' : 'Report'}</span>
              </button>
              {isDoctor && (
                <button type="button" onClick={() => setNotesOpen(true)} className="flex flex-col items-center gap-1 lg:hidden" aria-label="Open session notes">
                  <span className={controlBtn(true)}>
                    <NotebookPen className="h-5 w-5" />
                  </span>
                  <span className={labelCls}>Notes</span>
                </button>
              )}
              <button type="button" onClick={endCall} className="flex flex-col items-center gap-1" aria-label="End the call">
                <span className="flex h-12 w-12 items-center justify-center rounded-full bg-error text-white transition-opacity hover:opacity-90 active:scale-95">
                  <PhoneOff className="h-5 w-5" />
                </span>
                <span className={labelCls}>End call</span>
              </button>
            </div>
          </div>
        </div>

        {/* ---- Doctor's notes: a side panel on a computer, a sheet on a phone. One copy, so nothing is typed twice. ---- */}
        {isDoctor && (
          <>
            {notesOpen && <div className="fixed inset-0 z-40 bg-ink/50 lg:hidden" onClick={() => setNotesOpen(false)} aria-hidden="true" />}
            <aside
              aria-label="Session notes"
              className={`fixed inset-x-0 bottom-0 z-50 h-[78dvh] rounded-t-dialog shadow-elev-3 transition-transform duration-200 lg:static lg:z-auto lg:h-auto lg:w-[360px] lg:shrink-0 lg:translate-y-0 lg:rounded-none lg:shadow-none ${
                notesOpen ? 'translate-y-0' : 'translate-y-full'
              }`}
            >
              <div className="relative h-full overflow-hidden rounded-t-dialog lg:rounded-none">
                <button type="button" onClick={() => setNotesOpen(false)} className="absolute right-2 top-3 z-10 flex h-11 w-11 items-center justify-center rounded-control text-muted hover:bg-subtle lg:hidden" aria-label="Close notes">
                  <X className="h-5 w-5" aria-hidden="true" />
                </button>
                <SessionNotesPanel
                  ref={notesRef}
                  appointmentId={meetingId}
                  initial={meeting?.notes}
                  patientInfo={meeting?.patientInfo}
                  patientName={meeting?.patient?.name}
                  files={callFiles}
                  onUpload={() => setUploadOpen(true)}
                />
              </div>
            </aside>
          </>
        )}
      </div>

      {uploadOpen && otherId && (
        <CallUploadDialog
          otherId={otherId}
          otherName={otherName}
          asPatient={!isDoctor}
          appointmentId={meetingId}
          onUploaded={() => {
            refreshFiles();
            sendSignal({ type: 'file-shared' });
          }}
          onClose={() => setUploadOpen(false)}
        />
      )}
    </div>
  );
}
