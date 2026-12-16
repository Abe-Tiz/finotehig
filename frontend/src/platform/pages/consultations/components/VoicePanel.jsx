import { useEffect, useState } from 'react';
import { getRtcEngine } from '../../../../lib/rtc';
import { Button } from '../../../../shared/components/ui/Button';

export function VoicePanel({ consultationId, rtc }) {
  const [engine, setEngine] = useState(null);
  const [muted, setMuted] = useState(false);
  const [unavailable, setUnavailable] = useState(false);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const e = await getRtcEngine({ channel: consultationId, token: rtc.token, uid: rtc.uid });
        if (!mounted) { e.leave?.(); return; }
        e.on?.('user-published', async (user, mediaType) => {
          await e.subscribe?.(user, mediaType);
          if (mediaType === 'audio') user.audioTrack?.play();
        });
        await e.join?.();
        await e.publishLocalAudio?.();
        setEngine(e);
      } catch { setUnavailable(true); }
    })();
    return () => { mounted = false; if (engine) { engine.leave?.(); setEngine(null); } };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [consultationId, rtc?.token]);

  const toggleMute = () => {
    if (!engine) return;
    muted ? engine.unmuteAudio?.() : engine.muteAudio?.();
    setMuted(!muted);
  };

  if (unavailable) {
    return <div className="card card-body text-center text-ink-500">
      Voice is not configured yet. Chat and transcript are available.
    </div>;
  }

  return (
    <div className="flex items-center justify-center h-full bg-navy-900 rounded-lg">
      <div className="text-center space-y-4">
        <div className="w-24 h-24 rounded-full bg-brand-500 mx-auto flex items-center justify-center text-white text-3xl">
          🎙
        </div>
        <p className="text-white">Voice session in progress</p>
        <Button onClick={toggleMute} variant={muted ? 'primary' : 'ghost'}>
          {muted ? 'Unmute' : 'Mute'}
        </Button>
      </div>
    </div>
  );
}