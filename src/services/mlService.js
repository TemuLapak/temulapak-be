
import axios from "axios";

const mlService = axios.create({
  baseURL: process.env.ML_SERVICE_URL,
  timeout: 120000,
  headers: {
    "Content-Type": "application/json",
    "ngrok-skip-browser-warning": "true",
  },
});

export const getRecommendations = async (payload) => {
  const response = await mlService.post(
    "/api/recommendations",
    payload
  );

  return response.data;
};
