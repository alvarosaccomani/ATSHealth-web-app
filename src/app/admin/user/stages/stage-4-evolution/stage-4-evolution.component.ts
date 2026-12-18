import {
  AfterViewInit,
  Component,
  ElementRef,
  OnDestroy,
  computed,
  effect,
  input,
  output,
  signal,
  viewChild,
  viewChildren,
} from '@angular/core';
import {
  BiofeedbackEmgEntry,
  BiofeedbackInterfaceConfig,
  EncounterStageContract,
  EvolutionFormData,
} from '@interfaces/encounter';

declare const Chart: any;

@Component({
  selector: 'app-stage-4-evolution',
  imports: [],
  templateUrl: './stage-4-evolution.component.html',
  styleUrl: './stage-4-evolution.component.scss',
})
export class Stage4EvolutionComponent
  implements AfterViewInit, OnDestroy, EncounterStageContract<EvolutionFormData>
{
  readonly isReadonly = input<boolean>(false);
  readonly emgInterfaces = input<BiofeedbackInterfaceConfig[]>([]);
  readonly interfacesWithEmg = computed<BiofeedbackInterfaceConfig[]>(() =>
    this.emgInterfaces().filter((iface) => (iface.emgEntries?.length ?? 0) > 0),
  );
  readonly prevStage = output<number>();
  readonly nextStage = output<number>();

  // Canvas references
  readonly radarCanvas = viewChild<ElementRef<HTMLCanvasElement>>('radarCanvas');
  readonly evolutionCanvas = viewChild<ElementRef<HTMLCanvasElement>>('evolutionCanvas');
  readonly emgChartCanvases = viewChildren<ElementRef<HTMLCanvasElement>>('emgChartCanvas');

  // Chart instances
  private perfectChart: any = null;
  private evolutionChart: any = null;
  private emgCharts: any[] = [];
  private emgRenderTimer: ReturnType<typeof setTimeout> | null = null;

  constructor() {
    effect(() => {
      const ifaces = this.interfacesWithEmg();
      const canvases = this.emgChartCanvases();
      if (this.emgRenderTimer !== null) {
        clearTimeout(this.emgRenderTimer);
        this.emgRenderTimer = null;
      }
      if (ifaces.length > 0 && canvases.length > 0) {
        this.emgRenderTimer = setTimeout(() => {
          this.emgRenderTimer = null;
          this.renderEmgCharts();
        }, 0);
      } else {
        this.destroyEmgCharts();
      }
    });
  }

  // Completion status & evolution metadata
  readonly isCompleted = signal<boolean>(false);
  readonly evolutionDate = signal<string>('');

  // SOAP Evolution Notes & PGI-I
  readonly soapSubjective = signal<string>('');
  readonly soapObjective = signal<string>('');
  readonly soapAnalysis = signal<string>('');
  readonly soapPlan = signal<string>('');
  readonly pgiImprovement = signal<string>('');

  ngAfterViewInit(): void {
    setTimeout(() => {
      this.initCharts();
    }, 50);
  }

  ngOnDestroy(): void {
    if (this.emgRenderTimer !== null) {
      clearTimeout(this.emgRenderTimer);
      this.emgRenderTimer = null;
    }
    if (this.perfectChart) {
      this.perfectChart.destroy();
    }
    if (this.evolutionChart) {
      this.evolutionChart.destroy();
    }
    this.destroyEmgCharts();
  }

  private destroyEmgCharts(): void {
    for (const chart of this.emgCharts) {
      chart.destroy();
    }
    this.emgCharts = [];
  }

  private renderEmgCharts(): void {
    if (typeof Chart === 'undefined') return;
    this.destroyEmgCharts();

    const canvases = this.emgChartCanvases();
    const ifaces = this.interfacesWithEmg();
    const count = Math.min(canvases.length, ifaces.length);
    if (count === 0) return;

    const isDarkMode =
      typeof document !== 'undefined' &&
      document.documentElement.classList.contains('dark');
    const gridColor = isDarkMode ? 'rgba(255, 255, 255, 0.1)' : 'rgba(0, 0, 0, 0.08)';
    const textColor = isDarkMode ? '#cbd5e1' : '#64748b';

    for (let i = 0; i < count; i++) {
      const ctx = canvases[i].nativeElement.getContext('2d');
      if (!ctx) continue;

      const entries: BiofeedbackEmgEntry[] = ifaces[i].emgEntries || [];
      const labels = entries.map((e) => e.sessionLabel || e.date);

      const chart = new Chart(ctx, {
        type: 'line',
        data: {
          labels,
          datasets: [
            {
              label: 'Pre-rest (µV)',
              data: entries.map((e) => e.preRest),
              borderColor: '#64748b',
              backgroundColor: '#64748b',
              tension: 0.25,
              spanGaps: true,
            },
            {
              label: 'Fast MAX (µV)',
              data: entries.map((e) => e.fastMax),
              borderColor: '#ef4444',
              backgroundColor: '#ef4444',
              tension: 0.25,
              spanGaps: true,
            },
            {
              label: 'Slow ARG (µV)',
              data: entries.map((e) => e.slowArg),
              borderColor: '#3b82f6',
              backgroundColor: '#3b82f6',
              tension: 0.25,
              spanGaps: true,
            },
            {
              label: 'Stamina (µV)',
              data: entries.map((e) => e.stamina),
              borderColor: '#10b981',
              backgroundColor: '#10b981',
              tension: 0.25,
              spanGaps: true,
            },
            {
              label: 'After (µV)',
              data: entries.map((e) => e.afterRest),
              borderColor: '#a855f7',
              backgroundColor: '#a855f7',
              tension: 0.25,
              spanGaps: true,
            },
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          scales: {
            x: {
              ticks: { color: textColor },
              grid: { color: gridColor },
            },
            y: {
              ticks: { color: textColor },
              grid: { color: gridColor },
              beginAtZero: true,
            },
          },
          plugins: {
            legend: {
              labels: { color: textColor, boxWidth: 12 },
            },
          },
        },
      });
      this.emgCharts.push(chart);
    }
  }

  private initCharts(): void {
    if (typeof Chart === 'undefined') return;

    const isDarkMode =
      typeof document !== 'undefined' &&
      document.documentElement.classList.contains('dark');
    const gridColor = isDarkMode ? 'rgba(255, 255, 255, 0.1)' : 'rgba(0, 0, 0, 0.08)';
    const textColor = isDarkMode ? '#cbd5e1' : '#64748b';

    // 1. PERFECT Radar
    const radarElem = this.radarCanvas()?.nativeElement;
    if (radarElem) {
      const rCtx = radarElem.getContext('2d');
      if (this.perfectChart) this.perfectChart.destroy();
      this.perfectChart = new Chart(rCtx, {
        type: 'radar',
        data: {
          labels: [
            'Power (Oxford 0-5)',
            'Endurance (seg / 10)',
            'Repetitions (cant)',
            'Fast (cant / 10)',
          ],
          datasets: [
            {
              label: 'Referencia inicial',
              data: [0, 0, 0, 0],
              fill: true,
              backgroundColor: 'rgba(244, 63, 94, 0.2)',
              borderColor: '#f43f5e',
              pointBackgroundColor: '#f43f5e',
              pointBorderColor: '#fff',
              borderWidth: 2,
            },
            {
              label: 'Control actual',
              data: [0, 0, 0, 0],
              fill: true,
              backgroundColor: 'rgba(20, 184, 166, 0.25)',
              borderColor: '#14b8a6',
              pointBackgroundColor: '#14b8a6',
              pointBorderColor: '#fff',
              borderWidth: 2,
            },
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          scales: {
            r: {
              angleLines: { color: gridColor },
              grid: { color: gridColor },
              pointLabels: {
                color: textColor,
                font: { size: 10, weight: '600' },
              },
              suggestedMin: 0,
              suggestedMax: 10,
              ticks: { display: false, stepSize: 2 },
            },
          },
          plugins: {
            legend: {
              position: 'bottom',
              labels: {
                color: textColor,
                boxWidth: 12,
                font: { size: 11, weight: 'bold' },
              },
            },
          },
        },
      });
    }

    // 2. ICIQ-UI SF Trend Line
    const evolElem = this.evolutionCanvas()?.nativeElement;
    if (evolElem) {
      const eCtx = evolElem.getContext('2d');
      if (this.evolutionChart) this.evolutionChart.destroy();
      this.evolutionChart = new Chart(eCtx, {
        type: 'line',
        data: {
          labels: ['Inicial', 'Control'],
          datasets: [
            {
              label: 'Puntaje ICIQ-UI SF (0-21)',
              data: [0, 0],
              borderColor: '#0d9488',
              backgroundColor: 'rgba(13, 148, 136, 0.15)',
              tension: 0.35,
              fill: true,
              borderWidth: 2.5,
              pointBackgroundColor: '#0d9488',
              pointRadius: 4,
              pointHoverRadius: 6,
            },
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          scales: {
            y: {
              min: 0,
              max: 21,
              grid: { color: gridColor },
              ticks: { color: textColor, stepSize: 5 },
            },
            x: {
              grid: { display: false },
              ticks: { color: textColor, font: { size: 10 } },
            },
          },
          plugins: {
            legend: { display: false },
          },
        },
      });
    }
  }

  goToPrev(): void {
    this.prevStage.emit(3);
  }

  continueToStage5(): void {
    this.nextStage.emit(5);
  }

  reset(): void {
    this.soapSubjective.set('');
    this.soapObjective.set('');
    this.soapAnalysis.set('');
    this.soapPlan.set('');
    this.pgiImprovement.set('');
    this.isCompleted.set(false);
    this.evolutionDate.set('');
  }

  getData(): EvolutionFormData {
    return {
      soap: {
        subjective: this.soapSubjective(),
        objective: this.soapObjective(),
        analysis: this.soapAnalysis(),
        plan: this.soapPlan(),
        pgiImprovement: this.pgiImprovement(),
      },
      isCompleted: this.isCompleted(),
      evolutionDate: this.evolutionDate() || new Date().toISOString(),
    };
  }

  hydrateData(data: Partial<EvolutionFormData> | Record<string, any> | null | undefined): void {
    this.reset();
    if (!data) return;

    const record = data as Record<string, any>;
    const soap = record['soap'] as Record<string, any> | undefined;
    if (soap && typeof soap === 'object') {
      if (typeof soap['subjective'] === 'string') this.soapSubjective.set(soap['subjective']);
      if (typeof soap['objective'] === 'string') this.soapObjective.set(soap['objective']);
      if (typeof soap['analysis'] === 'string') this.soapAnalysis.set(soap['analysis']);
      if (typeof soap['plan'] === 'string') this.soapPlan.set(soap['plan']);
      if (typeof soap['pgiImprovement'] === 'string') {
        this.pgiImprovement.set(soap['pgiImprovement']);
      }
    }
    if (typeof record['isCompleted'] === 'boolean') {
      this.isCompleted.set(record['isCompleted']);
    }
    if (typeof record['evolutionDate'] === 'string') {
      this.evolutionDate.set(record['evolutionDate']);
    }
  }
}
