export interface AuthUserResponse {
  id: string;
  email: string;
  username: string;
  roles: string[];
}

/**
 * Respuesta de registro e inicio de sesion. Decision (Agente B): forma
 * minima comun para ambos endpoints; el registro tambien abre sesion.
 * El token de renovacion nunca viaja en el cuerpo: solo en la cookie
 * HttpOnly. Tampoco hay hashes.
 */
export interface AuthSessionResponse {
  accessToken: string;
  tokenType: 'Bearer';
  expiresIn: number;
  user: AuthUserResponse;
}
