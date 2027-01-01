import { useQuery } from '@tanstack/react-query'
import { apiGet } from '@/lib/apiClient'

/**
 * Whether Ask AI (`chat`) may be shown. The server switches it off when no approved AI company is set up. Until it
 * answers, or if it cannot, it counts as off, so no button leads to something that does not work.
 */
export function useAiStatus() {
  const { data, isPending } = useQuery({
    queryKey: ['aiStatus'],
    queryFn: () => apiGet('/ai/status', { skipAuth: true }),
    staleTime: 60_000,
    retry: 1,
  })
  return { chat: data?.data?.chat === true, loading: isPending }
}
