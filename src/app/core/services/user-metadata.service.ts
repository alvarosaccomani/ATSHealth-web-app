import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable, catchError, forkJoin, map, of } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  UserMetadataEntity,
  UserMetadataMap,
  UserMetadataSingleResult,
} from '@interfaces/user-metadata';

@Injectable({
  providedIn: 'root',
})
export class UserMetadataService {
  private readonly http = inject(HttpClient);

  // Claves canónicas para el dominio salud / ATSHealth
  static readonly KEY_LICENSE_MN = 'health_license_mn';
  static readonly KEY_LICENSE_MP = 'health_license_mp';
  static readonly KEY_SPECIALTY = 'health_specialty';
  static readonly KEY_PHONE = 'health_phone';

  /**
   * @description Recupera todos los metadatos de un usuario y los normaliza a un mapa clave-valor.
   */
  getUserMetadata(usr_uuid: string): Observable<UserMetadataMap> {
    const headers = new HttpHeaders().set('content-type', 'application/json');

    return this.http
      .get<any>(`${environment.apiUrl}user-metadata/${encodeURIComponent(usr_uuid)}`, { headers })
      .pipe(
        map((res) => {
          const mapResult: UserMetadataMap = {};
          const data = res?.data;

          if (Array.isArray(data)) {
            // Si el backend devuelve un array de filas: [{ usr_uuid, usrmd_key, usrmd_value }]
            for (const item of data as UserMetadataEntity[]) {
              if (item.usrmd_key) {
                mapResult[item.usrmd_key] = item.usrmd_value ?? null;
              }
            }
          } else if (data && typeof data === 'object') {
            // Si el backend devuelve un objeto diccionario directo
            for (const [k, v] of Object.entries(data)) {
              mapResult[k] = v != null ? String(v) : null;
            }
          }
          return mapResult;
        }),
        catchError(() => of({}))
      );
  }

  /**
   * @description Guarda o actualiza un metadato individual mediante upsert (POST /api/user-metadata).
   */
  setMetadata(usr_uuid: string, usrmd_key: string, usrmd_value: string | null): Observable<any> {
    const headers = new HttpHeaders().set('content-type', 'application/json');

    return this.http.post<any>(
      `${environment.apiUrl}user-metadata`,
      { usr_uuid, usrmd_key, usrmd_value },
      { headers }
    );
  }

  /**
   * @description Guarda o actualiza múltiples metadatos del usuario en la tabla usrmd_usermetadata.
   * Realiza un upsert individual concurrente para crear claves inexistentes y actualizar las existentes.
   */
  saveUserMetadata(usr_uuid: string, metadata: UserMetadataMap): Observable<any> {
    const entries = Object.entries(metadata);
    if (entries.length === 0) {
      return of([]);
    }

    const requests = entries.map(([key, value]) =>
      this.setMetadata(usr_uuid, key, value != null ? String(value) : null)
    );

    return forkJoin(requests);
  }
}
