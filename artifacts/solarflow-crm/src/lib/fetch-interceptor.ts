// Intercept fetch to automatically add Authorization header from localStorage
export function setupFetchInterceptor() {
  const originalFetch = window.fetch;
  
  window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === 'string' ? input : input.toString();
    
    // Only intercept API calls
    if (url.startsWith('/api')) {
      const token = localStorage.getItem('sf_token');
      
      if (token) {
        init = init || {};
        init.headers = {
          ...init.headers,
          'Authorization': `Bearer ${token}`
        };
      }
    }
    
    return originalFetch(input, init);
  };
}
