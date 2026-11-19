import { TestBed } from '@angular/core/testing';
import { PreSignAuditService } from './pre-sign-audit.service';

describe('PreSignAuditService', () => {
  let service: PreSignAuditService;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(PreSignAuditService);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
