import api from './index';

export const authApi = {
  register: async (data) => {
    const response = await api.post('/auth/register', data);
    return response.data;
  },
  
  login: async (data) => {
    const response = await api.post('/auth/login', data);
    if (response.data.success) {
      localStorage.setItem('token', response.data.data.access_token);
      localStorage.setItem('tenant', JSON.stringify(response.data.data.tenant));
    }
    return response.data;
  },
  
  logout: () => {
    localStorage.removeItem('token');
    localStorage.removeItem('tenant');
    window.location.href = '/login';
  },
  
  getProfile: async () => {
    const response = await api.get('/tenant/profile');
    return response.data;
  },
};
