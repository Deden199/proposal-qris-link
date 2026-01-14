import api from './index';

export const statsApi = {
  getOverview: async () => {
    const response = await api.get('/stats/overview');
    return response.data;
  },
};
