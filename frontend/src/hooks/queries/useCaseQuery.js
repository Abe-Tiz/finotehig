import { useQuery } from '@tanstack/react-query';
import * as cApi from '../../api/endpoints/cases';
import { unwrap } from '../../api/types';
import { qk } from '../../api/queryKeys';

export const useCase = (id) =>
  useQuery({
    queryKey: qk.case(id),
    queryFn: async () => unwrap(await cApi.getCase(id)),
    enabled: Boolean(id),
  });