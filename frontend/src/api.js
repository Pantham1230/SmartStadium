import axios from 'axios';

const api = axios.create({
  baseURL: 'http://localhost:8000',
});

export const startSimulation = (users) => api.post(`/start-simulation?num_users=${users}`);
export const stopSimulation = () => api.post('/stop-simulation');
export const getSimulationState = () => api.get('/state');
export const getRoute = (start, end) => api.post('/route', { start_node: start, end_node: end });
export const getSuggestions = () => api.get('/suggestions');
export const getInsights = () => api.get('/insights');

export default api;
