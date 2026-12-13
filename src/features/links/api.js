import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from '../../lib/apiClient.js';

// The Links screen: web addresses with a description, credentials and a thumbnail.
const KEY = ['links'];

/** @param {{ search?: string, page?: number }} params */
export function useLinks({ search, page = 1 } = {}) {
  const query = new URLSearchParams({ page: String(page), pageSize: '24' });
  if (search) query.set('search', search);
  return useQuery({
    queryKey: [...KEY, search ?? '', page],
    queryFn: ({ signal }) => apiRequest(`/links?${query}`, { signal }),
    placeholderData: keepPreviousData,
  });
}

/** Every link at once, for choosing a software on the tracking screen. */
export function useAllLinks() {
  return useQuery({
    queryKey: [...KEY, 'all'],
    queryFn: ({ signal }) => apiRequest('/links?pageSize=100', { signal }),
  });
}

export function useLink(id) {
  return useQuery({
    queryKey: [...KEY, 'one', id],
    queryFn: ({ signal }) => apiRequest(`/links/${id}`, { signal }),
  });
}

/** A list under one link; only the filled-in values are sent. */
function useLinkList(id, name, params) {
  const query = new URLSearchParams(Object.entries(params).filter(([, value]) => value));
  return useQuery({
    queryKey: [...KEY, name, id, String(query)],
    queryFn: ({ signal }) => apiRequest(`/links/${id}/${name}?${query}`, { signal }),
    placeholderData: keepPreviousData,
  });
}

/** The login IDs of one software (docs/LINK_LOGIN.md). */
export const useAccesses = (id, params) => useLinkList(id, 'accesses', params);

/** Who opened one software. */
export const useVisits = (id, params) => useLinkList(id, 'visits', params);

export function useAccessActions(linkId) {
  const queryClient = useQueryClient();
  const path = `/links/${linkId}/accesses`;
  // The cards show the number of logins, so every list of links is refreshed too.
  const action = (mutationFn) => ({
    mutationFn,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: KEY }),
  });
  return {
    create: useMutation(action((body) => apiRequest(path, { method: 'POST', body }))),
    update: useMutation(
      action(({ id, ...body }) => apiRequest(`${path}/${id}`, { method: 'PATCH', body })),
    ),
    remove: useMutation(action((id) => apiRequest(`${path}/${id}`, { method: 'DELETE' }))),
  };
}

export function useLinkActions() {
  const queryClient = useQueryClient();
  const action = (mutationFn) => ({
    mutationFn,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: KEY }),
  });
  return {
    create: useMutation(action((body) => apiRequest('/links', { method: 'POST', body }))),
    update: useMutation(
      action(({ id, ...body }) => apiRequest(`/links/${id}`, { method: 'PATCH', body })),
    ),
    remove: useMutation(action((id) => apiRequest(`/links/${id}`, { method: 'DELETE' }))),
    // true or false: the login of every software at once
    setLoginForAll: useMutation(
      action((loginRequired) =>
        apiRequest('/links/login-required', { method: 'PUT', body: { loginRequired } }),
      ),
    ),
    // { id, file }
    uploadThumbnail: useMutation(
      action(({ id, file }) => {
        const body = new FormData();
        body.append('file', file);
        return apiRequest(`/links/${id}/thumbnail`, { method: 'POST', body });
      }),
    ),
    removeThumbnail: useMutation(
      action((id) => apiRequest(`/links/${id}/thumbnail`, { method: 'DELETE' })),
    ),
  };
}
