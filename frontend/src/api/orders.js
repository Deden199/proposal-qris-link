import api from './index';

export const ordersApi = {
  list: async (params = {}) => {
    const response = await api.get('/orders', { params });
    return response.data;
  },
  
  get: async (id) => {
    const response = await api.get(`/orders/${id}`);
    return response.data;
  },
  
  getEvents: async (id) => {
    const response = await api.get(`/orders/${id}/events`);
    return response.data;
  },
};
