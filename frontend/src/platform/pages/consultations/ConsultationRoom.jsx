// src/pages/app/consultations/ConsultationRoom.jsx
import { useEffect, useMemo, useRef, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  Video, Phone, MessageCircle, Send, FileText, CheckCircle, XCircle,
  Mic, MicOff, VideoOff, PhoneOff, History, Check, CheckCheck,
  MonitorUp, MonitorX, MessageSquare, Paperclip, Download, Loader2,
} from 'lucide-react';
import { downloadDocument } from '../../../api/endpoints/documents';
import {
  useConsultation, useAcceptConsultation, useDeclineConsultation,
  useCancelConsultation, useJoinConsultation, useCompleteConsultation,
  useConsultationMessages, useConsultationAudit,
} from '../../../hooks/queries/useConsultationsQuery';
import { useConsultationSocket } from '../../../hooks/queries/useConsultationSocket';
import { useWebRTC } from '../../../hooks/useWebRTC';
import { useAuthStore } from '../../../store/authStore';
import { Button } from '../../../shared/components/ui/Button';
import { Card } from '../../../shared/components/ui/Card';
import { Badge } from '../../../shared/components/ui/Badge';
import { Input } from '../../../shared/components/ui/Input';
import { Skeleton } from '../../../shared/components/ui/Skeleton';
import { STATUS_TONE, formatDateTime } from '../../../lib/appointments';
import { RateActionButton } from '../../../shared/components/ui';

