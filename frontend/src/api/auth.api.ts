import api from "./axios";
import type {
  LoginRequest,
  RegisterRequest,
  RegisterResponse,
  TokenResponse,
  User,
} from "../types/auth";
import type { MessageResponse } from "../types/common";

export const loginUser = async (data: LoginRequest): Promise<TokenResponse> => {
  const response = await api.post<TokenResponse>("/auth/login", data);
  return response.data;
};

export const registerUser = async (data: RegisterRequest): Promise<RegisterResponse> => {
  const response = await api.post<RegisterResponse>("/auth/register", data);
  return response.data;
};

export const getCurrentUser = async (): Promise<User> => {
  const response = await api.get<User>("/auth/me");
  return response.data;
};

export const logoutUser = async (): Promise<MessageResponse> => {
  const response = await api.post<MessageResponse>("/auth/logout");
  return response.data;
};
