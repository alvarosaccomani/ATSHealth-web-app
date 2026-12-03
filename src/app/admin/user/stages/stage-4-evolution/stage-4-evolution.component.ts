import {
  AfterViewInit,
  Component,
  ElementRef,
  OnDestroy,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { EncounterStageContract, EvolutionFormData } from '@interfaces/encounter';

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
  readonly prevStage = output<number>();
  readonly completeConsultation = output<void>();

  // Canvas references
  readonly radarCanvas = viewChild<ElementRef<HTMLCanvasElement>>('radarCanvas');
  readonly evolutionCanvas = viewChild<ElementRef<HTMLCanvasElement>>('evolutionCanvas');

  // Chart instances
  private perfectChart: any = null;
  private evolutionChart: any = null;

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
    if (this.perfectChart) {
      this.perfectChart.destroy();
    }
    if (this.evolutionChart) {
      this.evolutionChart.destroy();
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

  finishConsultation(): void {
    this.completeConsultation.emit();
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
