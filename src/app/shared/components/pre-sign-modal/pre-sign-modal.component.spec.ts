import { ComponentFixture, TestBed } from '@angular/core/testing';
import { PreSignModalComponent } from './pre-sign-modal.component';

describe('PreSignModalComponent', () => {
  let component: PreSignModalComponent;
  let fixture: ComponentFixture<PreSignModalComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PreSignModalComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(PreSignModalComponent);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
