import { Injectable, isDevMode, signal } from '@angular/core';

@Injectable({
  providedIn: 'root',
})
export class PwaUpdateService {
  readonly updateAvailable = signal(false);
  private waitingWorker: ServiceWorker | null = null;
  private refreshing = false;

  init(): void {
    if (isDevMode() || !('serviceWorker' in navigator)) {
      return;
    }

    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (this.refreshing) return;
      this.refreshing = true;
      window.location.reload();
    });

    navigator.serviceWorker
      .register('/sw.js')
      .then((registration) => {
        if (registration.waiting) {
          this.waitingWorker = registration.waiting;
          this.updateAvailable.set(true);
        }

        registration.addEventListener('updatefound', () => {
          const newWorker = registration.installing;
          if (!newWorker) return;

          newWorker.addEventListener('statechange', () => {
            if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
              this.waitingWorker = newWorker;
              this.updateAvailable.set(true);
            }
          });
        });

        document.addEventListener('visibilitychange', () => {
          if (document.visibilityState === 'visible') {
            registration.update().catch(() => {});
          }
        });
      })
      .catch((err) => {
        console.error('Service Worker registration failed:', err);
      });
  }

  applyUpdate(): void {
    const confirmed = window.confirm(
      'Se va a recargar la página para aplicar la nueva versión. ¿Deseas continuar?'
    );
    if (!confirmed) return;

    if (this.waitingWorker) {
      this.waitingWorker.postMessage({ type: 'SKIP_WAITING' });
    } else {
      window.location.reload();
    }
  }

  dismiss(): void {
    this.updateAvailable.set(false);
  }
}
