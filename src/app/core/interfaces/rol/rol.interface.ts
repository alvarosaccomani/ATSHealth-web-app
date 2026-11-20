/**
 * @description Entidad de rol del sistema.
 */
export interface RolEntity {
  rol_uuid: string;
  rol_name: string;
  rol_createdat?: Date | string;
  rol_updatedat?: Date | string;
}

export interface CreateRolDto {
  rol_name: string;
}

export interface UpdateRolDto {
  rol_name: string;
}
