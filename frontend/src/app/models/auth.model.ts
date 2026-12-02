/** Matches the Spring Boot LoginRequest record */
export interface LoginRequest {
  email: string;
  password: string;
}

/** Matches the Spring Boot RegisterRequest record */
export interface RegisterRequest {
  fullName: string;
  email: string;
  password: string;
}

/** Matches the Spring Boot AuthResponse record */
export interface AuthResponse {
  id: number;
  fullName: string;
  email: string;
  role: string;
  token: string;
  message: string;
}

/** Shape of error body returned by GlobalExceptionHandler */
export interface ApiErrorBody {
  success?: boolean;
  status: number;
  message: string;
  errors?: Record<string, string>;
  timestamp?: string;
}

export interface OrganizerRequestResponse {
  id: number;
  userId: number;
  userName: string;
  userEmail: string;
  organizationName?: string;
  reason: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  requestedAt: string;
  reviewedAt?: string;
  reviewNotes?: string;
}

export interface CreateOrganizerRequest {
  organizationName?: string;
  reason: string;
}

export interface UserSummary {
  id: number;
  fullName: string;
  email: string;
  role: string;
  createdAt: string;
}
