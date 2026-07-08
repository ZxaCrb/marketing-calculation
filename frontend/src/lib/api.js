// 本地开发通过 Vite 代理 /api，生产环境通过 Nginx 代理 /marketing。
export const API_URL = import.meta.env.DEV ? '' : '/marketing';

export async function fetchJson(url, options) {
  const response = await fetch(url, options);
  const text = await response.text();
  let data = {};

  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = { error: text };
    }
  }

  if (!response.ok) throw new Error(data.error || data.message || `请求失败：HTTP ${response.status}`);
  return data;
}
