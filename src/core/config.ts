const configured = process.env.EXPO_PUBLIC_BACKEND_URL;

export const BACKEND_URL = (configured || 'http://localhost:8787').replace(/\/+$/, '');