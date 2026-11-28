import { Component, EventEmitter, Input, OnChanges, OnInit, Output, SimpleChanges } from '@angular/core';
import { Router, ActivatedRoute } from '@angular/router';
import { AppointmentService } from '../../services/appointment.service';
import { ToastrService } from 'ngx-toastr';
import { DoctorAddress } from '../../models/DoctorAddress.model';
import { CommonModule } from '@angular/common';
import { FormsModule, ReactiveFormsModule, FormGroup, FormControl, Validators } from '@angular/forms';
import { DoctorService } from '../../services/doctor.service';
import { LoadingComponent } from '../../shared/loading/loading.component';

@Component({
  selector: 'app-agendar-cita',
  templateUrl: './agendar-cita.component.html',
  styleUrls: ['./agendar-cita.component.scss'],
  imports: [
    CommonModule,
    ReactiveFormsModule,
    FormsModule,
    LoadingComponent
  ],
  standalone: true
})
export class AgendarCitaComponent implements OnInit, OnChanges {

  @Input() consultorio: any;
  @Input() doctorSelected: any;
  @Input() msm_success_value: boolean = false;
  @Output() msm_success = new EventEmitter<boolean>();

  public selectedValue!: string;

  valid_form_success: boolean = false;
  public text_validation: string = '';
  public text_success: string = '';

  // Variables para controlar estados de la vista Express
  cargando: boolean = false;
  visible: boolean = false;
  animandoCierre: boolean = false;
  loading: boolean = false;

  hours: any;
  hour: any;
  specialities: any;
  speciality_id: any;
  specilityie_id: any;
  date_appointment: any;
  speciality: any;


  // Modelos de datos del médico y cita
  DOCTORS: any = [];
  DOCTOR: any = [];
  DOCTOR_SELECTED: any;
  DOCTOR_Det_SELECTED: any;
  selecteDoc: boolean = false;
  specialityDoctor: any;
  selected_segment_hour: any;
  addresses?: DoctorAddress;
  segments: any;

  // 📦 COLECCIÓN MAESTRA PARA HORARIOS REALES (Provenientes del FlatMap de Laravel)
  public scheduleSelecteds: any[] = [];
  public cargandoAgenda: boolean = false;


  // Formulario Reactivo Express para Captura y Pre-Registro Silencioso
  public pasoActual: number = 1;
  public expressPatientForm!: FormGroup;

  public citaProcesadaExito: boolean = false;
  public urlWhatsAppFinal: string = '';
  public modalidad: 'presencial' | 'online' = 'presencial';
  public urlSalaTeleconsulta: string = '';


  constructor(
    public appointmentService: AppointmentService,
    public doctorService: DoctorService,
    public router: Router,
    public activatedRoute: ActivatedRoute,
    public toastr: ToastrService,
  ) { }

  ngOnInit(): void {
    window.scrollTo(0, 0); // [1]

    // 1. Inicialización pura del formulario reactivo para el Paso 2
    this.expressPatientForm = new FormGroup({
      nombre: new FormControl('', [Validators.required, Validators.minLength(2)]),
      apellido: new FormControl('', [Validators.required, Validators.minLength(2)]),
      n_doc: new FormControl('', [Validators.required, Validators.pattern('^[0-9]{5,10}\$')]),
      phone: new FormControl('', [Validators.required])
    });
    this.appointmentService.listConfig().subscribe((resp: any) => {
      this.hours = resp.hours; // 👈 El select del HTML intenta recorrer esta variable

    });

  }
  /**
   * 🔥 EL MOTOR REACTIVO: Captura el instante exacto en que 'consultorioSelected' 
   * deja de ser null en el padre y se llena con los datos del CRM.
   */
  ngOnChanges(changes: SimpleChanges): void {
    // Verificamos si la propiedad 'consultorio' sufrió un cambio y ya posee un valor real
    if (changes['consultorio'] && changes['consultorio'].currentValue) {
      const datosNuevos = changes['consultorio'].currentValue;

      // Evaluamos si ya contiene el user_id numérico de Laravel (ej: 9)
      if (datosNuevos && datosNuevos.user_id) {
        console.log(`📡 [ngOnChanges] ¡Llegó la data del CRM! Conectando a Laravel Core para el Médico ID: ${datosNuevos.user_id}`);
        this.DOCTOR_SELECTED = datosNuevos.user_id
        // Ejecutamos la consulta pasándole el ID en caliente de forma segura
        this.cargarAgendaRealDeLaravel();
        // this.filtroDoctor();
      } else {
        console.warn('⚠️ Se recibió el objeto consultorio del CRM, pero el campo user_id está ausente o vacío.');
      }
    }
  }

