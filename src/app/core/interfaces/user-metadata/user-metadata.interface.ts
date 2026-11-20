export interface UserMetadataEntity {
  usr_uuid: string;
  usrmd_key: string;
  usrmd_value: string | null;
}

/**
 * @description Diccionario indexado de metadatos de usuario (clave-valor).
 */
export type UserMetadataMap = Record<string, string | null>;

/**
 * @description Payload para guardar o actualizar metadatos de un usuario.
 */
export interface SaveUserMetadataPayload {
  metadata: UserMetadataMap;
}
