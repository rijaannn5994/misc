import axios from 'axios';
import { getToken } from './auth';

export const api = axios.create({
  // REPLACE THE NUMBERS BELOW WITH YOUR COMPUTER'S EXACT IP ADDRESS
  baseURL: 'http://192.168.1.15:8000', 
});

export const getTomorrowAlerts = async () => {  
    try {
        // Change the URL if your backend runs on a specific port, e.g., http://localhost:8000/api/alerts
        const response = await fetch('http://localhost:8000/api/alerts'); 
        if (!response.ok) throw new Error("Failed to fetch alerts");
        
        const data = await response.json();
        return data.alerts;
    } catch (error) {
        console.error("Error fetching alerts:", error);
        return [];
    }
};

api.interceptors.request.use((config) => {
  const token = getToken();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});