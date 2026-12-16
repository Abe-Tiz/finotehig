// src/lib/rtc.js
let enginePromise = null;

export async function getRtcEngine({ channel, token, uid }) {
  if (enginePromise) return enginePromise;
  enginePromise = (async () => {
    // TODO: import your RTC provider SDK (Agora / Twilio / Daily)
    // Example:
    // const client = AgoraRTC.createClient({ mode: 'rtc', codec: 'vp8' });
    // await client.join(APP_ID, channel, token, uid);
    // return wrap(client);
    throw new Error('RTC provider not configured.');
  })();
  return enginePromise;
}

export function resetRtcEngine() {
  enginePromise = null;
}