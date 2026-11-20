import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpHeaders, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { PermissionEntity, PermissionResults } from '@interfaces/permission';
import { RolPermissionEntity, RolPermissionSingleResult } from '@interfaces/rol-permission';
import { SingleResult } from '@interfaces/common';

@Injectable({
  providedIn: 'root',
})
export class RolesPermissionsService {
  private readonly http = inject(HttpClient);

  /**
   * @description Obtiene todos los permisos disponibles en la plataforma.
   */
  getPermissions(filter: string = '', page: number = 1, perPage: number = 500): Observable<PermissionResults | any> {
    const headers = new HttpHeaders().set('content-type', 'application/json');
    let params = new HttpParams();

    if (filter) params = params.set('filter', filter);
    if (page) params = params.set('page', page.toString());
    if (perPage) params = params.set('perPage', perPage.toString());

    return this.http.get<PermissionResults | any>(`${environment.apiUrl}permissions`, { headers, params });
  }

  /**
   * @description Obtiene los permisos asociados a un rol específico.
   */
  getPermissionsByRol(rol_uuid: string): Observable<{ success: boolean; message: string; data: RolPermissionEntity[] }> {
    const headers = new HttpHeaders().set('content-type', 'application/json');
    return this.http.get<{ success: boolean; message: string; data: RolPermissionEntity[] }>(
      `${environment.apiUrl}roles-permissions/rol/${encodeURIComponent(rol_uuid)}`,
      { headers }
    );
  }

  /**
   * @description Sincroniza en bloque los permisos asignados a un rol.
   */
  syncPermissionsToRol(
    rol_uuid: string,
    per_uuids: string[]
  ): Observable<SingleResult<any>> {
    const headers = new HttpHeaders().set('content-type', 'application/json');
    return this.http.put<SingleResult<any>>(
      `${environment.apiUrl}roles-permissions/sync/${encodeURIComponent(rol_uuid)}`,
      { per_uuids },
      { headers }
    );
  }

  /**
   * @description Asigna un único permiso a un rol.
   */
  assignPermission(rol_uuid: string, per_uuid: string): Observable<RolPermissionSingleResult> {
    const headers = new HttpHeaders().set('content-type', 'application/json');
    return this.http.post<RolPermissionSingleResult>(
      `${environment.apiUrl}rol-permission`,
      { rol_uuid, per_uuid },
      { headers }
    );
  }

  /**
   * @description Desvincula un permiso de un rol.
   */
  removePermission(rol_uuid: string, per_uuid: string): Observable<SingleResult<any>> {
    const headers = new HttpHeaders().set('content-type', 'application/json');
    return this.http.delete<SingleResult<any>>(
      `${environment.apiUrl}rol-permission/${encodeURIComponent(rol_uuid)}/${encodeURIComponent(per_uuid)}`,
      { headers }
    );
  }
}
