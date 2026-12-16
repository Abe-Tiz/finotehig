// src/hooks/queries/useConsultationSocket.js
import { useEffect, useRef, useState, useCallback } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { acquireSocket, releaseSocket, getSocket } from '../../lib/socket';
import { consultationKeys } from './useConsultationsQuery';
import { uploadDocument } from '../../api/endpoints/documents';

export function useConsultationSocket(consultationId, { token, enabled = true } = {}) {
  const qc = useQueryClient();
  const [connected, setConnected] = useState(false);
  const [participants, setParticipants] = useState([]);
  const [typingUsers, setTypingUsers] = useState({});
  const typingTimer = useRef(null);
  const socketRef = useRef(null);

  useEffect(() => {
    if (!enabled || !consultationId || !token) return;

    const socket = acquireSocket(token);
    socketRef.current = socket;

    const onConnect = () => {
      setConnected(true);
      socket.emit('consultation:join', { consultation_id: consultationId });
    };

    const onDisconnect = () => setConnected(false);

    const onJoined = (data) => {
      if (data.consultation_id !== consultationId) return;
      setParticipants(data.participants || []);
    };

    const onLeft = (data) => {
      if (data.consultation_id !== consultationId) return;
      setParticipants((prev) => prev.filter((p) => p !== data.user_id));
      setTypingUsers((prev) => {
        const next = { ...prev };
        delete next[data.user_id];
        return next;
      });
    };

    const onMessage = (msg) => {
      if (msg.consultation_id !== consultationId) return;
      qc.setQueryData(consultationKeys.messages(consultationId), (old) => {
        if (!old) return old;
        if (old.pages && Array.isArray(old.pages)) {
          const pages = old.pages.slice();
          const lastIdx = pages.length - 1;
          if (lastIdx < 0) return old;
          const lastPage = pages[lastIdx] || [];
          if (lastPage.some((m) => m.id === msg.id)) return old;
          pages[lastIdx] = [...lastPage, msg];
          return { ...old, pages };
        }
        if (Array.isArray(old)) {
          if (old.some((m) => m.id === msg.id)) return old;
          return [...old, msg];
        }
        return old;
      });
      setTypingUsers((prev) => {
        if (!prev[msg.sender_id]) return prev;
        const next = { ...prev };
        delete next[msg.sender_id];
        return next;
      });
    };

    const onRead = (data) => {
      if (data.consultation_id !== consultationId) return;
      if (!data.reader_id) return;
      if (typeof data.count === 'number' && data.count === 0) return;
      const readerId = String(data.reader_id);

      qc.setQueryData(consultationKeys.messages(consultationId), (old) => {
        if (!old) return old;
        const stamp = (msgs) =>
          msgs.map((m) => {
            if (String(m.sender_id) === readerId) return m;
            const rb = m.read_by || [];
            if (rb.includes(readerId)) return m;
            return { ...m, read_by: [...rb, readerId] };
          });
        if (old.pages && Array.isArray(old.pages)) {
          return { ...old, pages: old.pages.map(stamp) };
        }
        if (Array.isArray(old)) return stamp(old);
        return old;
      });
    };

    const onTyping = (data) => {
      if (data.consultation_id !== consultationId) return;
      setTypingUsers((prev) => ({ ...prev, [data.user_id]: !!data.typing }));
    };

    // ── Status change (accept / decline / join / complete) ──
    const onConsultationUpdated = (data) => {
      if (data.consultation_id !== consultationId) return;

      // Merge the patch immediately so the UI flips without waiting.
      qc.setQueryData(consultationKeys.detail(consultationId), (old) => {
        if (!old) return old;
        return { ...old, ...data };
      });

      // Then refetch the authoritative document.
      qc.invalidateQueries({ queryKey: consultationKeys.detail(consultationId) });
    };

    const onError = (err) => {
      if (err?.message) toast.error(err.message);
    };

    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.on('consultation:joined', onJoined);
    socket.on('consultation:left', onLeft);
    socket.on('consultation:updated', onConsultationUpdated);
    socket.on('chat:new', onMessage);
    socket.on('chat:read', onRead);
    socket.on('chat:typing', onTyping);
    socket.on('error', onError);

    if (socket.connected) onConnect();
    else socket.connect();

    return () => {
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.off('consultation:joined', onJoined);
      socket.off('consultation:left', onLeft);
      socket.off('consultation:updated', onConsultationUpdated);
      socket.off('chat:new', onMessage);
      socket.off('chat:read', onRead);
      socket.off('chat:typing', onTyping);
      socket.off('error', onError);

      if (socket.connected) {
        socket.emit('consultation:leave', { consultation_id: consultationId });
      }
      clearTimeout(typingTimer.current);
      releaseSocket();
    };
  }, [consultationId, enabled, token, qc]);

  const sendMessage = useCallback(
    (content, messageType = 'text') => {
      const text = (content || '').trim();
      if (!text) return false;
      const socket = socketRef.current;
      if (!socket?.connected) {
        toast.error('Not connected. Retrying…');
        socket?.connect();
        return false;
      }
      socket.emit('chat:send', {
        consultation_id: consultationId,
        content: text,
        message_type: messageType,
      });
      return true;
    },
    [consultationId]
  );

  const sendAttachment = useCallback(
    async (file) => {
      if (!file) return false;
      const socket = socketRef.current;
      if (!socket?.connected) {
        toast.error('Not connected. Retrying…');
        socket?.connect();
        return false;
      }
      const formData = new FormData();
      formData.append('file', file);
      const res = await uploadDocument(formData);
      const doc = res?.data?.data ?? res?.data ?? res;
      const docId = doc?._id || doc?.id;
      if (!docId) {
        toast.error('Upload succeeded but document ID was missing');
        return false;
      }
      const messageType = file.type?.startsWith('image/') ? 'image' : 'file';
      socket.emit('chat:send', {
        consultation_id: consultationId,
        content: file.name,
        message_type: messageType,
        attachment_id: docId,
      });
      return true;
    },
    [consultationId]
  );

  const sendTyping = useCallback(
    (isTyping) => {
      const socket = socketRef.current;
      if (!socket?.connected) return;
      socket.emit('chat:typing', {
        consultation_id: consultationId,
        typing: !!isTyping,
      });
      clearTimeout(typingTimer.current);
      if (isTyping) {
        typingTimer.current = setTimeout(() => {
          socket.emit('chat:typing', {
            consultation_id: consultationId,
            typing: false,
          });
        }, 2000);
      }
    },
    [consultationId]
  );

  const markRead = useCallback(() => {
    const socket = socketRef.current;
    if (!socket?.connected) return;
    socket.emit('chat:read', { consultation_id: consultationId });
  }, [consultationId]);

  return {
    socket: getSocket(token),
    connected,
    participants,
    typingUsers,
    sendMessage,
    sendAttachment,
    sendTyping,
    markRead,
  };
}