  get doctorAceptaOnline(): boolean {
    const doc = this.DOCTOR?.doctor || this.DOCTOR;
    return Boolean(Number(doc?.acepta_teleconsulta));
  }

  get precioTeleconsultaDoctor(): number {
    const doc = this.DOCTOR?.doctor || this.DOCTOR;
    return Number(doc?.precio_teleconsulta || 0);
  }

  get monedaDoctor(): string {
    const doc = this.DOCTOR?.doctor || this.DOCTOR;
    return doc?.moneda || this.consultorio?.moneda || 'USD';
  }

  /**
   * Consume de forma directa la función 'profile(\$id)' que programamos en tu Laravel
   * para rellenar la grilla del Paso 1 con los bloques legítimos de Supabase
   */
  cargarAgendaRealDeLaravel() {
    this.cargandoAgenda = true;

    this.doctorService.showDoctorProfile(this.DOCTOR_SELECTED).subscribe({
      next: (resp: any) => {
        this.DOCTOR = resp.doctor;
        this.cargandoAgenda = false;
        console.log(`🎉 Agenda del Core vinculada con éxito. ${this.scheduleSelecteds.length} segmentos horarios listos.`);
      },
      error: (err) => {
        console.error('❌ Error crítico al descargar el perfil de agenda desde Laravel:', err);
        this.cargandoAgenda = false;
        this.toastr.error('No se pudo sincronizar la agenda real del especialista.');
      }
    });
  }

  irAlPaso(paso: number) {
    this.text_validation = '';

    if (paso === 2) {
      // Validación estricta del Paso 1 antes de dejarlo avanzar
      if (!this.date_appointment || !this.selected_segment_hour) {
        this.text_validation = "Debes seleccionar la fecha y una hora válida para continuar.";
        this.toastr.warning(this.text_validation);
        return;
      }
    }

    this.pasoActual = paso;
  }

  getPrice() {
    this.appointmentService.showSpeciality(this.specilityie_id).subscribe((resp: any) => {
      this.speciality = resp;
    });
  }

  selecSegment(SEGMENT: any) {
    this.selected_segment_hour = SEGMENT;
  }

  filtroDoctor() {

    if (!this.date_appointment && !this.hour) {
      return;
    }
    
    const data = {
      date_appointment: this.date_appointment,
      hour: this.hour,
      speciality_id: this.DOCTOR.speciality.id
    }

    console.log(`📡 [Filtro Directo] Consultando con ID: ${this.DOCTOR_SELECTED}`);
    this.loading = true;

    this.appointmentService.lisFiterByDoctor(data, this.DOCTOR.id).subscribe({
      next: (resp: any) => {

        if (resp.message === 403 || !resp.doctor || resp.doctor.length === 0) {
          this.text_validation = resp.message_text;
          this.toastr.warning(this.text_validation);
          this.segments = [];
        } else {
          this.DOCTOR = resp.doctor;
          this.specialityDoctor = resp.doctor.speciality.id;

          // Extraemos todos los segmentos que devolvió el servidor para el día
          let todosLosSegmentos = [];
          if (resp.doctor && Array.isArray(resp.doctor.segments)) {
            todosLosSegmentos = resp.doctor.segments;
          } else if (Array.isArray(resp.doctor)) {
            todosLosSegmentos = resp.doctor;
          } else {
            todosLosSegmentos = resp.segments || [];
          }

          // 🔥 EL NUEVO COMPORTAMIENTO SECUENCIAL / NEUTRO:
          if (this.hour) {
            // Si el usuario ya eligió una hora (ej: "08", "09"), filtramos y mostramos sus bloques
            this.segments = todosLosSegmentos.filter((seg: any) => {
              return seg.hour_id == this.hour ||
                seg.doctor_schedule_hour_id == this.hour ||
                (seg.format_segment && seg.format_segment.hour_id == this.hour) ||
                (seg.format_segment && seg.format_segment.hour == this.hour);
            });
            // console.log(`🎯 [Grupo Filtrado] Mostrando solo el grupo de la hora: ${this.hour}. Total: ${this.segments.length}`);

            // Si eligió una hora pero ese bloque específico está full o vacío:
            if (this.segments.length === 0) {
              this.toastr.info('No hay turnos libres específicos para el rango horario seleccionado.');
            }
          } else {
            // 🚀 MODIFICACIÓN AQUÍ: Si "this.hour" está vacío (Seleccione...), 
            // dejamos la lista de segmentos limpia en espera de que elija una.
            this.segments = [];
            console.log('⚖️ [Estado Neutro] Esperando que el usuario elija una hora en el selector.');
          }
        }

        this.loading = false;
      },
      error: (err) => {
        console.error('❌ Error en la petición HTTP:', err);
        this.toastr.error('Ocurrió un error al consultar los turnos.');
        this.segments = [];
        this.loading = false;
      }
    });
  }





