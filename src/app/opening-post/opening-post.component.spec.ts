import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { OpeningPostComponent } from './opening-post.component';
import { OpeningPostService } from './opening-post.service';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { FormsModule } from '@angular/forms';
import { ChangeDetectorRef } from '@angular/core';
import { of, throwError } from 'rxjs';
import { RouterTestingModule } from '@angular/router/testing';
import { LogoutComponent } from '../auth/logout/logout.component';

function createMockOpening(overrides: any = {}) {
  return {
    id: '1',
    text: 'Opening',
    authorName: 'Vedant Kulkarni',
    likes: 5,
    comments: [] as Array<{ text: string; createdAt?: string }>,
    newComment: '',
    isLiked: false,
    isLiking: false,
    isEditing: false,
    editText: '',
    ...overrides
  };
}

describe('OpeningPostComponent', () => {
  let component: OpeningPostComponent;
  let fixture: ComponentFixture<OpeningPostComponent>;
  let openingService: jasmine.SpyObj<OpeningPostService>;
  let cdr: ChangeDetectorRef;

  afterEach(() => {
    localStorage.removeItem('likedOpenings');
    localStorage.removeItem('currentUser');
  });

  beforeEach(async () => {
    const openingServiceSpy = jasmine.createSpyObj('OpeningPostService', [
      'getOpenings',
      'createOpening',
      'likeOpening',
      'unlikeOpening',
      'addComment',
      'deleteOpening',
      'updateOpening'
    ]);

    await TestBed.configureTestingModule({
      declarations: [OpeningPostComponent, LogoutComponent],
      imports: [HttpClientTestingModule, FormsModule, RouterTestingModule],
      providers: [{ provide: OpeningPostService, useValue: openingServiceSpy }]
    }).compileComponents();

    openingService = TestBed.inject(OpeningPostService) as jasmine.SpyObj<OpeningPostService>;
  });

  beforeEach(() => {
    openingService.getOpenings.and.returnValue(of([]));
    fixture = TestBed.createComponent(OpeningPostComponent);
    component = fixture.componentInstance;
    cdr = fixture.debugElement.injector.get(ChangeDetectorRef);
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('initialization', () => {
    it('should initialize with empty opening text', () => {
      expect(component.openingText).toBe('');
    });

    it('should initialize with empty job description name', () => {
      expect(component.jobDescriptionName).toBe('');
    });

    it('should initialize with empty posts array', () => {
      expect(component.posts).toEqual([]);
    });

    it('should initialize isPosting as false', () => {
      expect(component.isPosting).toBe(false);
    });

    it('should call loadOpenings on ngOnInit', () => {
      spyOn(component, 'loadOpenings');
      component.ngOnInit();
      expect(component.loadOpenings).toHaveBeenCalled();
    });
  });

  describe('loadOpenings', () => {
    it('should fetch and load openings', () => {
      const mockOpenings = [
        {
          _id: '1',
          text: 'Senior Developer Position',
          likes: 5,
          comments: []
        },
        {
          _id: '2',
          text: 'QA Engineer Position',
          likes: 3,
          comments: []
        }
      ];

      openingService.getOpenings.and.returnValue(of(mockOpenings));

      component.loadOpenings();

      expect(component.posts.length).toBe(2);
      expect(component.posts[0].text).toBe('Senior Developer Position');
      expect(component.posts[1].text).toBe('QA Engineer Position');
    });

    it('should initialize comment and edit fields for each opening', () => {
      localStorage.setItem('currentUser', JSON.stringify({ name: 'Vedant Kulkarni' }));
      const mockOpenings = [
        {
          _id: '1',
          text: 'Job Opening',
          likes: 5,
          comments: []
        }
      ];

      openingService.getOpenings.and.returnValue(of(mockOpenings));

      component.loadOpenings();

      expect(component.posts[0].newComment).toBe('');
      expect(component.posts[0].isEditing).toBe(false);
      expect(component.posts[0].editText).toBe('');
      expect(component.posts[0].isLiked).toBe(false);
      expect(component.posts[0].isLiking).toBe(false);
      expect(component.posts[0].authorName).toBe('Unknown User');
    });

    it('should keep the stored opening author instead of the logged-in user', () => {
      localStorage.setItem('currentUser', JSON.stringify({ name: 'Current Viewer' }));
      const mockOpenings = [
        {
          _id: '1',
          text: 'Job Opening',
          authorName: 'Original Poster',
          likes: 5,
          comments: []
        }
      ];

      openingService.getOpenings.and.returnValue(of(mockOpenings));

      component.loadOpenings();

      expect(component.posts[0].authorName).toBe('Original Poster');
    });

    it('should mark openings as liked when they were liked before', () => {
      localStorage.setItem('likedOpenings', JSON.stringify(['1']));
      const mockOpenings = [
        {
          _id: '1',
          text: 'Job Opening',
          likes: 5,
          comments: []
        }
      ];

      openingService.getOpenings.and.returnValue(of(mockOpenings));

      component.loadOpenings();

      expect(component.posts[0].isLiked).toBe(true);
    });

    it('should handle error when loading openings', () => {
      spyOn(console, 'error');
      openingService.getOpenings.and.returnValue(throwError(new Error('Network error')));

      component.loadOpenings();

      expect(console.error).toHaveBeenCalledWith('Failed to load openings', jasmine.any(Error));
    });
  });

  describe('onPostOpening', () => {
    it('should not post if text is empty and no file', () => {
      component.openingText = '   ';
      component.jobDescriptionFile = undefined;

      component.onPostOpening();

      expect(openingService.createOpening).not.toHaveBeenCalled();
    });

    it('should create opening with text only', () => {
      localStorage.setItem('currentUser', JSON.stringify({ name: 'Vedant Kulkarni' }));
      const mockResponse = {
        opening: {
          _id: '3',
          text: 'New job opening',
          likes: 0,
          comments: []
        }
      };

      openingService.createOpening.and.returnValue(of(mockResponse));

      component.openingText = 'New job opening';
      component.onPostOpening();

      expect(openingService.createOpening).toHaveBeenCalled();
      const formData = openingService.createOpening.calls.mostRecent().args[0] as FormData;
      expect(formData.get('authorName')).toBe('Vedant Kulkarni');
      expect(component.posts.length).toBe(1);
      expect(component.posts[0].text).toBe('New job opening');
      expect(component.posts[0].authorName).toBe('Vedant Kulkarni');
    });

    it('should use email prefix as opening author when name is missing', () => {
      localStorage.setItem('currentUser', JSON.stringify({ email: 'vedant@example.com' }));
      const mockResponse = {
        opening: {
          _id: '3',
          text: 'New job opening',
          likes: 0,
          comments: []
        }
      };

      openingService.createOpening.and.returnValue(of(mockResponse));

      component.openingText = 'New job opening';
      component.onPostOpening();

      const formData = openingService.createOpening.calls.mostRecent().args[0] as FormData;
      expect(formData.get('authorName')).toBe('vedant');
      expect(component.posts[0].authorName).toBe('vedant');
    });

    it('should create opening with job description file', () => {
      const mockFile = new File(['job description'], 'job.pdf');
      const mockResponse = {
        opening: {
          _id: '4',
          text: 'Developer Opening',
          likes: 0,
          comments: [],
          jobDescription: {
            fileName: 'job_123',
            originalName: 'job.pdf',
            url: '/uploads/job_123'
          }
        }
      };

      openingService.createOpening.and.returnValue(of(mockResponse));

      component.openingText = 'Developer Opening';
      component.jobDescriptionFile = mockFile;
      component.onPostOpening();

      expect(component.posts[0].jobDescription).toBeDefined();
    });

    it('should clear opening text after successful posting', () => {
      const mockResponse = {
        opening: {
          _id: '3',
          text: 'New opening',
          likes: 0,
          comments: []
        }
      };

      openingService.createOpening.and.returnValue(of(mockResponse));

      component.openingText = 'New opening';
      component.onPostOpening();

      expect(component.openingText).toBe('');
    });

    it('should clear job description name and file after posting', () => {
      const mockFile = new File(['job'], 'job.pdf');
      const mockResponse = {
        opening: {
          _id: '4',
          text: 'Opening',
          likes: 0,
          comments: []
        }
      };

      openingService.createOpening.and.returnValue(of(mockResponse));

      component.jobDescriptionFile = mockFile;
      component.jobDescriptionName = 'job.pdf';
      component.onPostOpening();

      expect(component.jobDescriptionName).toBe('');
      expect(component.jobDescriptionFile).toBeUndefined();
    });

    it('should set isPosting to false after successful posting', () => {
      const mockResponse = {
        opening: {
          _id: '3',
          text: 'Opening',
          likes: 0,
          comments: []
        }
      };

      openingService.createOpening.and.returnValue(of(mockResponse));

      component.openingText = 'Opening';
      component.onPostOpening();

      expect(component.isPosting).toBe(false);
    });

    it('should retain the draft and show an error when posting fails', () => {
      openingService.createOpening.and.returnValue(throwError(new Error('Creation failed')));
      spyOn(console, 'error');

      component.openingText = 'New opening';
      component.onPostOpening();

      expect(component.posts.length).toBe(0);
      expect(component.openingText).toBe('New opening');
      expect(component.postingError).toContain('Unable to post');
      expect(component.isPosting).toBe(false);
    });
  });

  describe('onJobDescriptionChange', () => {
    it('should update job description file and name', () => {
      const mockFile = new File(['job description'], 'job.pdf');
      const event = new Event('change');
      const input = document.createElement('input');
      input.type = 'file';
      Object.defineProperty(input, 'files', {
        value: [mockFile],
        writable: false
      });
      Object.defineProperty(event, 'target', { value: input, enumerable: true });

      component.onJobDescriptionChange(event);

      expect(component.jobDescriptionFile).toBe(mockFile);
      expect(component.jobDescriptionName).toBe('job.pdf');
    });

    it('should not update if no file selected', () => {
      const event = new Event('change');
      const input = document.createElement('input');
      input.type = 'file';
      Object.defineProperty(input, 'files', {
        value: [],
        writable: false
      });
      Object.defineProperty(event, 'target', { value: input, enumerable: true });

      component.onJobDescriptionChange(event);

      expect(component.jobDescriptionFile).toBeUndefined();
      expect(component.jobDescriptionName).toBe('');
    });
  });

  describe('addComment', () => {
    it('should add comment to opening', () => {
      const mockPost = createMockOpening({ newComment: 'Interested' });
      const mockResponse = {
        data: {
          comments: [{ text: 'Interested' }]
        }
      };

      openingService.addComment.and.returnValue(of(mockResponse));

      component.addComment(mockPost);

      expect(openingService.addComment).toHaveBeenCalledWith('1', 'Interested');
      expect(mockPost.newComment).toBe('');
    });

    it('should not add empty comment', () => {
      const mockPost = createMockOpening({ newComment: '   ' });

      component.addComment(mockPost);

      expect(openingService.addComment).not.toHaveBeenCalled();
    });

    it('should add comment locally on error', () => {
      spyOn(console, 'error');
      const mockPost = createMockOpening({ newComment: 'Comment' });

      openingService.addComment.and.returnValue(throwError(new Error('Failed')));

      component.addComment(mockPost);

      expect(mockPost.comments.length).toBe(1);
      expect(mockPost.comments[0].text).toBe('Comment');
    });

    it('should add comment locally if no post id', () => {
      const mockPost = createMockOpening({ id: undefined, newComment: 'Comment' });

      component.addComment(mockPost);

      expect(mockPost.comments.length).toBe(1);
      expect(mockPost.comments[0].text).toBe('Comment');
      expect(mockPost.newComment).toBe('');
    });
  });

  describe('likeOpening', () => {
    it('should like an opening', fakeAsync(() => {
      const mockPost = createMockOpening();
      const mockResponse = {
        data: {
          likes: 6
        }
      };

      openingService.likeOpening.and.returnValue(of(mockResponse));

      component.likeOpening(mockPost);
      tick();

      expect(mockPost.likes).toBe(6);
      expect(mockPost.isLiked).toBe(true);
      expect(mockPost.isLiking).toBe(false);
      expect(JSON.parse(localStorage.getItem('likedOpenings') || '[]')).toEqual(['1']);
    }));

    it('should unlike if already liked', () => {
      const mockPost = createMockOpening({ isLiked: true });
      const mockResponse = {
        data: {
          likes: 4
        }
      };

      openingService.unlikeOpening.and.returnValue(of(mockResponse));
      component.likeOpening(mockPost);

      expect(openingService.unlikeOpening).toHaveBeenCalledWith('1');
      expect(mockPost.isLiked).toBe(false);
      expect(mockPost.likes).toBe(4);
    });

    it('should not like if post has no id', () => {
      const mockPost = createMockOpening({ id: undefined });

      component.likeOpening(mockPost);

      expect(openingService.likeOpening).not.toHaveBeenCalled();
    });

    it('should not like while like request is in progress', () => {
      const mockPost = createMockOpening({ isLiking: true });

      component.likeOpening(mockPost);

      expect(openingService.likeOpening).not.toHaveBeenCalled();
      expect(mockPost.likes).toBe(5);
    });

    it('should revert like on error', fakeAsync(() => {
      spyOn(console, 'error');
      const mockPost = createMockOpening();

      openingService.likeOpening.and.returnValue(throwError(new Error('Failed')));

      component.likeOpening(mockPost);
      tick();

      expect(mockPost.isLiked).toBe(false);
      expect(mockPost.likes).toBe(5);
    }));
  });

  describe('shareOpening', () => {
    it('should share opening using navigator.share if available', () => {
      const mockPost = createMockOpening({ text: 'Job Opening' });
      spyOn(navigator, 'share').and.returnValue(Promise.resolve());

      component.shareOpening(mockPost);

      expect(navigator.share).toHaveBeenCalled();
    });

    it('should copy to clipboard if navigator.share not available', fakeAsync(() => {
      const mockPost = createMockOpening({ text: 'Job Opening' });
      const originalShare = navigator.share;
      (navigator as any).share = undefined;
      spyOn(navigator.clipboard, 'writeText').and.returnValue(Promise.resolve());
      spyOn(window, 'alert');

      component.shareOpening(mockPost);
      tick();

      expect(navigator.clipboard.writeText).toHaveBeenCalled();

      (navigator as any).share = originalShare;
    }));
  });

  describe('deletePost', () => {
    it('should delete an opening', () => {
      const mockPost1 = createMockOpening({ text: 'Opening 1' });
      const mockPost2 = createMockOpening({ id: '2', text: 'Opening 2' });
      component.posts = [mockPost1, mockPost2];

      openingService.deleteOpening.and.returnValue(of({}));

      component.deletePost(mockPost1);

      expect(openingService.deleteOpening).toHaveBeenCalledWith('1');
      expect(component.posts.length).toBe(1);
      expect(component.posts[0].id).toBe('2');
    });

    it('should restore posts on delete error', () => {
      const mockPost = createMockOpening();
      component.posts = [mockPost];

      openingService.deleteOpening.and.returnValue(throwError(new Error('Failed')));
      spyOn(console, 'error');

      component.deletePost(mockPost);

      expect(component.posts.length).toBe(1);
      expect(component.posts[0].id).toBe('1');
    });

    it('should not restore if error status is 404', () => {
      const mockPost = createMockOpening();
      component.posts = [mockPost];

      const error = new Error('Not found');
      (error as any).status = 404;
      openingService.deleteOpening.and.returnValue(throwError(error));

      component.deletePost(mockPost);

      expect(component.posts.length).toBe(0);
    });
  });

  describe('editPost and saveEdit', () => {
    it('should enable edit mode with current text', () => {
      const mockPost = createMockOpening({ isEditing: false });

      component.editPost(mockPost);

      expect(mockPost.isEditing).toBe(true);
      expect(mockPost.editText).toBe('Opening');
    });

    it('should save edited opening', () => {
      const mockPost = createMockOpening({
        isEditing: true,
        editText: 'Updated Opening'
      });
      const mockResponse = {
        data: {
          text: 'Updated Opening'
        }
      };

      openingService.updateOpening.and.returnValue(of(mockResponse));

      component.saveEdit(mockPost);

      expect(openingService.updateOpening).toHaveBeenCalledWith('1', 'Updated Opening');
      expect(mockPost.text).toBe('Updated Opening');
      expect(mockPost.isEditing).toBe(false);
    });

    it('should not save if edit text is empty', () => {
      const mockPost = createMockOpening({
        isEditing: true,
        editText: '   '
      });

      component.saveEdit(mockPost);

      expect(openingService.updateOpening).not.toHaveBeenCalled();
    });

    it('should cancel edit', () => {
      const mockPost = createMockOpening({
        isEditing: true,
        editText: 'Edited'
      });

      component.cancelEdit(mockPost);

      expect(mockPost.isEditing).toBe(false);
      expect(mockPost.editText).toBe('');
    });
  });

  describe('getCommentText', () => {
    it('should return comment text from object', () => {
      const comment = { text: 'This is a comment' };
      expect(component.getCommentText(comment)).toBe('This is a comment');
    });
  });
});
