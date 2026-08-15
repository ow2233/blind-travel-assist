import axios from 'axios';

// 本地 npm run dev 打本机后端；云端构建时注入 VITE_API_URL=/api/v1，走同域 nginx 反代
const client = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:8080/api/v1',
  timeout: 15000,
});

// 请求拦截：自动带 Bearer Token
client.interceptors.request.use((config) => {
  const token = localStorage.getItem('accessToken');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// 响应拦截：仅 401 清会话跳登录。403 是已登录但无权限，不应踢出。
client.interceptors.response.use(
  (res) => res,
  (err) => {
    const isLoginCall = err.config?.url?.includes('/auth/login');
    if (err.response?.status === 401 && !isLoginCall) {
      localStorage.clear();
      window.location.href = '/login';
    }
    return Promise.reject(err);
  },
);

export default client;
