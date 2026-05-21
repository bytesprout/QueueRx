import {
  registerPatient,
  listPatients,
  findPatientByUhid,
  checkInPatient,
  createAppointment,
  updateAppointmentStatus,
  clearPatientStore,
  generateUhid,
} from '../src/modules/patient/patient.service';
import { clearTokenStore } from '../src/modules/queue/queue.service';
import { resetTokenCounters } from '../src/core/queue/token-number';

const tenantId = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
const hospitalId = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb';

describe('patient management', () => {
  beforeEach(() => {
    clearPatientStore();
    clearTokenStore();
    resetTokenCounters();
  });

  // ── UHID generation ────────────────────────────────────────────────────────

  it('generates sequential UHIDs per hospital code', () => {
    const id1 = generateUhid('GH');
    const id2 = generateUhid('GH');
    expect(id1).toMatch(/^GH-\d{4}-000001$/);
    expect(id2).toMatch(/^GH-\d{4}-000002$/);
  });

  it('generates separate sequences for different hospital codes', () => {
    const id1 = generateUhid('HOSP1');
    const id2 = generateUhid('HOSP2');
    expect(id1).toContain('HOSP1');
    expect(id2).toContain('HOSP2');
    expect(id1.split('-')[2]).toBe(id2.split('-')[2]); // both sequence 1
  });

  // ── Patient registration ───────────────────────────────────────────────────

  it('registers a patient with UHID', () => {
    const p = registerPatient({ tenantId, hospitalId, firstName: 'Alice', hospitalCode: 'TEST' });
    expect(p.uhid).toMatch(/^TEST-\d{4}-\d{6}$/);
    expect(p.firstName).toBe('Alice');
    expect(p.tenantId).toBe(tenantId);
  });

  it('finds patient by UHID', () => {
    const p = registerPatient({ tenantId, hospitalId, firstName: 'Bob', hospitalCode: 'T' });
    const found = findPatientByUhid(p.uhid, tenantId);
    expect(found.id).toBe(p.id);
  });

  it('throws when UHID not found', () => {
    expect(() => findPatientByUhid('INVALID-UHID', tenantId)).toThrow('not found');
  });

  it('searches patients by name', () => {
    registerPatient({ tenantId, hospitalId, firstName: 'Charlie', lastName: 'Brown' });
    registerPatient({ tenantId, hospitalId, firstName: 'Diana', lastName: 'Prince' });
    const results = listPatients(tenantId, hospitalId, 'charlie');
    expect(results).toHaveLength(1);
    expect(results[0].firstName).toBe('Charlie');
  });

  // ── QR check-in ───────────────────────────────────────────────────────────

  it('check-in creates a token linked to the patient', () => {
    const p = registerPatient({ tenantId, hospitalId, firstName: 'Eve' });
    const { patient, token } = checkInPatient({ uhid: p.uhid, tenantId, hospitalId });
    expect(patient.id).toBe(p.id);
    expect(token.patientId).toBe(p.id);
    expect(token.state).toBe('REGISTERED');
  });

  it('check-in with priority sets token priority', () => {
    const p = registerPatient({ tenantId, hospitalId, firstName: 'Critical' });
    const { token } = checkInPatient({ uhid: p.uhid, tenantId, hospitalId, priority: 'EMERGENCY' });
    expect(token.priority).toBe('EMERGENCY');
  });

  // ── Appointments ───────────────────────────────────────────────────────────

  it('creates appointment for an existing patient', () => {
    const p = registerPatient({ tenantId, hospitalId, firstName: 'Frank' });
    const appt = createAppointment({
      tenantId,
      hospitalId,
      patientId: p.id,
      scheduledAt: new Date('2026-06-01T09:00:00Z'),
      type: 'SCHEDULED',
    });
    expect(appt.patientId).toBe(p.id);
    expect(appt.status).toBe('SCHEDULED');
    expect(appt.type).toBe('SCHEDULED');
  });

  it('throws when creating appointment for unknown patient', () => {
    expect(() =>
      createAppointment({
        tenantId,
        hospitalId,
        patientId: 'nonexistent',
        scheduledAt: new Date(),
        type: 'WALK_IN',
      }),
    ).toThrow('Patient not found');
  });

  it('transitions appointment status correctly', () => {
    const p = registerPatient({ tenantId, hospitalId, firstName: 'Grace' });
    const appt = createAppointment({ tenantId, hospitalId, patientId: p.id, scheduledAt: new Date(), type: 'WALK_IN' });
    const checked = updateAppointmentStatus(appt.id, tenantId, 'CHECKED_IN');
    expect(checked.status).toBe('CHECKED_IN');
  });

  it('rejects invalid appointment status transition', () => {
    const p = registerPatient({ tenantId, hospitalId, firstName: 'Hank' });
    const appt = createAppointment({ tenantId, hospitalId, patientId: p.id, scheduledAt: new Date(), type: 'WALK_IN' });
    expect(() => updateAppointmentStatus(appt.id, tenantId, 'COMPLETED')).toThrow('Cannot transition');
  });
});

