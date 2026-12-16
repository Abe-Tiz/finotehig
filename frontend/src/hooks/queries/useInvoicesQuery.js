import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import * as iApi from '../../api/endpoints/invoices';
import { unwrap } from '../../api/types';
import { qk } from '../../api/queryKeys';

export const useInvoices = (params) =>
  useQuery({
    queryKey: qk.invoices(params || {}),
    queryFn: async () => {
      const res = await iApi.listInvoices(params);
      return { items: res.data.data, meta: res.data.meta };
    },
  });

export const useInvoice = (id) =>
  useQuery({
    queryKey: qk.invoice(id),
    queryFn: async () => unwrap(await iApi.getInvoice(id)),
    enabled: Boolean(id),
  });

export function useCreateInvoice() {
  const qc = useQueryClient();
  return useMutation({ mutationFn: iApi.createInvoice, onSuccess: () => qc.invalidateQueries({ queryKey: ['invoices'] }) });
}

export function useVoidInvoice() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }) => iApi.voidInvoice(id, body),
    onSuccess: (_d, v) => {
      qc.invalidateQueries({ queryKey: ['invoices'] });
      qc.invalidateQueries({ queryKey: qk.invoice(v.id) });
    },
  });
}

export function usePayInvoiceWithWallet() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (arg) => {
      if (arg && typeof arg === 'object') {
        return iApi.payInvoiceWithWallet(arg.id, { amount_minor: arg.amount_minor });
      }
      return iApi.payInvoiceWithWallet(arg);
    },
    onSuccess: (_d, arg) => {
      const id = arg && typeof arg === 'object' ? arg.id : arg;
      qc.invalidateQueries({ queryKey: ['invoices'] });
      qc.invalidateQueries({ queryKey: qk.invoice(id) });
      qc.invalidateQueries({ queryKey: ['wallet'] });
      qc.invalidateQueries({ queryKey: ['payments'] });
    },
  });
}