  // ⚡ GUARDADO EXPRESS: Registra en la central Klyntic y detona WhatsApp
  saveExpress() {
    this.text_validation = '';

    // 1. Validación inicial del formulario reactivo (Mantenemos tus validaciones de producción)
    if (this.expressPatientForm.invalid) {
      this.text_validation = "Por favor, completa correctamente todos tus datos personales.";
      this.toastr.warning(this.text_validation);
      return;
    }

    this.cargando = true;

    // 2. Capturamos los IDs y banderas del componente de forma segura usando tus objetos reales
    const clinicaIdFinal = this.consultorio?.id || this.consultorio?._id || '1';
    const esClinicaEnterprise = this.consultorio?.tipoClinica?.toLowerCase() === 'clinica';
    const specialityId = this.specialityDoctor;

    const docObj = this.DOCTOR?.doctor || this.DOCTOR;

    // Si eligió modalidad online y el doctor tiene precio_teleconsulta definido, usamos esa tarifa directa
    if (this.modalidad === 'online' && docObj?.precio_teleconsulta !== null && docObj?.precio_teleconsulta !== undefined) {
      const precioOnline = Number(docObj.precio_teleconsulta);
      const monedaOnline = this.monedaDoctor;
      this.enviarPayloadCita(clinicaIdFinal, precioOnline, monedaOnline);
      return;
    }

    if (esClinicaEnterprise) {
      console.log(`🏢 [saveExpress]: Modo Clínica. Consultando tarifa oficial para especialidad ID: ${specialityId}`);

      // 🚀 Usamos tu propia función para pedir la especialidad al appointmentService
      this.appointmentService.showSpeciality(specialityId).subscribe({
        next: (respConfig: any) => {
          // Mapeamos los precios según la respuesta de tu backend de Laravel
          const precioEspecialidadLaravel = respConfig?.price || 0;
          const monedaEspecialidadLaravel = respConfig?.moneda || 'USD';

          console.log(`✅ [showSpeciality]: Tarifa recuperada de Laravel: ${precioEspecialidadLaravel} ${monedaEspecialidadLaravel}`);

          // Ejecutamos el empaquetado y guardado real con la data asíncrona oficial
          this.enviarPayloadCita(clinicaIdFinal, precioEspecialidadLaravel, monedaEspecialidadLaravel);
        },
        error: (err) => {
          console.error('❌ Error consultando showSpeciality. Aplicando Fallback del doctor:', err);
          // Fallback seguro: Si el endpoint falla, usamos el precio inyectado en tu objeto DOCTOR
          const precioFallback = this.DOCTOR?.doctor?.precio_cita || 0;
          const monedaFallback = this.DOCTOR?.doctor?.moneda || this.consultorio?.moneda || 'USD';

          this.enviarPayloadCita(clinicaIdFinal, precioFallback, monedaFallback);
        }
      });
    } else {
      // 🩺 FLUJO CONSULTORIO: Usa directo el precio configurado por el médico independiente
      const precioParticular = this.DOCTOR?.doctor?.precio_cita || 0;
      const monedaParticular = this.DOCTOR?.doctor?.moneda || 'USD';

      console.log(`🩺 [saveExpress]: Modo Consultorio. Aplicando precio del médico: ${precioParticular}`);
      this.enviarPayloadCita(clinicaIdFinal, precioParticular, monedaParticular);
    }
  }

  /**
   * 📦 MÉTODO AUXILIAR INTERNO (Procesa el guardado real y detona tus servicios de producción)
   */
    private enviarPayloadCita(clinicaId: string, monto: number, moneda: string) {
    const dataExpress = {
      clinica_id: clinicaId,
      doctor_id: this.DOCTOR?.id || this.DOCTOR?.doctor?.id,
      amount: monto,
      moneda: moneda,
      modalidad: this.modalidad, // 👈 Enviamos 'presencial' o 'online'
      speciality_id: this.specialityDoctor,
      date_appointment: this.date_appointment,
      doctor_schedule_join_hour_id: this.selected_segment_hour.id,
      status_pay: 2,
      status: 1,

      nombre: this.expressPatientForm.get('nombre')?.value,
      apellido: this.expressPatientForm.get('apellido')?.value,
      n_doc: this.expressPatientForm.get('n_doc')?.value,
      phone: this.expressPatientForm.get('phone')?.value,
      email: `${this.expressPatientForm.get('n_doc')?.value}@klyntic.express`
    };

    this.appointmentService.storeAppointmentExpress(dataExpress).subscribe({
      next: (resp: any) => {
        this.toastr.success('¡Solicitud enviada a la central con éxito!');
        this.cargando = false;
        this.msm_success.emit(true);

        // Capturamos el ID de la cita creada por Laravel para armar el link de teleconsulta
        const citaCreada = resp?.appointment || resp?.cita || resp?.data;
        if (this.modalidad === 'online' && citaCreada?.id) {
          this.urlSalaTeleconsulta = `https://pconsultorio.klyntic.com/app/sala-teleconsulta/{citaCreada.id}`;
        } else {
          this.urlSalaTeleconsulta = '';
        }

        this.enviarNotificacionWhatsApp(dataExpress);
      },
      error: (err) => {
        this.cargando = false;
        this.toastr.error('Ocurrió un error al procesar la reserva en la central.');
      }
    });
  }




