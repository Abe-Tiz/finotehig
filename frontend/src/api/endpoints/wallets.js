import { api } from '../client';

export const getMyWallet         = ()              => api.get('/wallets/me');
export const getMyTransactions   = (params)        => api.get('/wallets/me/transactions', { params });
export const topupWallet         = (body)          => api.post('/wallets/topup', body);
export const transferWallet      = (body)          => api.post('/wallets/transfer', body);

export const listAllWallets      = (params)        => api.get('/wallets/admin/list', { params });
export const getWalletByUser     = (userId)        => api.get(`/wallets/${encodeURIComponent(userId)}`);
export const getUserTransactions = (userId, params)=> api.get(`/wallets/${encodeURIComponent(userId)}/transactions`, { params });
export const adminAdjustWallet   = (body)          => api.post('/wallets/admin/adjust', body);
export const freezeWallet        = (body)          => api.post('/wallets/admin/freeze', body);
export const unfreezeWallet      = (body)          => api.post('/wallets/admin/unfreeze', body);
export const reconcileWallet     = (walletId, body)=> api.post(`/wallets/admin/${encodeURIComponent(walletId)}/reconcile`, body || {});
export const reconcileAllWallets = (body)          => api.post('/wallets/admin/reconcile-all', body || {});
