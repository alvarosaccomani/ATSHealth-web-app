import { Component, OnInit, effect, inject, signal } from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { PatientsService } from '@services/patients.service';
import { CompanyContextService } from '@services/company-context.service';
import { EncountersService } from '@services/encounters.service';
import { TemplatesService } from '@services/templates.service';
import { ToastService } from '@services/toast.service';
import { PatientInterface } from '@interfaces/patient';
import { EncounterInterface } from '@interfaces/encounter';
import { ResolvedEncounterLabels } from '@interfaces/dynamic-form';

@Component({
  selector: 'app-patients-list',
  standalone: true,
  imports: [CommonModule, DatePipe, RouterLink],
  templateUrl: './patients-list.component.html',
  styleUrl: './patients-list.component.scss',
})
export class PatientsListComponent implements OnInit {
  readonly patientsService = inject(PatientsService);
  readonly companyContext = inject(CompanyContextService);
  readonly encountersService = inject(EncountersService);
  readonly templatesService = inject(TemplatesService);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);

  readonly selectedPatientModal = signal<PatientInterface | null>(null);
  readonly patientHistory = signal<EncounterInterface[]>([]);
  readonly isLoadingHistory = signal<boolean>(false);

  readonly patients = this.patientsService.filteredPatients;
  readonly stats = this.patientsService.stats;
  readonly currentSearch = this.patientsService.searchTerm;
  readonly currentSexFilter = this.patientsService.sexFilter;
  readonly currentStatusFilter = this.patientsService.statusFilter;
  readonly isLoading = this.patientsService.isLoading;
  readonly errorMessage = this.patientsService.errorMessage;

  constructor() {
    // Reacciona automáticamente cada vez que el usuario cambia de clínica en la barra superior
    effect(() => {
      const activeCmp = this.companyContext.activeCompany();
      if (activeCmp?.cmp_uuid) {
        this.reload(activeCmp.cmp_uuid);
      }
    });
  }

  ngOnInit(): void {
    const activeCmp = this.companyContext.activeCompany();
    this.reload(activeCmp?.cmp_uuid);
  }

  reload(cmp_uuid?: string): void {
    const targetCmp = cmp_uuid || this.companyContext.activeCompany()?.cmp_uuid;
    this.patientsService.getPatients(targetCmp).subscribe();
    if (
      targetCmp &&
      (this.templatesService.templates().length === 0 ||
        this.templatesService.templates()[0]?.cmp_uuid !== targetCmp)
    ) {
      this.templatesService.getTemplates(targetCmp).subscribe({ error: () => {} });
    }
  }

  onSearchChange(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.patientsService.setSearchTerm(input.value);
  }

  clearSearch(): void {
    this.patientsService.setSearchTerm('');
  }

  setSexFilter(sex: string): void {
    this.patientsService.setSexFilter(sex);
  }

  setStatusFilter(status: string): void {
    this.patientsService.setStatusFilter(status);
  }

  calculateAge(birthdate: string): number {
    return this.patientsService.calculateAge(birthdate);
  }

  getInitials(firstName: string, lastName: string): string {
    const first = firstName ? firstName.charAt(0).toUpperCase() : '';
    const last = lastName ? lastName.charAt(0).toUpperCase() : '';
    return `${first}${last}`;
  }

  openRecord(patient: PatientInterface): void {
    this.encountersService.clearActiveEncounter();
    this.patientsService.selectPatient(patient);
    this.toast.success(
      `Historia Clínica (HC) cargada para ${patient.pat_firstname} ${patient.pat_lastname}`
    );
    this.router.navigate(['/admin/user/encounter', patient.pat_uuid]);
  }

  viewDetails(patient: PatientInterface): void {
    this.selectedPatientModal.set(patient);
    this.patientHistory.set([]);
    this.isLoadingHistory.set(true);

    const targetCmp = patient.cmp_uuid || this.companyContext.activeCompany()?.cmp_uuid || '';
    this.encountersService.getEncountersByPatient(patient.pat_uuid, targetCmp).subscribe({
      next: (res) => {
        this.isLoadingHistory.set(false);
        this.patientHistory.set(res?.data || []);
      },
      error: () => {
        this.isLoadingHistory.set(false);
        this.patientHistory.set([]);
      },
    });
  }

  getEncounterLabels(enc: EncounterInterface): ResolvedEncounterLabels {
    return this.templatesService.resolveTerminologyByUuid(enc.tpl_uuid);
  }

  openEncounter(patient: PatientInterface, encounter: EncounterInterface): void {
    this.patientsService.selectPatient(patient);
    this.encountersService.selectEncounter(encounter);
    this.closeDetails();
    const encLabels = this.getEncounterLabels(encounter);
    this.toast.info(
      `Cargando ${encLabels.treatmentSingular} #${encounter.enc_number} de ${patient.pat_firstname} ${patient.pat_lastname}`
    );
    this.router.navigate(['/admin/user/encounter', patient.pat_uuid]);
  }

  closeDetails(): void {
    this.selectedPatientModal.set(null);
    this.patientHistory.set([]);
  }

  toggleActive(patient: PatientInterface, event: Event): void {
    event.stopPropagation();
    const nextStatus = !patient.pat_active;
    this.patientsService.setPatientActive(patient.pat_uuid, nextStatus).subscribe({
      next: () => {
        this.toast.info(
          `Paciente ${patient.pat_firstname} ${patient.pat_lastname} marcado como ${
            nextStatus ? 'Activo' : 'Inactivo'
          }`
        );
      },
      error: () => {
        this.toast.error(
          `No se pudo actualizar el estado de ${patient.pat_firstname} ${patient.pat_lastname}`
        );
      },
    });
  }
}
