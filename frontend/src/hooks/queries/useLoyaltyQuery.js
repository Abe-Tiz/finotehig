import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { 
  getLoyaltyDashboard, getLoyaltyHistory, getLoyaltyTiers, redeemPoints 
} from '../../api/endpoints/loyalty';
// ✅ ADD THIS LINE:
import { api } from '../../api/client'; 
import toast from 'react-hot-toast';

export function useLoyaltyDashboard() {
  return useQuery({
    queryKey: ['loyalty', 'dashboard'],
    queryFn: getLoyaltyDashboard,
  });
}

export function useLoyaltyHistory(limit = 100) {
  return useQuery({
    queryKey: ['loyalty', 'history', limit],
    queryFn: () => getLoyaltyHistory(limit),
  });
}

export function useLoyaltyTiers(role) {
  return useQuery({
    queryKey: ['loyalty', 'tiers', role],
    queryFn: () => getLoyaltyTiers(role),
  });
}

export function useRedeemPoints() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: redeemPoints,
    onSuccess: (data) => {
      toast.success(`Successfully redeemed ${data.redeemed_points} points!`);
      queryClient.invalidateQueries({ queryKey: ['loyalty'] });
    },
    onError: (err) => {
      toast.error(err?.response?.data?.error?.message || 'Redemption failed');
    },
  });
}

export function useAdminLoyaltyTiers() {
  return useQuery({
    queryKey: ['loyalty', 'admin-tiers'],
    queryFn: () => getLoyaltyTiers(), // Fetches ALL tiers (no role filter)
  });
}

export function useUpsertTier() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (tierData) => api.post('/loyalty/admin/tiers', tierData).then(r => r.data.data),
    onSuccess: () => {
      toast.success('Tier configuration saved successfully!');
      queryClient.invalidateQueries({ queryKey: ['loyalty'] });
    },
    onError: (err) => {
      // ✅ EXTRACT EXACT BACKEND ERROR
      const resData = err?.response?.data;
      
      // Check if it's a Marshmallow ValidationError (e.g., {"error": {"details": {"search_boost": ["..."]}}})
      if (resData?.error?.details) {
        const firstErrorKey = Object.keys(resData.error.details)[0];
        const errorMsg = resData.error.details[firstErrorKey][0];
        toast.error(`${firstErrorKey}: ${errorMsg}`);
      } 
      // Check if it's a standard ConflictError/ValidationError (e.g., {"error": {"message": "Tier range [10, 1000] overlaps..."}})
      else if (resData?.error?.message) {
        toast.error(resData.error.message, { duration: 5000 });
      } 
      // Fallback
      else {
        toast.error(err?.message || 'Failed to save tier');
      }
    }
  });
}