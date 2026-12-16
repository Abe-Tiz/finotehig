import { useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useAuthStore } from '../store/authStore';
import { unwrap } from '../api/types';
import { getMyPermissions } from '../api/endpoints/users';
import { getSocket } from '../socket/socket';
import { debug } from '../lib/debug';

const log = debug('fresh-permissions');

export function useFreshPermissions() {
  const token = useAuthStore((s) => s.accessToken);
  const userId = useAuthStore((s) => s.user?.id);
  const setPermissions = useAuthStore((s) => s.setPermissions);

  const { data, refetch } = useQuery({
    // No userId in the key — the endpoint is always "me"
    queryKey: ['me-permissions'],
    queryFn: async () => unwrap(await getMyPermissions()),
    enabled: Boolean(token && userId),
    staleTime: 30_000,
    refetchOnWindowFocus: true,
  });

  useEffect(() => {
    const list = data?.permissions ?? data;
    if (Array.isArray(list)) {
      log.info('applying fresh permissions', list.length);
      setPermissions(list);
    }
  }, [data, setPermissions]);

  useEffect(() => {
    const socket = getSocket();
    if (!socket) return;
    const onChange = () => {
      log.info('permissions:changed received');
      refetch();
    };
    socket.on('permissions:changed', onChange);
    return () => socket.off('permissions:changed', onChange);
  }, [refetch]);
}





// // hooks/useFreshPermissions.js
// import { useEffect } from 'react';
// import { useQuery } from '@tanstack/react-query';
// import { useAuthStore } from '../store/authStore';
// import { unwrap } from '../api/types';
// import { getUserPermissions } from '../api/endpoints/users';
// import { getSocket } from '../socket/socket';
// import { debug } from '../lib/debug';

// const log = debug('fresh-permissions');

// export function useFreshPermissions() {
//   const token = useAuthStore((s) => s.accessToken);
//   const userId = useAuthStore((s) => s.user?.id);
//   const setPermissions = useAuthStore((s) => s.setPermissions);

//   const { data, refetch } = useQuery({
//     queryKey: ['me-permissions', userId],
//     queryFn: async () => unwrap(await getUserPermissions(userId)),
//     enabled: Boolean(token && userId),
//     staleTime: 30_000,
//     refetchOnWindowFocus: true,
//   });

//   useEffect(() => {
//     const list = data?.permissions ?? data;
//     if (Array.isArray(list)) {
//       log.info('applying fresh permissions', list.length);
//       setPermissions(list);
//     }
//   }, [data, setPermissions]);

//   useEffect(() => {
//     const socket = getSocket();
//     if (!socket) return;
//     const onChange = () => { log.info('permissions:changed received'); refetch(); };
//     socket.on('permissions:changed', onChange);
//     return () => socket.off('permissions:changed', onChange);
//   }, [refetch]);
// }