  private enviarNotificacionWhatsApp(data: any) {
    const etiquetaModalidad = data.modalidad === 'online' ? '📹 Consulta Online (Videollamada)' : '🏥 Consulta Presencial';
    const lineaEnlace = this.urlSalaTeleconsulta ? `\n🔗 *Sala Virtual:* ${this.urlSalaTeleconsulta}\n` : '';

    const textoPlano =
      `✨ *SOLICITUD DE CITA - KLYNTIC EXPRESS* ✨\n\n` +
      `👋 Hola, un saludo. Acabo de solicitar una cita médica desde el perfil web:\n\n` +
      `👤 *Paciente:* ${data.nombre} ${data.apellido}\n` +
      `🪪 *Cédula:* ${data.n_doc}\n` +
      `📞 *WhatsApp:* ${data.phone}\n` +
      `🩺 *Modalidad:* ${etiquetaModalidad}\n\n` +
      `🗓️ *Fecha Solicitada:* ${data.date_appointment}\n` +
      `⏰ *Estatus:* Pendiente por confirmación de disponibilidad\n` +
      lineaEnlace +
      `\n🚀 _Quedo atento a su respuesta para agendar formalmente._`;

    let numeroDestino = this.consultorio?.phone ? String(this.consultorio.phone).replace(/[^\d]/g, '') : '';
    if (!numeroDestino) return;

    this.urlWhatsAppFinal = `https://wa.me{numeroDestino}?text=${encodeURIComponent(textoPlano)}`;
    this.citaProcesadaExito = true;
  }


  cancel() {
    // 🚀 1. Forzamos el reset de los inputs de búsqueda
    this.date_appointment = null;
    this.hour = null;
    this.citaProcesadaExito = false;
    this.urlWhatsAppFinal = '';
    this.modalidad = 'presencial';
    this.urlSalaTeleconsulta = '';

    // 🛡️ 2. FIX: Vaciamos el arreglo de segmentos con [] para limpiar el *ngFor del HTML instantáneamente
    this.segments = [];

    // 3. Eliminamos cualquier selección activa del botón/tarjeta de hora
    this.selected_segment_hour = null;

    // 4. Limpiamos los segmentos que hayan quedado guardados dentro del objeto del doctor
    if (this.DOCTOR) {
      this.DOCTOR.segments = [];
      // Opcional: Si quieres deseleccionar por completo al doctor del flujo:
      // this.DOCTOR = null; 
    }
    this.DOCTOR_SELECTED = null; // Resetea el ID del médico seleccionado

    // 5. Limpiamos los textos de errores previos si los había
    this.text_validation = '';

    // 6. Reseteamos el formulario reactivo del Paso 2
    if (this.expressPatientForm) {
      this.expressPatientForm.reset();

      // Si usas FormControls específicos para la cita dentro del form, los forzamos aquí:
      // this.expressPatientForm.get('doctor_address_id')?.setValue(null);
    }

    // 7. Regresamos el asistente al primer paso obligatoriamente
    this.pasoActual = 1;

    console.log('🧹 [Reset Completo] Filtros, segmentos, formularios y pasos limpiados con éxito.');
  }


  abrirOffcanvas(idDeLaEspecialidad: string) {
    this.specilityie_id = idDeLaEspecialidad;
    this.visible = true;
    this.getPrice();
  }

  cerrarOffcanvas() {
    this.visible = false;
    this.animandoCierre = true;
    this.cancel();
    setTimeout(() => {
      this.animandoCierre = false;
      this.specilityie_id = '';
      this.speciality = null;
      this.DOCTORS = null;
      this.DOCTOR_Det_SELECTED = null;
      this.DOCTOR_SELECTED = null;
    }, 350);
  }
}