function formatTime(iso) {
  if (!iso) return '';
  const d = typeof iso === 'string' ? new Date(iso) : iso;
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function initials(name = '') {
  return (
    name.split(' ').filter(Boolean).slice(0, 2)
      .map((s) => s[0]?.toUpperCase()).join('') || '?'
  );
}

export default function ConsultationRoom() {
  const { id } = useParams();
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  const storeToken = useAuthStore((s) => s.token);
  const storeAccessToken = useAuthStore((s) => s.accessToken);
  const token =
    storeToken ||
    storeAccessToken ||
    (typeof window !== 'undefined' ? localStorage.getItem('access_token') : null);

  const myId = String(user?.id ?? user?._id ?? user?.user_id ?? '');
  const role = user?.user_type || 'customer';

  const { data: c, isLoading } = useConsultation(id);
  const accept = useAcceptConsultation();
  const decline = useDeclineConsultation();
  const cancel = useCancelConsultation();
  const join = useJoinConsultation();
  const complete = useCompleteConsultation();

  const inProgress = c?.status === 'in_progress';
  const isChat = c?.mode === 'chat';
  const isCall = c?.mode === 'video' || c?.mode === 'voice';

  const {
    data: messagesData,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
  } = useConsultationMessages(id, { enabled: !!c && inProgress });

  const allMessages = useMemo(() => {
    if (!messagesData?.pages) return [];
    const flat = [];
    for (let i = messagesData.pages.length - 1; i >= 0; i--) {
      flat.push(...messagesData.pages[i]);
    }
    return flat;
  }, [messagesData]);

  const { data: auditRows = [] } = useConsultationAudit(id, { enabled: !!c });
  const [showAudit, setShowAudit] = useState(false);

  const {
    connected: wsConnected,
    participants,
    typingUsers,
    sendMessage,
    sendAttachment,
    sendTyping,
    markRead,
  } = useConsultationSocket(id, { token, enabled: !!c });

  const lawyerId = String(c?.lawyer_id || '');
  const customerId = String(c?.customer_id || '');
  const isLawyer = myId === lawyerId;
  const peerId = isLawyer ? customerId : lawyerId;
  const peerPresent = participants.includes(peerId);
  const otherPartyName = isLawyer ? c?.customer_name || 'Client' : c?.lawyer_name || 'Lawyer';

  const rtc = useWebRTC({
    consultationId: id,
    myId,
    peerId,
    isInitiator: isLawyer,
    token,
    enabled: inProgress && isCall && peerPresent,
    mode: c?.mode || 'video',
  });

  const [draft, setDraft] = useState('');

  // Mark messages read whenever the chat sidebar / panel is visible
  const [chatVisible, setChatVisible] = useState(true);
  useEffect(() => {
    if (inProgress && wsConnected && chatVisible) markRead();
  }, [inProgress, wsConnected, chatVisible, markRead, allMessages.length]);

  const onAction = async (action) => {
    try {
      if (action === 'accept') await accept.mutateAsync(id);
      if (action === 'decline') await decline.mutateAsync(id);
      if (action === 'cancel') await cancel.mutateAsync({ id });
      if (action === 'join') await join.mutateAsync(id);
      if (action === 'complete') await complete.mutateAsync(id);
      toast.success(action === 'join' ? 'Joined room' : action === 'cancel' ? 'Consultation cancelled' : `Consultation ${action}ed`);
    } catch (e) {
      toast.error(e?.response?.data?.error?.message || 'Action failed');
    }
  };

  if (isLoading) return <Skeleton className="h-64" />;
  if (!c) return <div className="p-6 text-center text-ink-500">Consultation not found.</div>;

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      <header className="flex items-center justify-between flex-wrap gap-3">
        <div className="flex items-center gap-3">
          <h1 className="text-2xl font-bold text-navy-900">Consultation Room</h1>
          <Badge tone={STATUS_TONE[c.status] || 'default'}>
            {c.status?.replace('_', ' ')}
          </Badge>
          <span
            className={`inline-block w-2 h-2 rounded-full ${
              wsConnected ? 'bg-emerald-500' : 'bg-gray-400'
            }`}
            title={wsConnected ? 'Connected' : 'Disconnected'}
          />
        </div>
        <div className="flex gap-2">
          <Button variant="ghost" onClick={() => setShowAudit((v) => !v)}>
            <History size={16} className="mr-1" />
            {showAudit ? 'Hide activity' : 'Activity log'}
          </Button>
          <Button variant="ghost" onClick={() => navigate(-1)}>Back</Button>
        </div>
      </header>

      {showAudit && <AuditPanel rows={auditRows} />}

      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <div className="md:col-span-1 space-y-4">
          <Card>
            <div className="p-4 space-y-3 text-sm">
              <div>
                <div className="text-ink-500 mb-1">With</div>
                <div className="font-medium text-navy-900">{otherPartyName}</div>
                <div className="text-xs text-ink-500">
                  {peerPresent ? 'In room' : 'Not in room'}
                </div>
              </div>
              <div>
                <div className="text-ink-500 mb-1">Requested At</div>
                <div className="font-medium">{formatDateTime(c.created_at)}</div>
              </div>
              <div>
                <div className="text-ink-500 mb-1">Mode</div>
                <div className="font-medium capitalize flex items-center gap-1">
                  {c.mode === 'video' ? <Video size={14} /> : c.mode === 'voice' ? <Phone size={14} /> : <MessageCircle size={14} />}
                  {c.mode}
                </div>
              </div>
              <div>
                <div className="text-ink-500 mb-1">Fee</div>
                <div className="font-medium">
                  {c.pilot_mode ? 'Free (Pilot)' : `ETB ${((c.fee_minor || 0) / 100).toFixed(2)}`}
                </div>
              </div>
              {c.case_id && (
                <div>
                  <div className="text-ink-500 mb-1">Linked Case</div>
                  <a href={`/app/cases/${c.case_id}`} className="text-brand-700 hover:underline flex items-center gap-1">
                    <FileText size={12} /> View Case
                  </a>
                </div>
              )}

              {/* ★ NEW: Rate Lawyer Action */}
              {c.status === 'completed' && role === 'customer' && (
                <div className="pt-4 mt-4 border-t border-ink-100">
                  <RateActionButton 
                    interactionType="consultation" 
                    interactionId={c.id || c._id} 
                  />
                </div>
              )}
            </div>
          </Card>

          <Card>
            <div className="p-4 flex flex-col gap-2">
              {isLawyer && c.status === 'requested' && (
                <>
                  <Button onClick={() => onAction('accept')} disabled={accept.isPending} className="w-full">
                    <CheckCircle size={16} className="mr-2" /> Accept Request
                  </Button>
                  <Button
                    variant="ghost"
                    className="w-full text-danger-600 hover:bg-danger-50"
                    onClick={() => onAction('decline')}
                    disabled={decline.isPending}
                  >
                    <XCircle size={16} className="mr-2" /> Decline
                  </Button>
                </>
              )}

              {c.status === 'accepted' && (
                <Button onClick={() => onAction('join')} disabled={join.isPending} className="w-full">
                  Join {isChat ? 'Chat' : 'Call'}
                </Button>
              )}

              {['requested', 'accepted'].includes(c.status) && (
                <Button
                  variant="ghost"
                  className="w-full text-danger-600 hover:bg-danger-50"
                  onClick={() => onAction('cancel')}
                  disabled={cancel.isPending}
                >
                  <XCircle size={16} className="mr-2" /> Cancel Request
                </Button>
              )}

              {inProgress && (
                <Button
                  variant="ghost"
                  className="w-full text-danger-600"
                  onClick={() => onAction('complete')}
                  disabled={complete.isPending}
                >
                  <PhoneOff size={16} className="mr-2" /> End Consultation
                </Button>
              )}
            </div>
          </Card>
        </div>

        <div className="md:col-span-3 space-y-4">
          {inProgress && isChat && (
            <ChatPanel
              messages={allMessages}
              myId={myId}
              peerId={peerId}
              otherPartyName={otherPartyName}
              typingUsers={typingUsers}
              peerPresent={peerPresent}
              draft={draft}
              setDraft={setDraft}
              onSend={() => {
                const text = draft.trim();
                if (!text) return;
                if (sendMessage(text)) setDraft('');
              }}
              onSendAttachment={sendAttachment}
              onTyping={() => sendTyping(true)}
              connected={wsConnected}
              hasMore={!!hasNextPage}
              loadingMore={isFetchingNextPage}
              onLoadMore={() => fetchNextPage()}
            />
          )}

          {inProgress && isCall && (
            <CallPanel
              mode={c.mode}
              otherPartyName={otherPartyName}
              peerPresent={peerPresent}
              rtc={rtc}
              // Chat passed through so it can render as a Zoom-style sidebar
              chatProps={{
                messages: allMessages,
                myId,
                peerId,
                otherPartyName,
                typingUsers,
                peerPresent,
                draft,
                setDraft,
                onSend: () => {
                  const text = draft.trim();
                  if (!text) return;
                  if (sendMessage(text)) setDraft('');
                },
                onSendAttachment: sendAttachment,
                onTyping: () => sendTyping(true),
                connected: wsConnected,
                hasMore: !!hasNextPage,
                loadingMore: isFetchingNextPage,
                onLoadMore: () => fetchNextPage(),
              }}
              onChatVisibleChange={setChatVisible}
            />
          )}

          {!inProgress && (
            <Card className="h-[500px] flex items-center justify-center bg-ink-50 text-ink-500 flex-col">
              <MessageCircle size={48} className="mb-4 opacity-50" />
              <p>Session will appear here once joined.</p>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}

/* ───────────────────────── Chat panel (shared by chat + call modes) ───────────────────────── */

function ChatPanel({
  messages, myId, peerId, otherPartyName, typingUsers, peerPresent,
  draft, setDraft, onSend, onSendAttachment, onTyping, connected,
  hasMore, loadingMore, onLoadMore,
  variant = 'card',   // 'card' (standalone) | 'sidebar' (inside CallPanel)
}) {
  const scrollRef = useRef(null);
  const prevHeightRef = useRef(0);
  const fileInputRef = useRef(null);
  const [uploading, setUploading] = useState(false);

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !onSendAttachment) return;
    setUploading(true);
    try {
      await onSendAttachment(file);
    } catch (err) {
      toast.error(err?.response?.data?.error?.message || 'Failed to upload attachment');
    } finally {
      setUploading(false);
    }
  };

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const delta = el.scrollHeight - prevHeightRef.current;
    if (delta > 0 && prevHeightRef.current > 0) {
      el.scrollTop += delta;
    } else {
      el.scrollTop = el.scrollHeight;
    }
    prevHeightRef.current = el.scrollHeight;
  }, [messages.length]);

  const onScroll = () => {
    const el = scrollRef.current;
    if (!el) return;
    if (el.scrollTop < 40 && hasMore && !loadingMore) onLoadMore();
  };

  const peerTyping = Object.entries(typingUsers).some(([uid, t]) => uid !== myId && t);

  const wrapClass =
    variant === 'sidebar'
      ? 'flex-1 flex flex-col overflow-hidden bg-white'
      : 'h-[600px] flex flex-col overflow-hidden';
  const Wrap = variant === 'sidebar' ? 'div' : Card;

  return (
    <Wrap className={wrapClass}>
      <div className="p-3 border-b border-ink-200 bg-ink-50 flex items-center gap-3">
        <div className="w-8 h-8 rounded-full bg-brand-500 text-white flex items-center justify-center text-xs font-semibold">
          {initials(otherPartyName)}
        </div>
        <div>
          <div className="font-medium text-navy-900 text-sm">{otherPartyName}</div>
          <div className="text-[11px] text-ink-500">
            {peerTyping ? (
              <span className="text-emerald-600 font-medium">typing…</span>
            ) : peerPresent ? 'online' : 'offline'}
          </div>
        </div>
        <div className="ml-auto text-[10px] text-ink-500">
          {connected ? 'Secure' : 'Reconnecting…'}
        </div>
      </div>

      <div
        ref={scrollRef}
        onScroll={onScroll}
        className="flex-1 p-3 overflow-y-auto"
        style={{
          background: '#F1F5F9',
          backgroundImage: 'radial-gradient(circle at 20% 20%, #F8FAFC 0%, #F1F5F9 60%)',
        }}
      >
        {loadingMore && (
          <div className="text-center text-xs text-ink-500 mb-2">Loading older…</div>
        )}
        {!hasMore && messages.length > 0 && (
          <div className="text-center text-xs text-ink-500 mb-4">— Start of conversation —</div>
        )}
        {messages.length === 0 && (
          <p className="text-center text-xs text-ink-500 mt-6">No messages yet. Say hello 👋</p>
        )}

        <div className="space-y-2">
          {messages.map((m) => {
            const mine = String(m.sender_id) === myId;
            const readByPeer = (m.read_by || []).includes(String(peerId));
            return (
              <div key={m.id} className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
                <div
                  className={`relative max-w-[80%] px-3 py-2 rounded-lg text-sm shadow-sm ${
                    mine ? 'bg-[#E6FAFD] text-navy-900' : 'bg-white text-navy-900'
                  }`}
                >
                  {m.attachment_id ? (
                    <button
                      type="button"
                      onClick={() => downloadDocument(m.attachment_id, m.content || 'attachment')}
                      className="flex items-center gap-2 pr-14 text-left hover:underline font-medium text-brand-700"
                    >
                      <FileText size={16} className="shrink-0" />
                      <span className="truncate max-w-[180px]">{m.content || 'Attachment'}</span>
                      <Download size={14} className="shrink-0 opacity-70" />
                    </button>
                  ) : (
                    <div className="whitespace-pre-wrap break-words pr-14">{m.content}</div>
                  )}
                  <div className="absolute bottom-1 right-2 flex items-center gap-1 text-[10px] text-ink-500">
                    <span>{formatTime(m.created_at)}</span>
                    {mine && (
                      readByPeer ? (
                        <CheckCheck size={13} className="text-sky-500" aria-label="Read" />
                      ) : (
                        <Check size={13} className="text-ink-500" aria-label="Sent" />
                      )
                    )}
                  </div>
                </div>
              </div>
            );
          })}

          {peerTyping && (
            <div className="flex justify-start pt-1">
              <div className="bg-white rounded-lg px-3 py-2 shadow-sm">
                <div className="flex items-center gap-1">
                  <span className="w-2 h-2 bg-ink-400 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
                  <span className="w-2 h-2 bg-ink-400 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                  <span className="w-2 h-2 bg-ink-400 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="p-2 border-t border-ink-200 bg-white flex gap-2 items-end">
        <input
          type="file"
          ref={fileInputRef}
          accept="image/*,.pdf,.doc,.docx,.txt"
          onChange={handleFileChange}
          className="hidden"
        />
        <Button
          type="button"
          variant="ghost"
          onClick={() => fileInputRef.current?.click()}
          disabled={!connected || uploading || !onSendAttachment}
          title="Attach file"
          className="!px-2.5 text-ink-500 hover:text-brand-700"
        >
          {uploading ? <Loader2 size={16} className="animate-spin" /> : <Paperclip size={16} />}
        </Button>
        <Input
          value={draft}
          onChange={(e) => { setDraft(e.target.value); onTyping(); }}
          placeholder={connected ? 'Type a message…' : 'Reconnecting…'}
          className="flex-1"
          disabled={!connected}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              onSend();
            }
          }}
        />
        <Button onClick={onSend} disabled={!connected || !draft.trim()}>
          <Send size={16} />
        </Button>
      </div>
    </Wrap>
  );
}

