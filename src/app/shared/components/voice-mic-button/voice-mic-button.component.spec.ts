import { ComponentFixture, TestBed } from '@angular/core/testing';
import { VoiceMicButtonComponent } from './voice-mic-button.component';

describe('VoiceMicButtonComponent', () => {
  let component: VoiceMicButtonComponent;
  let fixture: ComponentFixture<VoiceMicButtonComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [VoiceMicButtonComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(VoiceMicButtonComponent);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
