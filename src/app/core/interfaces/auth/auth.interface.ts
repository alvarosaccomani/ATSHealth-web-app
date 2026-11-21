/**
 * @description Credenciales de autenticación para login local.
 */
export interface LoginCredentials {
  usr_user: string;
  usr_password: string;
  gettoken?: boolean;
}

/**
 * @description Representa el perfil del usuario autenticado.
 */
export interface AuthUser {
  usr_uuid: string;
  usr_name: string;
  usr_surname: string;
  usr_email: string;
  usr_nick: string;
  usr_image?: string | null;
  usr_bio?: string | null;
  usr_license?: string | null;
  usr_license_mn?: string | null;
  usr_license_mp?: string | null;
  usr_phone?: string | null;
  usr_specialty?: string | null;
  usr_socket?: string | null;
  usr_online?: boolean;
  usr_createdat?: Date | string;
  usr_updatedat?: Date | string;
}

/**
 * @description Payload para actualizar el perfil del usuario autenticado.
 */
export interface UpdateUserProfilePayload {
  usr_name: string;
  usr_surname: string;
  usr_nick: string;
  usr_email?: string;
  usr_password?: string;
  usr_bio?: string | null;
  usr_license?: string | null;
  usr_license_mn?: string | null;
  usr_license_mp?: string | null;
  usr_phone?: string | null;
  usr_specialty?: string | null;
  usr_image?: string | null;
}

/**
 * @description Payload para crear un nuevo usuario en la plataforma.
 */
export interface CreateUserPayload {
  usr_name: string;
  usr_surname: string;
  usr_nick: string;
  usr_email: string;
  usr_password?: string;
  usr_bio?: string | null;
  usr_license?: string | null;
  usr_license_mn?: string | null;
  usr_license_mp?: string | null;
  usr_phone?: string | null;
  usr_specialty?: string | null;
  usr_image?: string | null;
}

/**
 * @description Payload para el autoregistro público de usuarios en la plataforma.
 */
export interface RegisterPayload {
  usr_name: string;
  usr_surname: string;
  usr_nick: string;
  usr_email: string;
  usr_password: string;
  usr_bio?: string | null;
  usr_license?: string | null;
  usr_license_mn?: string | null;
  usr_license_mp?: string | null;
  usr_phone?: string | null;
  usr_specialty?: string | null;
}

/**
 * @description Payload para confirmar la cuenta de usuario mediante el token recibido por email.
 */
export interface ConfirmAccountPayload {
  token: string;
}

/**
 * @description Payload para solicitar el restablecimiento de contraseña vía email.
 */
export interface ForgotPasswordPayload {
  usr_email: string;
}

/**
 * @description Payload para restablecer la contraseña utilizando el token recibido.
 */
export interface ResetPasswordPayload {
  token: string;
  newPassword: string;
}

/**
 * @description Payload para verificar el token SSO emitido por el Kernel Central.
 */
export interface SSOVerifyPayload {
  sso_token: string;
}

/**
 * @description Respuesta de datos tras iniciar sesión con éxito.
 */
export interface AuthData {
  token?: string;
  user?: AuthUser;
}

/**
 * @description Estructura de la entidad Auth para el sistema.
 */
export interface AuthInterface {
  token: string | null;
  user: AuthUser | null;
}
