import api from '@/lib/api';

export interface DocumentItem {
  id: string;
  name: string;
  original_name: string;
  file_type: string;
  file_size: number;
  status: 'pending' | 'approved' | 'rejected';
  uploaded_at: string;
  application_id: string | null;
}

export const documentService = {
  async uploadDocument(file: File, name?: string, applicationId?: string): Promise<DocumentItem> {
    const formData = new FormData();
    formData.append('file', file);
    if (name) formData.append('name', name);
    if (applicationId) formData.append('application_id', applicationId);

    const response = await api.post('/documents', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return response.data.data;
  },

  async getMyDocuments(): Promise<DocumentItem[]> {
    const response = await api.get('/documents');
    return response.data.data;
  },

  async downloadDocument(id: string, filename: string): Promise<void> {
    const response = await api.get(`/documents/${id}/download`, { responseType: 'blob' });
    const url = URL.createObjectURL(response.data);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  },

  async deleteDocument(id: string): Promise<void> {
    await api.delete(`/documents/${id}`);
  },
};
