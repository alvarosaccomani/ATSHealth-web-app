import { PaginatedResult } from '@interfaces/common';
import { PermissionEntity } from './permission.interface';

/**
 * @description Respuesta paginada estándar para la lista de permisos.
 */
export interface PermissionResults extends PaginatedResult<PermissionEntity> {}
