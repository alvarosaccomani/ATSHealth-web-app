import { ComponentFixture, TestBed } from '@angular/core/testing';
import { RolesMatrixComponent } from './roles-matrix.component';

describe('RolesMatrixComponent', () => {
  let component: RolesMatrixComponent;
  let fixture: ComponentFixture<RolesMatrixComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [RolesMatrixComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(RolesMatrixComponent);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