/* ───────────────────────── Zoom-style call panel ───────────────────────── */

function CallPanel({ mode, otherPartyName, peerPresent, rtc, chatProps, onChatVisibleChange }) {
  const {
    remoteStream, connected, error, micOn, camOn,
    localVideoRef, remoteVideoRef, toggleMic, toggleCamera, hangUp,
    screenSharing, peerScreenSharing, startScreenShare, stopScreenShare,
  } = rtc;

  const [showChat, setShowChat] = useState(true);

  useEffect(() => {
    onChatVisibleChange?.(showChat);
  }, [showChat, onChatVisibleChange]);

  const toggleChat = () => setShowChat((v) => !v);

  const sharing = peerScreenSharing || screenSharing;

  return (
    <Card className="h-[640px] flex flex-col overflow-hidden bg-navy-900 text-white">
      <div className="flex-1 flex overflow-hidden">
        {/* ── Main video area ── */}
        <div className="relative flex-1 bg-black">
          {/* Remote stream (camera or peer screen) */}
          {remoteStream && (
            <video
              ref={remoteVideoRef}
              autoPlay
              playsInline
              className={`absolute inset-0 w-full h-full ${
                sharing ? 'object-contain' : 'object-cover'
              }`}
            />
          )}

          {/* Placeholder when peer hasn't connected */}
          {!remoteStream && (
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <div className="w-24 h-24 rounded-full bg-navy-800 flex items-center justify-center text-2xl font-semibold">
                {initials(otherPartyName)}
              </div>
              <p className="mt-4 text-sm text-ink-300">
                {peerPresent
                  ? connected
                    ? 'Connecting streams…'
                    : 'Negotiating…'
                  : `${otherPartyName} hasn’t joined yet`}
              </p>
            </div>
          )}

          {/* Self PiP (camera or my screen preview) */}
          <div className="absolute bottom-4 right-4 w-44 h-32 rounded-lg overflow-hidden border-2 border-white/20 bg-black shadow-lg">
            <video
              ref={localVideoRef}
              autoPlay
              playsInline
              muted
              className={`w-full h-full ${screenSharing ? 'object-contain' : 'object-cover'}`}
            />
            {!camOn && mode === 'video' && !screenSharing && (
              <div className="absolute inset-0 flex items-center justify-center bg-black/70 text-xs">
                Camera off
              </div>
            )}
            {mode === 'voice' && !screenSharing && (
              <div className="absolute inset-0 flex items-center justify-center bg-navy-800">
                <Phone size={28} className="opacity-60" />
              </div>
            )}
            <div className="absolute bottom-1 left-2 text-[10px] text-white/80 bg-black/40 px-1 rounded">
              You
            </div>
          </div>

          {/* Badges */}
          <div className="absolute top-3 left-3 flex flex-col gap-2">
            {screenSharing && (
              <div className="bg-emerald-600/90 px-3 py-1 rounded text-xs font-medium">
                You are sharing your screen
              </div>
            )}
            {peerScreenSharing && (
              <div className="bg-sky-600/90 px-3 py-1 rounded text-xs font-medium">
                {otherPartyName} is presenting
              </div>
            )}
            {error && (
              <div className="bg-red-600/90 px-3 py-1 rounded text-xs">{error}</div>
            )}
          </div>

          <div className="absolute top-3 right-3 text-[11px] text-white/70">
            {connected ? 'Connected' : 'Connecting…'}
          </div>
        </div>

        {/* ── Chat sidebar ── */}
        <div
          className={`border-l border-white/10 bg-white transition-all overflow-hidden flex flex-col ${
            showChat ? 'w-80' : 'w-0'
          }`}
        >
          {showChat && chatProps && (
            <ChatPanel {...chatProps} variant="sidebar" />
          )}
        </div>
      </div>

      {/* ── Control bar ── */}
      <div className="p-3 flex items-center justify-center gap-3 border-t border-white/10 bg-navy-900">
        <button
          onClick={toggleMic}
          className={`w-11 h-11 rounded-full flex items-center justify-center ${
            micOn ? 'bg-white/10 hover:bg-white/20' : 'bg-red-600 hover:bg-red-700'
          }`}
          title={micOn ? 'Mute' : 'Unmute'}
        >
          {micOn ? <Mic size={18} /> : <MicOff size={18} />}
        </button>

        {mode === 'video' && (
          <button
            onClick={toggleCamera}
            disabled={screenSharing}
            className={`w-11 h-11 rounded-full flex items-center justify-center ${
              screenSharing
                ? 'bg-white/5 opacity-40 cursor-not-allowed'
                : camOn
                ? 'bg-white/10 hover:bg-white/20'
                : 'bg-red-600 hover:bg-red-700'
            }`}
            title={screenSharing ? 'Camera disabled while sharing screen' : camOn ? 'Camera off' : 'Camera on'}
          >
            {camOn ? <Video size={18} /> : <VideoOff size={18} />}
          </button>
        )}

        <button
          onClick={screenSharing ? stopScreenShare : startScreenShare}
          className={`w-11 h-11 rounded-full flex items-center justify-center ${
            screenSharing ? 'bg-emerald-600 hover:bg-emerald-700' : 'bg-white/10 hover:bg-white/20'
          }`}
          title={screenSharing ? 'Stop sharing' : 'Share screen'}
        >
          {screenSharing ? <MonitorX size={18} /> : <MonitorUp size={18} />}
        </button>

        <button
          onClick={toggleChat}
          className={`w-11 h-11 rounded-full flex items-center justify-center relative ${
            showChat ? 'bg-brand-500 hover:bg-brand-600' : 'bg-white/10 hover:bg-white/20'
          }`}
          title={showChat ? 'Hide chat' : 'Show chat'}
        >
          <MessageSquare size={18} />
          {!showChat && chatProps?.messages?.length > 0 && (
            <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-red-500" />
          )}
        </button>

        <button
          onClick={() => { hangUp(); window.history.back(); }}
          className="w-11 h-11 rounded-full bg-red-600 hover:bg-red-700 flex items-center justify-center"
          title="Leave"
        >
          <PhoneOff size={18} />
        </button>
      </div>
    </Card>
  );
}

/* ───────────────────────── Audit panel ───────────────────────── */

function AuditPanel({ rows }) {
  if (!rows || rows.length === 0) {
    return (
      <Card>
        <div className="p-4 text-sm text-ink-500">No activity recorded yet.</div>
      </Card>
    );
  }

  return (
    <Card>
      <div className="p-4 max-h-64 overflow-y-auto">
        <div className="space-y-2 text-sm">
          {rows.map((r) => (
            <div key={r.id} className="flex items-start gap-3">
              <div className="w-32 shrink-0 text-xs text-ink-500">
                {formatDateTime(r.created_at)}
              </div>
              <div className="flex-1">
                <span className="font-medium text-navy-900">{r.action}</span>
                {r.actor_id && (
                  <span className="ml-2 text-xs text-ink-500">by {r.actor_id.slice(-6)}</span>
                )}
                {r.after_state && Object.keys(r.after_state).length > 0 && (
                  <div className="text-xs text-ink-500 mt-0.5">
                    {Object.entries(r.after_state)
                      .filter(([, v]) => v !== null && v !== undefined && v !== '')
                      .map(([k, v]) => `${k}=${typeof v === 'object' ? JSON.stringify(v) : v}`)
                      .join(' · ')}
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </Card>
  );
}