import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';

@Injectable({
  providedIn: 'root'
})
export class RolesService {

  constructor(
    private _http: HttpClient
  ) { }

  /**
   * Obtiene todos los roles.
   * @returns Observable de un array de roles.
   */
  public getRoles(filter: string = '', page: number = 1, perPage: number = 100): Observable<any> {
    const headers = new HttpHeaders().set('content-type', 'application/json');

    let params = new HttpParams();

    if (filter) {
      params = params.set('filter', filter);
    }

    if (page) {
      params = params.set('page', page.toString());
    }

    if (perPage) {
      params = params.set('perPage', perPage.toString());
    }

    return this._http.get<any>(`${environment.apiUrl}roles`, { headers, params });
  }

  /**
   * Obtiene un rol por su UUID.
   */
  public getRolById(rol_uuid: string): Observable<{ data: any }> {
    const headers = new HttpHeaders().set('content-type', 'application/json');
    return this._http.get<{ data: any }>(`${environment.apiUrl}rol/${rol_uuid}`, { headers });
  }

  /**
   * Crea un nuevo rol.
   */
  public createRol(rol_name: string): Observable<{ success: boolean; data: any }> {
    const headers = new HttpHeaders().set('content-type', 'application/json');
    return this._http.post<{ success: boolean; data: any }>(`${environment.apiUrl}rol`, { rol_name }, { headers });
  }

  /**
   * Actualiza un rol existente.
   */
  public updateRol(rol_uuid: string, rol_name: string): Observable<{ success: boolean; data: any }> {
    const headers = new HttpHeaders().set('content-type', 'application/json');
    return this._http.put<{ success: boolean; data: any }>(`${environment.apiUrl}rol/${rol_uuid}`, { rol_name }, { headers });
  }

  /**
   * Elimina un rol por su UUID.
   */
  public deleteRol(rol_uuid: string): Observable<{ success: boolean; data: any }> {
    const headers = new HttpHeaders().set('content-type', 'application/json');
    return this._http.delete<{ success: boolean; data: any }>(`${environment.apiUrl}rol/${rol_uuid}`, { headers });
  }
}
