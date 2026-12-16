// src/hooks/useWebRTC.js
import { useEffect, useRef, useState, useCallback } from 'react';
import { getSocket } from '../lib/socket';

const ICE_SERVERS = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
  ...(import.meta.env.VITE_TURN_URL
    ? [{
        urls: import.meta.env.VITE_TURN_URL,
        ...(import.meta.env.VITE_TURN_USERNAME ? { username: import.meta.env.VITE_TURN_USERNAME } : {}),
        ...(import.meta.env.VITE_TURN_CREDENTIAL ? { credential: import.meta.env.VITE_TURN_CREDENTIAL } : {}),
      }]
    : []),
];

export function useWebRTC({
  consultationId,
  myId,
  peerId,
  isInitiator,
  token,
  enabled = false,
  mode = 'video',
}) {
  const [localStream, setLocalStream] = useState(null);
  const [remoteStream, setRemoteStream] = useState(null);
  const [connected, setConnected] = useState(false);
  const [error, setError] = useState(null);
  const [micOn, setMicOn] = useState(true);
  const [camOn, setCamOn] = useState(mode === 'video');
  const [pcReady, setPcReady] = useState(false);

  // Screen share
  const [screenSharing, setScreenSharing] = useState(false);
  const [peerScreenSharing, setPeerScreenSharing] = useState(false);

  const localVideoRef = useRef(null);
  const remoteVideoRef = useRef(null);
  const pcRef = useRef(null);
  const streamRef = useRef(null);
  const cameraTrackRef = useRef(null);
  const screenStreamRef = useRef(null);
  const pendingOfferRef = useRef(null);
  const pendingIceRef = useRef([]);
  const offerSentRef = useRef(false);
  const startingShareRef = useRef(false);

  // Attach local stream to its <video>
  useEffect(() => {
    if (localVideoRef.current && localStream) {
      localVideoRef.current.srcObject = localStream;
    }
  }, [localStream]);

  // Attach remote stream
  useEffect(() => {
    if (remoteVideoRef.current && remoteStream) {
      remoteVideoRef.current.srcObject = remoteStream;
    }
  }, [remoteStream]);

  // ── Peer-connection setup ────────────────────────────────────────
  useEffect(() => {
    if (!enabled || !consultationId || !token) return;

    let cancelled = false;
    const socket = getSocket(token);
    let pc;

    async function processOffer(sdp) {
      if (!pc || pc.signalingState === 'closed') {
        pendingOfferRef.current = sdp;
        return;
      }
      try {
        await pc.setRemoteDescription(new RTCSessionDescription(sdp));
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        socket.emit('rtc:answer', {
          consultation_id: consultationId,
          sdp: pc.localDescription,
        });
        for (const c of pendingIceRef.current) {
          try { await pc.addIceCandidate(new RTCIceCandidate(c)); } catch { /* ignore stale ICE */ }
        }
        pendingIceRef.current = [];
      } catch (e) {
        console.error('processOffer failed', e);
        setError('Failed to negotiate video');
      }
    }

    const onOffer = (data) => {
      if (data.from === myId) return;
      processOffer(data.sdp);
    };

    const onAnswer = async (data) => {
      if (data.from === myId) return;
      if (!pc || pc.signalingState !== 'have-local-offer') return;
      try {
        await pc.setRemoteDescription(new RTCSessionDescription(data.sdp));
        for (const c of pendingIceRef.current) {
          try { await pc.addIceCandidate(new RTCIceCandidate(c)); } catch { /* ignore stale ICE */ }
        }
        pendingIceRef.current = [];
      } catch (e) {
        console.error('onAnswer failed', e);
      }
    };

    const onIce = async (data) => {
      if (data.from === myId) return;
      if (!pc || !pc.remoteDescription) {
        pendingIceRef.current.push(data.candidate);
        return;
      }
      try {
        await pc.addIceCandidate(new RTCIceCandidate(data.candidate));
      } catch { /* ignore invalid ICE */ }
    };

    const onBye = () => {
      setConnected(false);
      setRemoteStream(null);
      setPeerScreenSharing(false);
    };

    const onPeerScreenStarted = (data) => {
      if (data.from === myId) return;
      setPeerScreenSharing(true);
    };

    const onPeerScreenStopped = (data) => {
      if (data.from === myId) return;
      setPeerScreenSharing(false);
    };

    socket.on('rtc:offer', onOffer);
    socket.on('rtc:answer', onAnswer);
    socket.on('rtc:ice', onIce);
    socket.on('rtc:bye', onBye);
    socket.on('rtc:screen_started', onPeerScreenStarted);
    socket.on('rtc:screen_stopped', onPeerScreenStopped);

    async function setup() {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: mode === 'video',
          audio: true,
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        cameraTrackRef.current = stream.getVideoTracks()[0] || null;
        setLocalStream(stream);

        pc = new RTCPeerConnection({ iceServers: ICE_SERVERS });
        pcRef.current = pc;

        stream.getTracks().forEach((t) => pc.addTrack(t, stream));

        pc.ontrack = (event) => {
          const [remote] = event.streams;
          if (remote) {
            setRemoteStream(remote);
            setConnected(true);
          }
        };

        pc.onicecandidate = (event) => {
          if (event.candidate) {
            socket.emit('rtc:ice', {
              consultation_id: consultationId,
              candidate: event.candidate,
            });
          }
        };

        pc.onconnectionstatechange = () => {
          if (pc.connectionState === 'connected') setConnected(true);
          if (['failed', 'closed', 'disconnected'].includes(pc.connectionState)) {
            setConnected(false);
          }
        };

        setPcReady(true);

        if (pendingOfferRef.current) {
          const sdp = pendingOfferRef.current;
          pendingOfferRef.current = null;
          await processOffer(sdp);
        }
      } catch (e) {
        console.error('getUserMedia failed', e);
        setError(
          e?.name === 'NotAllowedError'
            ? 'Camera/microphone permission denied.'
            : e?.message || 'Failed to start audio/video.'
        );
      }
    }

    setup();

    return () => {
      cancelled = true;
      socket.off('rtc:offer', onOffer);
      socket.off('rtc:answer', onAnswer);
      socket.off('rtc:ice', onIce);
      socket.off('rtc:bye', onBye);
      socket.off('rtc:screen_started', onPeerScreenStarted);
      socket.off('rtc:screen_stopped', onPeerScreenStopped);

      try {
        if (socket.connected) {
          if (screenStreamRef.current) {
            socket.emit('rtc:screen_stopped', { consultation_id: consultationId });
          }
          socket.emit('rtc:bye', { consultation_id: consultationId });
        }
      } catch { /* ignore cleanup error */ }

      screenStreamRef.current?.getTracks().forEach((t) => t.stop());
      screenStreamRef.current = null;
      streamRef.current?.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
      cameraTrackRef.current = null;
      pc?.close();
      pcRef.current = null;
      pendingIceRef.current = [];
      offerSentRef.current = false;
      setPcReady(false);
      setScreenSharing(false);
      setPeerScreenSharing(false);
    };
  }, [enabled, consultationId, token, myId, mode]);

  // ── Initiator: send offer once PC + peer are both ready ─────────
  useEffect(() => {
    if (!enabled || !isInitiator) return;
    if (!peerId) return;
    if (!pcReady) return;
    if (offerSentRef.current) return;
    const pc = pcRef.current;
    if (!pc || pc.signalingState !== 'stable') return;

    (async () => {
      try {
        const offer = await pc.createOffer();
        await pc.setLocalDescription(offer);
        offerSentRef.current = true;
        getSocket(token).emit('rtc:offer', {
          consultation_id: consultationId,
          sdp: pc.localDescription,
        });
      } catch (e) {
        console.error('createOffer failed', e);
      }
    })();
  }, [enabled, isInitiator, peerId, pcReady, token, consultationId]);

  const toggleMic = useCallback(() => {
    const track = streamRef.current?.getAudioTracks?.()[0];
    if (track) {
      track.enabled = !track.enabled;
      setMicOn(track.enabled);
    }
  }, []);

  const toggleCamera = useCallback(() => {
    const track = cameraTrackRef.current;
    if (track) {
      track.enabled = !track.enabled;
      setCamOn(track.enabled);
    }
  }, []);

  // ── Screen share ─────────────────────────────────────────────────
  const stopScreenShare = useCallback(async () => {
    try {
      screenStreamRef.current?.getTracks().forEach((t) => t.stop());
      screenStreamRef.current = null;

      const pc = pcRef.current;
      const cameraTrack = cameraTrackRef.current;
      if (pc && cameraTrack) {
        const sender = pc.getSenders().find((s) => s.track?.kind === 'video');
        if (sender) await sender.replaceTrack(cameraTrack);
      }

      if (localVideoRef.current && streamRef.current) {
        localVideoRef.current.srcObject = streamRef.current;
      }
      setScreenSharing(false);

      getSocket(token).emit('rtc:screen_stopped', {
        consultation_id: consultationId,
      });
    } catch (e) {
      console.error('stopScreenShare failed', e);
    }
  }, [consultationId, token]);

  const startScreenShare = useCallback(async () => {
    if (startingShareRef.current || screenStreamRef.current) return;
    startingShareRef.current = true;
    try {
      const screenStream = await navigator.mediaDevices.getDisplayMedia({
        video: { cursor: 'always' },
        audio: false,
      });
      const screenTrack = screenStream.getVideoTracks()[0];
      screenStreamRef.current = screenStream;

      const pc = pcRef.current;
      if (pc) {
        const sender = pc.getSenders().find((s) => s.track?.kind === 'video');
        if (sender) await sender.replaceTrack(screenTrack);
      }

      // Swap local preview to the screen stream
      if (localVideoRef.current) {
        localVideoRef.current.srcObject = screenStream;
      }
      setScreenSharing(true);

      // User clicked "Stop sharing" in the browser chrome
      screenTrack.onended = () => {
        stopScreenShare();
      };

      getSocket(token).emit('rtc:screen_started', {
        consultation_id: consultationId,
      });
    } catch (e) {
      // User cancelled the picker, or permission denied
      if (e?.name !== 'AbortError' && e?.name !== 'NotAllowedError') {
        setError(e?.message || 'Screen share failed.');
      }
      screenStreamRef.current?.getTracks().forEach((t) => t.stop());
      screenStreamRef.current = null;
    } finally {
      startingShareRef.current = false;
    }
  }, [consultationId, token, stopScreenShare]);

  const hangUp = useCallback(() => {
    try {
      if (token && consultationId) {
        if (screenStreamRef.current) {
          getSocket(token).emit('rtc:screen_stopped', {
            consultation_id: consultationId,
          });
        }
        getSocket(token).emit('rtc:bye', { consultation_id: consultationId });
      }
    } catch { /* ignore hangUp emit error */ }
    screenStreamRef.current?.getTracks().forEach((t) => t.stop());
    screenStreamRef.current = null;
    streamRef.current?.getTracks().forEach((t) => t.stop());
    pcRef.current?.close();
    setConnected(false);
    setRemoteStream(null);
    setScreenSharing(false);
  }, [token, consultationId]);

  return {
    localStream,
    remoteStream,
    connected,
    error,
    micOn,
    camOn,
    localVideoRef,
    remoteVideoRef,
    toggleMic,
    toggleCamera,
    hangUp,
    // screen share
    screenSharing,
    peerScreenSharing,
    startScreenShare,
    stopScreenShare,
  };
}