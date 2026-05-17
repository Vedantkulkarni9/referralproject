import { TestBed } from '@angular/core/testing';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { OpeningPostService } from './opening-post.service';

describe('OpeningPostService', () => {
  let service: OpeningPostService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [HttpClientTestingModule],
      providers: [OpeningPostService]
    });
    service = TestBed.inject(OpeningPostService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  describe('getOpenings', () => {
    it('should fetch openings from API', () => {
      const mockOpenings = [
        {
          _id: '1',
          text: 'Senior Developer position',
          likes: 10,
          comments: []
        },
        {
          _id: '2',
          text: 'QA Engineer position',
          likes: 5,
          comments: []
        }
      ];

      service.getOpenings().subscribe((response) => {
        expect(response).toEqual(mockOpenings);
      });

      const req = httpMock.expectOne('http://localhost:3000/api/openings');
      expect(req.request.method).toBe('GET');
      req.flush(mockOpenings);
    });

    it('should handle error when fetching openings', () => {
      service.getOpenings().subscribe(
        () => fail('should have failed'),
        (error) => {
          expect(error.status).toBe(500);
        }
      );

      const req = httpMock.expectOne('http://localhost:3000/api/openings');
      req.flush('Server error', { status: 500, statusText: 'Internal Server Error' });
    });
  });

  describe('createOpening', () => {
    it('should create an opening with text only', () => {
      const formData = new FormData();
      formData.append('text', 'New job opening');

      const mockResponse = {
        opening: {
          _id: '3',
          text: 'New job opening',
          likes: 0,
          comments: []
        }
      };

      service.createOpening(formData).subscribe((response) => {
        expect(response.opening._id).toBe('3');
        expect(response.opening.text).toBe('New job opening');
      });

      const req = httpMock.expectOne('http://localhost:3000/api/openings');
      expect(req.request.method).toBe('POST');
      req.flush(mockResponse);
    });

    it('should create an opening with job description file', () => {
      const formData = new FormData();
      formData.append('text', 'Developer opening');
      const file = new File(['job description'], 'job.pdf', { type: 'application/pdf' });
      formData.append('jobDescription', file);

      const mockResponse = {
        opening: {
          _id: '4',
          text: 'Developer opening',
          likes: 0,
          comments: [],
          jobDescription: {
            fileName: 'job_123',
            originalName: 'job.pdf',
            url: '/uploads/job_123'
          }
        }
      };

      service.createOpening(formData).subscribe((response) => {
        expect(response.opening.jobDescription).toBeDefined();
      });

      const req = httpMock.expectOne('http://localhost:3000/api/openings');
      expect(req.request.method).toBe('POST');
      req.flush(mockResponse);
    });

    it('should handle error when creating opening', () => {
      const formData = new FormData();

      service.createOpening(formData).subscribe(
        () => fail('should have failed'),
        (error) => {
          expect(error.status).toBe(400);
        }
      );

      const req = httpMock.expectOne('http://localhost:3000/api/openings');
      req.flush({ error: 'Invalid data' }, { status: 400, statusText: 'Bad Request' });
    });
  });

  describe('likeOpening', () => {
    it('should like an opening', () => {
      const openingId = '1';
      const mockResponse = {
        data: {
          _id: '1',
          likes: 11
        }
      };

      service.likeOpening(openingId).subscribe((response) => {
        expect(response.data.likes).toBe(11);
      });

      const req = httpMock.expectOne('http://localhost:3000/api/openings/1/like');
      expect(req.request.method).toBe('POST');
      req.flush(mockResponse);
    });

    it('should handle error when liking opening', () => {
      const openingId = 'invalid';

      service.likeOpening(openingId).subscribe(
        () => fail('should have failed'),
        (error) => {
          expect(error.status).toBe(404);
        }
      );

      const req = httpMock.expectOne('http://localhost:3000/api/openings/invalid/like');
      req.flush({ error: 'Opening not found' }, { status: 404, statusText: 'Not Found' });
    });
  });

  describe('addComment', () => {
    it('should add comment to opening', () => {
      const openingId = '1';
      const comment = 'Interested in this position';
      const mockResponse = {
        data: {
          _id: '1',
          comments: [{ text: 'Interested in this position' }]
        }
      };

      service.addComment(openingId, comment).subscribe((response) => {
        expect(response.data.comments.length).toBe(1);
        expect(response.data.comments[0].text).toBe('Interested in this position');
      });

      const req = httpMock.expectOne('http://localhost:3000/api/openings/1/comments');
      expect(req.request.method).toBe('POST');
      expect(req.request.body).toEqual({ comment });
      req.flush(mockResponse);
    });

    it('should handle error when adding comment', () => {
      const openingId = 'invalid';
      const comment = 'Comment';

      service.addComment(openingId, comment).subscribe(
        () => fail('should have failed'),
        (error) => {
          expect(error.status).toBe(404);
        }
      );

      const req = httpMock.expectOne('http://localhost:3000/api/openings/invalid/comments');
      req.flush({ error: 'Opening not found' }, { status: 404, statusText: 'Not Found' });
    });
  });

  describe('deleteOpening', () => {
    it('should delete an opening', () => {
      const openingId = '1';
      const mockResponse = { message: 'Opening deleted successfully' };

      service.deleteOpening(openingId).subscribe((response) => {
        expect(response.message).toBe('Opening deleted successfully');
      });

      const req = httpMock.expectOne('http://localhost:3000/api/openings/1');
      expect(req.request.method).toBe('DELETE');
      req.flush(mockResponse);
    });

    it('should handle error when deleting opening', () => {
      const openingId = 'invalid';

      service.deleteOpening(openingId).subscribe(
        () => fail('should have failed'),
        (error) => {
          expect(error.status).toBe(404);
        }
      );

      const req = httpMock.expectOne('http://localhost:3000/api/openings/invalid');
      req.flush({ error: 'Opening not found' }, { status: 404, statusText: 'Not Found' });
    });
  });

  describe('updateOpening', () => {
    it('should update opening text', () => {
      const openingId = '1';
      const newText = 'Updated job opening';
      const mockResponse = {
        data: {
          _id: '1',
          text: 'Updated job opening',
          likes: 10,
          comments: []
        }
      };

      service.updateOpening(openingId, newText).subscribe((response) => {
        expect(response.data.text).toBe('Updated job opening');
      });

      const req = httpMock.expectOne('http://localhost:3000/api/openings/1');
      expect(req.request.method).toBe('PUT');
      expect(req.request.body).toEqual({ text: newText });
      req.flush(mockResponse);
    });

    it('should handle error when updating opening', () => {
      const openingId = 'invalid';
      const newText = 'Text';

      service.updateOpening(openingId, newText).subscribe(
        () => fail('should have failed'),
        (error) => {
          expect(error.status).toBe(404);
        }
      );

      const req = httpMock.expectOne('http://localhost:3000/api/openings/invalid');
      req.flush({ error: 'Opening not found' }, { status: 404, statusText: 'Not Found' });
    });
  });
});
