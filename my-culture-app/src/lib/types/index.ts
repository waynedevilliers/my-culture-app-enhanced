// Shared types: roles, the login token and API responses.

export type Role = 'SUPER_ADMIN' | 'ADMIN' | 'MODERATOR' | 'USER';

// User type
export interface User {
  id: number;
  email: string;
  firstName: string;
  lastName: string;
  password: string;
  role: Role;
  newsletter: boolean;
  verified: boolean;
  createdAt: Date;
  updatedAt: Date;
}

// Authentication types
export interface JwtPayload {
  userId: number;
  email: string;
  role: Role;
  // Missing in tokens issued before the field existed; counts as 0.
  tokenVersion?: number;
  iat: number;
  exp: number;
}

// API Response types
export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
  message?: string;
}

export interface PaginatedResponse<T> {
  data: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}
