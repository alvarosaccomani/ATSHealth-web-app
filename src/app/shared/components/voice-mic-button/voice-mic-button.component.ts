import {
  Component,
  NgZone,
  OnDestroy,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { ToastService } from '@services/toast.service';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: SpeechRecognitionResultLike;
  };
}

interface SpeechRecognitionErrorEventLike {
  error: string;
}

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionLike;

@Component({
  selector: 'app-voice-mic-button',
  standalone: true,
  imports: [],
  templateUrl: './voice-mic-button.component.html',
  styleUrl: './voice-mic-button.component.scss',
})
export class VoiceMicButtonComponent implements OnDestroy {
  private readonly ngZone = inject(NgZone);
  private readonly toast = inject(ToastService);

  readonly disabled = input<boolean>(false);
  readonly textDictated = output<string>();

  readonly isListening = signal<boolean>(false);
  readonly isSupported = signal<boolean>(false);

  private recognition: SpeechRecognitionLike | null = null;
  private speechRecognitionCtor: SpeechRecognitionConstructor | null = null;

  constructor() {
    if (typeof window !== 'undefined') {
      const win = window as unknown as Record<string, unknown>;
      const ctor = (win['SpeechRecognition'] ||
        win['webkitSpeechRecognition']) as
        | SpeechRecognitionConstructor
        | undefined;
      if (ctor) {
        this.speechRecognitionCtor = ctor;
        this.isSupported.set(true);
      }
    }
  }

  toggleListening(): void {
    if (!this.isSupported()) {
      this.toast.warning('Tu navegador no soporta dictado por voz.');
      return;
    }

    if (this.disabled()) {
      return;
    }

    if (this.isListening()) {
      this.stopRecognition();
      return;
    }

    if (!this.speechRecognitionCtor) {
      return;
    }

    const recognition = new this.speechRecognitionCtor();
    recognition.lang = 'es-AR';
    recognition.continuous = true;
    recognition.interimResults = false;

    recognition.onresult = (event: SpeechRecognitionEventLike) => {
      let transcript = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results[i];
        if (result && result.isFinal && result[0]) {
          transcript += result[0].transcript;
        }
      }
      const trimmed = transcript.trim();
      if (trimmed) {
        this.ngZone.run(() => this.textDictated.emit(trimmed));
      }
    };

    recognition.onerror = (event: SpeechRecognitionErrorEventLike) => {
      this.ngZone.run(() => {
        this.isListening.set(false);
        this.recognition = null;
        if (event.error === 'not-allowed') {
          this.toast.error('Permiso de micrófono denegado.');
        }
      });
    };

    recognition.onend = () => {
      this.ngZone.run(() => {
        this.isListening.set(false);
        this.recognition = null;
      });
    };

    this.recognition = recognition;
    recognition.start();
    this.isListening.set(true);
  }

  ngOnDestroy(): void {
    this.stopRecognition();
  }

  private stopRecognition(): void {
    if (this.recognition) {
      try {
        this.recognition.stop();
      } catch {
        // Ignore stop errors if recognition already ended
      }
      this.recognition = null;
    }
    this.isListening.set(false);
  }
}
