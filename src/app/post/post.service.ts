import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class PostService {
  private apiUrl = 'http://localhost:3000/api/posts'; //backend end point

  constructor(private http: HttpClient) {}
//sends requests to backend
  getPosts(): Observable<any> {
    return this.http.get(this.apiUrl);
  }

  createPost(formData: FormData): Observable<any> {
    return this.http.post(this.apiUrl, formData);
  }

  likePost(id: string): Observable<any> {
    return this.http.post(`${this.apiUrl}/${id}/like`, {});
  }

  unlikePost(id: string): Observable<any> {
    return this.http.post(`${this.apiUrl}/${id}/unlike`, {});
  }

  addComment(id: string, comment: string): Observable<any> {
    return this.http.post(`${this.apiUrl}/${id}/comment`, { comment });
  }

  deletePost(id: string): Observable<any> {
    return this.http.delete(`${this.apiUrl}/${id}`);
  }

  updatePost(id: string, text: string): Observable<any> {
    return this.http.put(`${this.apiUrl}/${id}`, { text });
  }
}
