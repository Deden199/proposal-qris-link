import api from './index';

export const sitesApi = {
  list: async () => {
    const response = await api.get('/sites');
    return response.data;
  },
  
  get: async (id) => {
    const response = await api.get(`/sites/${id}`);
    return response.data;
  },
  
  create: async (data) => {
    const response = await api.post('/sites', data);
    return response.data;
  },
  
  update: async (id, data) => {
    const response = await api.put(`/sites/${id}`, data);
    return response.data;
  },
  
  delete: async (id) => {
    const response = await api.delete(`/sites/${id}`);
    return response.data;
  },
  
  getBotStatus: async (id) => {
    const response = await api.get(`/sites/${id}/bot/status`);
    return response.data;
  },
};
