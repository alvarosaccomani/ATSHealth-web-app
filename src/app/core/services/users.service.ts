import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { AuthUser, UpdateUserProfilePayload } from '@interfaces/auth';

@Injectable({
  providedIn: 'root'
})
export class UsersService {

  constructor(
    private _http: HttpClient
  ) { }

  public getUsers(filter: string = '', page: number = 1, perPage: number = 100): Observable<any> {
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
    
    return this._http.get<any>(`${environment.apiUrl}users`, { headers, params });
  }

  /**
   * @description Obtiene el perfil de un usuario por su UUID.
   */
  public getUserById(usr_uuid: string): Observable<{ data: AuthUser }> {
    const headers = new HttpHeaders().set('content-type', 'application/json');
    return this._http.get<{ data: AuthUser }>(`${environment.apiUrl}user/${usr_uuid}`, { headers });
  }

  /**
   * @description Actualiza el perfil de un usuario.
   */
  public updateUser(usr_uuid: string, payload: UpdateUserProfilePayload): Observable<{ data: AuthUser }> {
    const headers = new HttpHeaders().set('content-type', 'application/json');
    return this._http.put<{ data: AuthUser }>(`${environment.apiUrl}user/${usr_uuid}`, payload, { headers });
  }
}
