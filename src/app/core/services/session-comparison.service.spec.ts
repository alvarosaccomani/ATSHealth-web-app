import { TestBed } from '@angular/core/testing';
import { SessionComparisonService } from './session-comparison.service';

describe('SessionComparisonService', () => {
  let service: SessionComparisonService;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(SessionComparisonService);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
