import { ComponentFixture, TestBed } from '@angular/core/testing';
import { PostComponent } from './post.component';
import { PostService } from './post.service';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { FormsModule } from '@angular/forms';
import { of, throwError } from 'rxjs';

function createMockPost(overrides: any = {}) {
  return {
    _id: '1',
    text: 'Post 1',
    authorName: 'Vedant Kulkarni',
    likes: 5,
    comments: [],
    newComment: '',
    ...overrides
  };
}

describe('PostComponent', () => {
  let component: PostComponent;
  let fixture: ComponentFixture<PostComponent>;
  let postService: jasmine.SpyObj<PostService>;

  afterEach(() => {
    localStorage.removeItem('likedPosts');
    localStorage.removeItem('currentUser');
  });

  beforeEach(async () => {
    const postServiceSpy = jasmine.createSpyObj('PostService', [
      'getPosts',
      'createPost',
      'likePost',
      'unlikePost',
      'addComment',
      'deletePost',
      'updatePost'
    ]);

    await TestBed.configureTestingModule({
      declarations: [PostComponent],
      imports: [HttpClientTestingModule, FormsModule],
      providers: [{ provide: PostService, useValue: postServiceSpy }]
    }).compileComponents();

    postService = TestBed.inject(PostService) as jasmine.SpyObj<PostService>;
  });

  beforeEach(() => {
    postService.getPosts.and.returnValue(of({ data: [] }));
    fixture = TestBed.createComponent(PostComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('initialization', () => {
    it('should initialize with empty post text', () => {
      expect(component.postText).toBe('');
    });

    it('should initialize with empty resume name', () => {
      expect(component.resumeName).toBe('');
    });

    it('should initialize with empty posts array', () => {
      expect(component.posts).toEqual([]);
    });

    it('should initialize isPosting as false', () => {
      expect(component.isPosting).toBe(false);
    });

    it('should call loadPosts on ngOnInit', () => {
      spyOn(component, 'loadPosts');
      component.ngOnInit();
      expect(component.loadPosts).toHaveBeenCalled();
    });
  });

  describe('loadPosts', () => {
    it('should fetch and load posts', () => {
      const mockPosts = [
        {
          _id: '1',
          text: 'Post 1',
          likes: 5,
          comments: [],
          resume: null
        },
        {
          _id: '2',
          text: 'Post 2',
          likes: 3,
          comments: [],
          resume: null
        }
      ];

      postService.getPosts.and.returnValue(of({ data: mockPosts }));

      component.loadPosts();

      expect(component.posts.length).toBe(2);
      expect(component.posts[0].text).toBe('Post 1');
      expect(component.posts[1].text).toBe('Post 2');
    });

    it('should initialize new comment, author, and edit fields for each post', () => {
      localStorage.setItem('currentUser', JSON.stringify({ name: 'Vedant Kulkarni' }));
      const mockPosts = [
        {
          _id: '1',
          text: 'Post 1',
          likes: 5,
          comments: [],
          resume: null
        }
      ];

      postService.getPosts.and.returnValue(of({ data: mockPosts }));

      component.loadPosts();

      expect(component.posts[0].newComment).toBe('');
      expect(component.posts[0].isEditing).toBe(false);
      expect(component.posts[0].editText).toBe('');
      expect(component.posts[0].isLiked).toBe(false);
      expect(component.posts[0].authorName).toBe('Vedant Kulkarni');
    });

    it('should mark posts as liked when they were liked before', () => {
      localStorage.setItem('likedPosts', JSON.stringify(['1']));
      const mockPosts = [
        {
          _id: '1',
          text: 'Post 1',
          likes: 5,
          comments: [],
          resume: null
        }
      ];

      postService.getPosts.and.returnValue(of({ data: mockPosts }));

      component.loadPosts();

      expect(component.posts[0].isLiked).toBe(true);
    });

    it('should handle error when loading posts', () => {
      spyOn(console, 'error');
      postService.getPosts.and.returnValue(throwError(new Error('Network error')));

      component.loadPosts();

      expect(console.error).toHaveBeenCalledWith('Failed to load posts', jasmine.any(Error));
      expect(component.posts).toEqual([]);
    });
  });

  describe('onPost', () => {
    it('should not post if text is empty or whitespace only', () => {
      component.postText = '   ';
      component.onPost();

      expect(postService.createPost).not.toHaveBeenCalled();
      expect(component.isPosting).toBe(false);
    });

    it('should create post with text only', () => {
      const mockResponse = {
        data: {
          _id: '3',
          text: 'New post',
          likes: 0,
          comments: [],
          resume: null
        }
      };

      postService.createPost.and.returnValue(of(mockResponse));

      localStorage.setItem('currentUser', JSON.stringify({ name: 'Vedant Kulkarni' }));
      component.postText = 'New post';
      component.onPost();

      expect(postService.createPost).toHaveBeenCalled();
      const call = postService.createPost.calls.mostRecent();
      expect(call.args[0].get('authorName')).toBe('Vedant Kulkarni');
      expect(component.posts.length).toBe(1);
      expect(component.posts[0].text).toBe('New post');
    });

    it('should use email username as author when current user has no name', () => {
      const mockResponse = {
        data: {
          _id: '3',
          text: 'New post',
          authorName: 'vedant',
          likes: 0,
          comments: [],
          resume: null
        }
      };

      postService.createPost.and.returnValue(of(mockResponse));

      localStorage.setItem('currentUser', JSON.stringify({ email: 'vedant@example.com' }));
      component.postText = 'New post';
      component.onPost();

      const call = postService.createPost.calls.mostRecent();
      expect(call.args[0].get('authorName')).toBe('vedant');
    });

    it('should create post with resume file', () => {
      const mockFile = new File(['resume content'], 'resume.pdf');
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

      postService.createPost.and.returnValue(of(mockResponse));

      component.postText = 'Post with resume';
      component.resumeFile = mockFile;
      component.onPost();

      expect(component.posts[0].resume).toBeDefined();
      expect(component.posts[0].resume!.originalName).toBe('resume.pdf');
    });

    it('should clear post text after successful posting', () => {
      const mockResponse = {
        data: {
          _id: '3',
          text: 'New post',
          likes: 0,
          comments: [],
          resume: null
        }
      };

      postService.createPost.and.returnValue(of(mockResponse));

      component.postText = 'New post';
      component.onPost();

      expect(component.postText).toBe('');
    });

    it('should clear resume after successful posting', () => {
      const mockFile = new File(['resume content'], 'resume.pdf');
      const mockResponse = {
        data: {
          _id: '4',
          text: 'Post with resume',
          likes: 0,
          comments: [],
          resume: null
        }
      };

      postService.createPost.and.returnValue(of(mockResponse));

      component.postText = 'Post with resume';
      component.resumeFile = mockFile;
      component.resumeName = 'resume.pdf';
      component.onPost();

      expect(component.resumeName).toBe('');
      expect(component.resumeFile).toBeUndefined();
    });

    it('should set isPosting to false after successful posting', () => {
      const mockResponse = {
        data: {
          _id: '3',
          text: 'New post',
          likes: 0,
          comments: [],
          resume: null
        }
      };

      postService.createPost.and.returnValue(of(mockResponse));

      component.postText = 'New post';
      component.onPost();

      expect(component.isPosting).toBe(false);
    });

    it('should handle error when creating post', () => {
      spyOn(console, 'error');
      postService.createPost.and.returnValue(throwError(new Error('Post creation failed')));

      component.postText = 'New post';
      component.onPost();

      expect(console.error).toHaveBeenCalled();
      expect(component.isPosting).toBe(false);
    });
  });

  describe('onResumeChange', () => {
    it('should update resume file and name when file is selected', () => {
      const mockFile = new File(['resume content'], 'resume.pdf');
      const event = new Event('change');
      const input = document.createElement('input');
      input.type = 'file';
      Object.defineProperty(input, 'files', {
        value: [mockFile],
        writable: false
      });
      Object.defineProperty(event, 'target', { value: input, enumerable: true });

      component.onResumeChange(event);

      expect(component.resumeFile).toBe(mockFile);
      expect(component.resumeName).toBe('resume.pdf');
    });

    it('should not update if no file is selected', () => {
      const event = new Event('change');
      const input = document.createElement('input');
      input.type = 'file';
      Object.defineProperty(input, 'files', {
        value: [],
        writable: false
      });
      Object.defineProperty(event, 'target', { value: input, enumerable: true });

      component.onResumeChange(event);

      expect(component.resumeFile).toBeUndefined();
      expect(component.resumeName).toBe('');
    });
  });

  describe('onLike', () => {
    it('should like a post and update likes count', () => {
      const mockPost = createMockPost();
      const mockResponse = { data: { likes: 6 } };

      postService.likePost.and.returnValue(of(mockResponse));

      component.onLike(mockPost);

      expect(postService.likePost).toHaveBeenCalledWith('1');
      expect(mockPost.likes).toBe(6);
      expect(mockPost.isLiked).toBe(true);
      expect(JSON.parse(localStorage.getItem('likedPosts') || '[]')).toEqual(['1']);
    });

    it('should optimistically increment likes before API response settles', () => {
      const mockPost = createMockPost();
      const mockResponse = { data: {} };

      postService.likePost.and.returnValue(of(mockResponse));

      component.onLike(mockPost);

      expect(mockPost.likes).toBe(6);
      expect(mockPost.isLiking).toBe(false);
    });

    it('should restore previous likes when like request fails', () => {
      spyOn(console, 'error');
      const mockPost = createMockPost();

      postService.likePost.and.returnValue(throwError(new Error('Like failed')));

      component.onLike(mockPost);

      expect(mockPost.likes).toBe(5);
      expect(mockPost.isLiking).toBe(false);
    });

    it('should not like if post has no id', () => {
      const mockPost = createMockPost({ _id: undefined, text: 'Post' });

      component.onLike(mockPost);

      expect(postService.likePost).not.toHaveBeenCalled();
    });

    it('should not like while a like request is already in progress', () => {
      const mockPost = createMockPost({ isLiking: true });

      component.onLike(mockPost);

      expect(postService.likePost).not.toHaveBeenCalled();
      expect(mockPost.likes).toBe(5);
    });

    it('should unlike a post that was already liked', () => {
      const mockPost = createMockPost({ isLiked: true });
      const mockResponse = { data: { likes: 4 } };

      postService.unlikePost.and.returnValue(of(mockResponse));
      component.onLike(mockPost);

      expect(postService.unlikePost).toHaveBeenCalledWith('1');
      expect(mockPost.isLiked).toBe(false);
      expect(mockPost.likes).toBe(4);
    });

    it('should handle error when liking post', () => {
      spyOn(console, 'error');
      const mockPost = createMockPost();

      postService.likePost.and.returnValue(throwError(new Error('Like failed')));

      component.onLike(mockPost);

      expect(console.error).toHaveBeenCalled();
    });
  });

  describe('onDelete', () => {
    it('should delete a post', () => {
      const mockPost1 = createMockPost();
      const mockPost2 = createMockPost({ _id: '2', text: 'Post 2', likes: 3 });
      component.posts = [mockPost1, mockPost2];

      postService.deletePost.and.returnValue(of({}));

      component.onDelete(mockPost1);

      expect(postService.deletePost).toHaveBeenCalledWith('1');
      expect(component.posts.length).toBe(1);
      expect(component.posts[0]._id).toBe('2');
    });

    it('should restore posts on delete error', () => {
      const mockPost = createMockPost();
      component.posts = [mockPost];

      postService.deletePost.and.returnValue(throwError(new Error('Delete failed')));

      component.onDelete(mockPost);

      expect(component.posts.length).toBe(1);
      expect(component.posts[0]._id).toBe('1');
    });

    it('should not delete if post has no id', () => {
      const mockPost = createMockPost({ _id: undefined, text: 'Post' });

      component.onDelete(mockPost);

      expect(postService.deletePost).not.toHaveBeenCalled();
    });
  });

  describe('onComment', () => {
    it('should add comment to post', () => {
      const mockPost = createMockPost({ newComment: 'Great!' });
      const mockResponse = { data: { comments: ['Great!'] } };

      postService.addComment.and.returnValue(of(mockResponse));

      component.onComment(mockPost);

      expect(postService.addComment).toHaveBeenCalledWith('1', 'Great!');
      expect(mockPost.comments).toEqual(['Great!']);
      expect(mockPost.newComment).toBe('');
    });

    it('should not add empty comment', () => {
      const mockPost = createMockPost({ newComment: '   ' });

      component.onComment(mockPost);

      expect(postService.addComment).not.toHaveBeenCalled();
    });

    it('should handle error when adding comment', () => {
      spyOn(console, 'error');
      const mockPost = createMockPost({ newComment: 'Comment' });

      postService.addComment.and.returnValue(throwError(new Error('Comment failed')));

      component.onComment(mockPost);

      expect(console.error).toHaveBeenCalled();
    });
  });

  describe('onEdit and saveEdit', () => {
    it('should enable edit mode with current text', () => {
      const mockPost = createMockPost({ isEditing: false });

      component.onEdit(mockPost);

      expect(mockPost.isEditing).toBe(true);
      expect(mockPost.editText).toBe('Post 1');
    });

    it('should save edited post', () => {
      const mockPost = createMockPost({
        isEditing: true,
        editText: 'Edited Post 1'
      });
      const mockResponse = { data: { text: 'Edited Post 1' } };

      postService.updatePost.and.returnValue(of(mockResponse));

      component.saveEdit(mockPost);

      expect(postService.updatePost).toHaveBeenCalledWith('1', 'Edited Post 1');
      expect(mockPost.text).toBe('Edited Post 1');
      expect(mockPost.isEditing).toBe(false);
    });

    it('should not save if edit text is empty', () => {
      const mockPost = createMockPost({
        isEditing: true,
        editText: '   '
      });

      component.saveEdit(mockPost);

      expect(postService.updatePost).not.toHaveBeenCalled();
    });

    it('should cancel edit', () => {
      const mockPost = createMockPost({
        isEditing: true,
        editText: 'Edited'
      });

      component.cancelEdit(mockPost);

      expect(mockPost.isEditing).toBe(false);
      expect(mockPost.editText).toBe('');
    });
  });

  describe('getCommentText', () => {
    it('should return comment text if it is a string', () => {
      const comment = 'This is a comment';
      expect(component.getCommentText(comment)).toBe('This is a comment');
    });

    it('should return comment text if it is an object', () => {
      const comment = { text: 'Object comment' };
      expect(component.getCommentText(comment)).toBe('Object comment');
    });
  });
});
