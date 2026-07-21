export interface LoginRequest {
  username: string;
  password: string;
}

export interface LoginResponse {
  token: string;
}

export interface AuthClaims {
  sub: string;
  roles: string[];
  iat: number;
  exp: number;
}
