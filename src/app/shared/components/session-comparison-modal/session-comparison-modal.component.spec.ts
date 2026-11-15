import { ComponentFixture, TestBed } from '@angular/core/testing';
import { SessionComparisonModalComponent } from './session-comparison-modal.component';

describe('SessionComparisonModalComponent', () => {
  let component: SessionComparisonModalComponent;
  let fixture: ComponentFixture<SessionComparisonModalComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SessionComparisonModalComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(SessionComparisonModalComponent);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
