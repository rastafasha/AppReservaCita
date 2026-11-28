export class Appointment {
        id: number;
        doctor_id: number;
        patient_id: number;
        date_appointment: Date;
        speciality_id: number;
        doctor_schedule_join_hour_id: string;
        user_id: number;
        amount: number;
        status_pay: number;
        deuda: number;
        status: number;
        laboratory: number;
        date_attention: Date;
        cron_state: number;
        confimation: string;
        modalidad: string;
        teleconsulta_link: string;
}