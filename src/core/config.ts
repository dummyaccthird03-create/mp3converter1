const configured = process.env.EXPO_PUBLIC_BACKEND_URL;

export const BACKEND_URL = (configured || 'https://mp3converter1-backend.onrender.com').replace(/\/+$/, '');