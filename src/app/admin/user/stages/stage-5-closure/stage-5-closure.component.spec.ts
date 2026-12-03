import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Stage5ClosureComponent } from './stage-5-closure.component';

describe('Stage5ClosureComponent', () => {
  let component: Stage5ClosureComponent;
  let fixture: ComponentFixture<Stage5ClosureComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Stage5ClosureComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(Stage5ClosureComponent);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
