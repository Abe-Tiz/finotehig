import { useEffect, useRef, useState } from 'react';
import { getRtcEngine } from '../../../../lib/rtc';

export function VideoPanel({ consultationId, rtc }) {
  const localRef = useRef(null);
  const remoteRef = useRef(null);
  const [engine, setEngine] = useState(null);
  const [unavailable, setUnavailable] = useState(false);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const e = await getRtcEngine({ channel: consultationId, token: rtc.token, uid: rtc.uid });
        if (!mounted) { e.leave?.(); return; }
        e.on?.('user-published', async (user, mediaType) => {
          await e.subscribe?.(user, mediaType);
          if (mediaType === 'video' && remoteRef.current) user.videoTrack?.play(remoteRef.current);
          if (mediaType === 'audio') user.audioTrack?.play();
        });
        await e.join?.();
        if (localRef.current) await e.publishLocalVideo?.(localRef.current);
        await e.publishLocalAudio?.();
        setEngine(e);
      } catch { setUnavailable(true); }
    })();
    return () => { mounted = false; if (engine) { engine.leave?.(); setEngine(null); } };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [consultationId, rtc?.token]);

  if (unavailable) {
    return <div className="card card-body text-center text-ink-500">
      Video is not configured yet. Chat and transcript are available.
    </div>;
  }

  return (
    <div className="grid grid-cols-2 gap-3 h-full">
      <div className="bg-navy-900 rounded-lg overflow-hidden relative">
        <div ref={localRef} className="w-full h-full" />
        <span className="absolute bottom-2 left-2 text-white text-xs bg-black/50 px-2 py-1 rounded">You</span>
      </div>
      <div className="bg-navy-900 rounded-lg overflow-hidden relative">
        <div ref={remoteRef} className="w-full h-full" />
        <span className="absolute bottom-2 left-2 text-white text-xs bg-black/50 px-2 py-1 rounded">Client</span>
      </div>
    </div>
  );
}