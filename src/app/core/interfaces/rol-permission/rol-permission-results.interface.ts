import { PaginatedResult } from '@interfaces/common';
import { RolPermissionEntity } from './rol-permission.interface';

/**
 * @description Respuesta paginada estándar para la lista de asignaciones rol-permiso.
 */
export interface RolPermissionResults extends PaginatedResult<RolPermissionEntity> {}
