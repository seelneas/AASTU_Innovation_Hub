import api from '@/lib/api';

export interface ResourceRequest {
  id: string;
  startup_id: string;
  startup_name: string;
  requested_by: string;
  requested_by_name: string;
  resource_type: 'lab_access' | 'materials' | 'equipment' | 'other';
  title: string;
  description: string | null;
  quantity: string | null;
  status: 'pending' | 'approved' | 'rejected' | 'needs_revision';
  mentor_id: string | null;
  mentor_name: string | null;
  mentor_notes: string | null;
  reviewed_at: string | null;
  revision_count: number;
  created_at: string;
  updated_at: string;
}

export interface CreateResourceRequestPayload {
  startup_id: string;
  resource_type: ResourceRequest['resource_type'];
  title: string;
  description?: string;
  quantity?: string;
}

export interface ReviewRequestPayload {
  status: 'approved' | 'rejected' | 'needs_revision';
  mentor_notes?: string;
}

export interface ResubmitRequestPayload {
  title?: string;
  description?: string;
  quantity?: string;
  resource_type?: ResourceRequest['resource_type'];
}

// ── Resource Listings ─────────────────────────────────────────────────────────

export interface ResourceListing {
  id: string;
  mentor_id: string;
  mentor_name: string;
  title: string;
  resource_type: ResourceRequest['resource_type'];
  description: string | null;
  quantity: string | null;
  location: string | null;
  is_available: boolean;
  created_at: string;
  updated_at: string;
}

export interface CreateListingPayload {
  title: string;
  resource_type: ResourceRequest['resource_type'];
  description?: string;
  quantity?: string;
  location?: string;
}

export const listResourceListings = (availableOnly = true): Promise<{ data: ResourceListing[] }> =>
  api.get('/resources/listings', { params: { available_only: availableOnly ? 'true' : 'false' } }).then(r => r.data);

export const getMyListings = (): Promise<{ data: ResourceListing[] }> =>
  api.get('/resources/listings/mine').then(r => r.data);

export const createListing = (payload: CreateListingPayload): Promise<{ data: ResourceListing }> =>
  api.post('/resources/listings', payload).then(r => r.data);

export const updateListing = (id: string, payload: Partial<CreateListingPayload & { is_available: boolean }>): Promise<{ data: ResourceListing }> =>
  api.put(`/resources/listings/${id}`, payload).then(r => r.data);

export const deleteListing = (id: string): Promise<{ data: { id: string } }> =>
  api.delete(`/resources/listings/${id}`).then(r => r.data);

// ── Resource Requests ─────────────────────────────────────────────────────────

export const listRequests = (params?: { status?: string; startup_id?: string }): Promise<{ data: ResourceRequest[] }> =>
  api.get('/resources/requests', { params }).then(r => r.data);

export const createRequest = (payload: CreateResourceRequestPayload): Promise<{ data: ResourceRequest }> =>
  api.post('/resources/requests', payload).then(r => r.data);

export const getIncomingRequests = (): Promise<{ data: ResourceRequest[] }> =>
  api.get('/resources/requests/incoming').then(r => r.data);

export const reviewRequest = (id: string, payload: ReviewRequestPayload): Promise<{ data: ResourceRequest }> =>
  api.patch(`/resources/requests/${id}`, payload).then(r => r.data);

export const resubmitRequest = (id: string, payload: ResubmitRequestPayload): Promise<{ data: ResourceRequest }> =>
  api.patch(`/resources/requests/${id}/resubmit`, payload).then(r => r.data);
