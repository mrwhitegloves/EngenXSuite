import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from '../../lib/apiClient.js';

// The investor data room screen (decision 0018). Every query key starts with "data-room", so the
// live event "data-room.changed" (config/realtimeEvents.js) refreshes all of them.
export const DATA_ROOM_KEY = ['data-room'];
const key = (...parts) => [...DATA_ROOM_KEY, ...parts];
const data = (payload) => payload.data;

export function useOverview() {
  return useQuery({
    queryKey: key('overview'),
    queryFn: ({ signal }) => apiRequest('/data-room/overview', { signal }),
    select: data,
    // "Viewing now" goes stale by itself when nobody sends a heartbeat any more.
    refetchInterval: 30_000,
  });
}

export function useRoomSettings() {
  return useQuery({
    queryKey: key('settings'),
    queryFn: ({ signal }) => apiRequest('/data-room/settings', { signal }),
    select: data,
  });
}

export function useSections() {
  return useQuery({
    queryKey: key('sections'),
    queryFn: ({ signal }) => apiRequest('/data-room/sections', { signal }),
    select: data,
  });
}

export function useCustomers() {
  return useQuery({
    queryKey: key('customers'),
    queryFn: ({ signal }) => apiRequest('/data-room/customers', { signal }),
    select: data,
  });
}

/** @param {Record<string, string | number>} params  filters, sort and page */
export function useInvestors(params) {
  const query = new URLSearchParams({ pageSize: '25' });
  for (const [name, value] of Object.entries(params)) if (value) query.set(name, String(value));
  return useQuery({
    queryKey: key('investors', query.toString()),
    queryFn: ({ signal }) => apiRequest(`/data-room/investors?${query}`, { signal }),
    placeholderData: keepPreviousData,
  });
}

export function useInvestor(id) {
  return useQuery({
    queryKey: key('investor', id),
    queryFn: ({ signal }) => apiRequest(`/data-room/investors/${id}`, { signal }),
    select: data,
    refetchInterval: (query) => (query.state.data?.data?.isViewingNow ? 15_000 : 60_000),
  });
}

/** Active people of the team (names only), to choose who looks after an investor. */
export function useTeamPeople() {
  return useQuery({
    queryKey: key('people'),
    queryFn: ({ signal }) => apiRequest('/data-room/people', { signal }),
    select: data,
    staleTime: 5 * 60 * 1000,
  });
}

export function useInvestorStatuses() {
  return useQuery({
    queryKey: ['status-lists', 'investor-statuses'],
    queryFn: ({ signal }) => apiRequest('/status-lists/investor-statuses', { signal }),
    select: (payload) => payload.data.filter((status) => status.isActive),
  });
}

/** Every change on the screen; each one refreshes the data-room answers afterwards. */
export function useDataRoomActions() {
  const queryClient = useQueryClient();
  const action = (mutationFn) => ({
    mutationFn,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: DATA_ROOM_KEY }),
  });
  const send = (method) => (path, body) => apiRequest(`/data-room${path}`, { method, body });
  const post = send('POST');
  const patch = send('PATCH');
  const put = send('PUT');
  const del = send('DELETE');

  return {
    updateSettings: useMutation(action((body) => patch('/settings', body))),
    setCustomerNames: useMutation(action((show) => put('/settings/customer-names', { show }))),

    createSection: useMutation(action((body) => post('/sections', body))),
    updateSection: useMutation(action(({ id, ...body }) => patch(`/sections/${id}`, body))),
    deleteSection: useMutation(action((id) => del(`/sections/${id}`))),
    reorderSections: useMutation(action((ids) => put('/sections/order', { ids }))),
    reorderFiles: useMutation(
      action(({ sectionId, ids }) => put(`/sections/${sectionId}/file-order`, { ids })),
    ),

    // { file, sectionId, title?, customerNames }
    uploadFile: useMutation(
      action(({ file, ...fields }) => {
        const body = new FormData();
        for (const [name, value] of Object.entries(fields)) if (value) body.append(name, value);
        body.append('file', file);
        return post('/files', body);
      }),
    ),
    updateFile: useMutation(action(({ id, ...body }) => patch(`/files/${id}`, body))),
    deleteFile: useMutation(action((id) => del(`/files/${id}`))),

    createCustomer: useMutation(action((body) => post('/customers', body))),
    updateCustomer: useMutation(action(({ id, ...body }) => patch(`/customers/${id}`, body))),
    deleteCustomer: useMutation(action((id) => del(`/customers/${id}`))),
    reorderCustomers: useMutation(action((ids) => put('/customers/order', { ids }))),

    createInvestor: useMutation(action((body) => post('/investors', body))),
    updateInvestor: useMutation(action(({ id, ...body }) => patch(`/investors/${id}`, body))),
    deleteInvestor: useMutation(action((id) => del(`/investors/${id}`))),
    renewLink: useMutation(action((id) => post(`/investors/${id}/renew-link`))),
    setLinkOff: useMutation(action(({ id, off }) => put(`/investors/${id}/link-off`, { off }))),
  };
}

/** The investor's link, asked for only when someone wants to copy it. */
export async function fetchInvestorLink(id) {
  return (await apiRequest(`/data-room/investors/${id}/link`)).data.link;
}

/** The watermarked preview of a file, as bytes for the viewer. */
export async function fetchPreview(fileId) {
  const response = await fetch(`/api/data-room/files/${fileId}/preview`, {
    credentials: 'same-origin',
  });
  if (!response.ok) throw new Error('The file could not be opened.');
  return response.arrayBuffer();
}
