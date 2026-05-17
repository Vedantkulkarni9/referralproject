import { TestBed } from '@angular/core/testing';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { PostService } from './post.service';

describe('PostService', () => {
  let service: PostService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [HttpClientTestingModule],
      providers: [PostService]
    });
    service = TestBed.inject(PostService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  describe('getPosts', () => {
    it('should fetch posts from API', () => {
      const mockPosts = [
        {
          _id: '1',
          text: 'Test post 1',
          likes: 5,
          comments: ['comment1'],
          resume: null
        },
        {
          _id: '2',
          text: 'Test post 2',
          likes: 3,
          comments: [],
          resume: null
        }
      ];

      service.getPosts().subscribe((response) => {
        expect(response).toEqual(mockPosts);
      });

      const req = httpMock.expectOne('http://localhost:3000/api/posts');
      expect(req.request.method).toBe('GET');
      req.flush(mockPosts);
    });

    it('should handle error when fetching posts', () => {
      service.getPosts().subscribe(
        () => fail('should have failed'),
        (error) => {
          expect(error.status).toBe(500);
        }
      );

      const req = httpMock.expectOne('http://localhost:3000/api/posts');
      req.flush('Server error', { status: 500, statusText: 'Internal Server Error' });
    });
  });

  describe('createPost', () => {
    it('should create a post with text only', () => {
      const formData = new FormData();
      formData.append('text', 'New post text');

      const mockResponse = {
        data: {
          _id: '3',
          text: 'New post text',
          likes: 0,
          comments: [],
          resume: null
        }
      };

      service.createPost(formData).subscribe((response) => {
        expect(response.data._id).toBe('3');
        expect(response.data.text).toBe('New post text');
      });

      const req = httpMock.expectOne('http://localhost:3000/api/posts');
      expect(req.request.method).toBe('POST');
      req.flush(mockResponse);
    });

    it('should create a post with resume file', () => {
      const formData = new FormData();
      formData.append('text', 'Post with resume');
      const file = new File(['resume content'], 'resume.pdf', { type: 'application/pdf' });
      formData.append('resume', file);

      const mockResponse = {
        data: {
          _id: '4',
          text: 'Post with resume',
          likes: 0,
          comments: [],
          resume: {
            fileName: 'resume_123',
            originalName: 'resume.pdf',
            url: '/uploads/resume_123'
          }
        }
      };

      service.createPost(formData).subscribe((response) => {
        expect(response.data.resume).toBeDefined();
        expect(response.data.resume.originalName).toBe('resume.pdf');
      });

      const req = httpMock.expectOne('http://localhost:3000/api/posts');
      expect(req.request.method).toBe('POST');
      req.flush(mockResponse);
    });

    it('should handle error when creating post', () => {
      const formData = new FormData();
      formData.append('text', '');

      service.createPost(formData).subscribe(
        () => fail('should have failed'),
        (error) => {
          expect(error.status).toBe(400);
        }
      );

      const req = httpMock.expectOne('http://localhost:3000/api/posts');
      req.flush({ error: 'Post text is required' }, { status: 400, statusText: 'Bad Request' });
    });
  });

  describe('likePost', () => {
    it('should like a post', () => {
      const postId = '1';
      const mockResponse = {
        data: {
          _id: '1',
          likes: 6
        }
      };

      service.likePost(postId).subscribe((response) => {
        expect(response.data.likes).toBe(6);
      });

      const req = httpMock.expectOne('http://localhost:3000/api/posts/1/like');
      expect(req.request.method).toBe('POST');
      req.flush(mockResponse);
    });

    it('should handle error when liking post', () => {
      const postId = 'invalid';

      service.likePost(postId).subscribe(
        () => fail('should have failed'),
        (error) => {
          expect(error.status).toBe(404);
        }
      );

      const req = httpMock.expectOne('http://localhost:3000/api/posts/invalid/like');
      req.flush({ error: 'Post not found' }, { status: 404, statusText: 'Not Found' });
    });
  });

  describe('addComment', () => {
    it('should add comment to post', () => {
      const postId = '1';
      const comment = 'Great post!';
      const mockResponse = {
        data: {
          _id: '1',
          comments: ['comment1', 'Great post!']
        }
      };

      service.addComment(postId, comment).subscribe((response) => {
        expect(response.data.comments.length).toBe(2);
        expect(response.data.comments[1]).toBe('Great post!');
      });

      const req = httpMock.expectOne('http://localhost:3000/api/posts/1/comment');
      expect(req.request.method).toBe('POST');
      expect(req.request.body).toEqual({ comment });
      req.flush(mockResponse);
    });

    it('should handle error when adding comment', () => {
      const postId = 'invalid';
      const comment = 'Comment';

      service.addComment(postId, comment).subscribe(
        () => fail('should have failed'),
        (error) => {
          expect(error.status).toBe(404);
        }
      );

      const req = httpMock.expectOne('http://localhost:3000/api/posts/invalid/comment');
      req.flush({ error: 'Post not found' }, { status: 404, statusText: 'Not Found' });
    });
  });

  describe('deletePost', () => {
    it('should delete a post', () => {
      const postId = '1';
      const mockResponse = { message: 'Post deleted successfully' };

      service.deletePost(postId).subscribe((response) => {
        expect(response.message).toBe('Post deleted successfully');
      });

      const req = httpMock.expectOne('http://localhost:3000/api/posts/1');
      expect(req.request.method).toBe('DELETE');
      req.flush(mockResponse);
    });

    it('should handle error when deleting post', () => {
      const postId = 'invalid';

      service.deletePost(postId).subscribe(
        () => fail('should have failed'),
        (error) => {
          expect(error.status).toBe(404);
        }
      );

      const req = httpMock.expectOne('http://localhost:3000/api/posts/invalid');
      req.flush({ error: 'Post not found' }, { status: 404, statusText: 'Not Found' });
    });
  });

  describe('updatePost', () => {
    it('should update post text', () => {
      const postId = '1';
      const newText = 'Updated post text';
      const mockResponse = {
        data: {
          _id: '1',
          text: 'Updated post text',
          likes: 5,
          comments: []
        }
      };

      service.updatePost(postId, newText).subscribe((response) => {
        expect(response.data.text).toBe('Updated post text');
      });

      const req = httpMock.expectOne('http://localhost:3000/api/posts/1');
      expect(req.request.method).toBe('PUT');
      expect(req.request.body).toEqual({ text: newText });
      req.flush(mockResponse);
    });

    it('should handle error when updating post', () => {
      const postId = 'invalid';
      const newText = 'Text';

      service.updatePost(postId, newText).subscribe(
        () => fail('should have failed'),
        (error) => {
          expect(error.status).toBe(404);
        }
      );

      const req = httpMock.expectOne('http://localhost:3000/api/posts/invalid');
      req.flush({ error: 'Post not found' }, { status: 404, statusText: 'Not Found' });
    });
  });
});
