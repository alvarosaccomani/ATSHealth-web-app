import { RolEntity } from '@interfaces/rol';
import { PermissionEntity } from '@interfaces/permission';

/**
 * @description Entidad de relación entre Rol y Permiso.
 */
export interface RolPermissionEntity {
  rol_uuid: string;
  per_uuid: string;
  rol?: RolEntity;
  per?: PermissionEntity;
  rolper_createdat?: Date | string;
  rolper_updatedat?: Date | string;
}

export interface RolPermissionSyncDto {
  per_uuids: string[];
}
