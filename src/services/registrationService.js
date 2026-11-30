import { RegistrationModel } from '../models/registrationModel.js';
import { EventModel } from '../models/eventModel.js';
import { MsmeModel } from '../models/msmeModel.js';
import {
  ROLES,
  REGISTRATION_STATUSES,
  REGISTRATION_STATUS_VALUES
} from '../utils/enum.js';
import { createHttpError } from '../utils/httpError.js';

async function resolveMsme({ msmeId, actor }) {
  // 1. Jika msmeId diberikan eksplisit, coba cari berdasarkan ID UMKM
  if (msmeId) {
    const byId = await MsmeModel.findById(msmeId).catch(() => null);
    if (byId) return byId;
  }

  // 2. Cari otomatis berdasarkan profile_id dari user yang sedang login (actor.id)
  const profileId = actor?.id ?? msmeId;
  if (!profileId) return null;

  if (typeof MsmeModel.findByProfileId === 'function') {
    const byProfile = await MsmeModel.findByProfileId(profileId).catch(() => null);
    if (byProfile) return byProfile;
  }

  if (typeof MsmeModel.findAll === 'function') {
    const list = await MsmeModel.findAll().catch(() => []);
    const items = Array.isArray(list) ? list : (list?.data ?? []);
    const matched = items.find(
      (item) => item.profile_id === profileId || item.id === profileId
    );
    if (matched) return matched;
  }

  return null;
}

export const RegistrationService = {
  async resolveMsmeId({ msmeId, actor }) {
    const msme = await resolveMsme({ msmeId, actor });
    return msme?.id ?? null;
  },

  // Detail registrasi: Admin, UMKM pendaftar, atau EO pemilik event
  async getDetail({ registrationId, actor }) {
    const registration = await RegistrationModel.findById(registrationId).catch(() => null);
    if (!registration) {
      throw createHttpError(404, 'Data registrasi tidak ditemukan');
    }

    const isAdmin = actor?.role === ROLES.ADMIN;
    const isOwnerMsme = registration.msme?.profile_id === actor?.id;
    const isEventOwner =
      actor?.role === ROLES.EO && registration.event?.profile_id === actor?.id;

    if (!isAdmin && !isOwnerMsme && !isEventOwner) {
      throw createHttpError(
        403,
        'Anda tidak memiliki izin untuk mengakses atau mengubah data ini'
      );
    }

    return registration;
  },

  // Daftar pendaftar per event: Admin atau EO pemilik event
  async listByEvent({ eventId, status, actor }) {
    const event = await EventModel.findById(eventId).catch(() => null);
    if (!event) {
      throw createHttpError(404, 'Event tidak ditemukan');
    }

    if (actor?.role === ROLES.EO && event.profile_id !== actor.id) {
      throw createHttpError(
        403,
        'Anda hanya dapat melihat pendaftar pada event milik Anda'
      );
    }

    return RegistrationModel.findByEventId(eventId, { status });
  },

  async registerForEvent({
    msmeId,
    eventId,
    description,
    boothCount,
    phone,
    files,
    actor
  }) {
    if (!eventId) {
      throw createHttpError(400, 'event_id wajib diisi');
    }

    // 1. Pastikan UMKM ada
    const msme = await resolveMsme({ msmeId, actor });
    if (!msme) {
      throw createHttpError(
        404,
        'Data profil UMKM tidak ditemukan. Silakan lengkapi profil usaha terlebih dahulu.'
      );
    }

    const resolvedMsmeId = msme.id;

    // 2. Pastikan Event ada
    const event = await EventModel.findById(eventId).catch(() => null);
    if (!event) {
      throw createHttpError(404, 'Event tidak ditemukan');
    }

    // 3. Cek apakah UMKM sudah pernah mendaftar pada event ini
    const existing = await RegistrationModel.findByMsmeAndEvent(
      resolvedMsmeId,
      eventId
    );
    if (existing) {
      throw createHttpError(409, 'UMKM sudah terdaftar pada event ini');
    }

    // 4. Validasi periode pendaftaran
    const now = new Date();
    if (
      now < new Date(event.registration_start) ||
      now > new Date(event.registration_end)
    ) {
      throw createHttpError(400, 'Pendaftaran event berada di luar periode yang dibuka');
    }

    // 5. Validasi kuota booth
    const activeRegistrations = await RegistrationModel.countByEventId(eventId, {
      excludeStatuses: [
        REGISTRATION_STATUSES.CANCELLED,
        REGISTRATION_STATUSES.REJECTED
      ]
    });
    if (activeRegistrations >= event.booth_quota) {
      throw createHttpError(400, 'Kuota booth event sudah penuh');
    }

    // 6. Simpan registrasi dengan status awal 'pending'
    return RegistrationModel.create({
      msme_id: resolvedMsmeId,
      event_id: eventId,
      description: description ?? null,
      booth_count: boothCount ?? 1,
      phone: phone ?? null,
      // documents: olah dari `files` sesuai uploadMiddleware kamu
      status: REGISTRATION_STATUSES.PENDING
    });
  },

  async updateStatus({ registrationId, status, rejectionReason, actor }) {
    if (!REGISTRATION_STATUS_VALUES.includes(status)) {
      throw createHttpError(
        400,
        `Status registrasi tidak valid (${REGISTRATION_STATUS_VALUES.join(', ')})`
      );
    }

    const registration = await RegistrationModel.findById(registrationId).catch(() => null);
    if (!registration) {
      throw createHttpError(404, 'Data registrasi tidak ditemukan');
    }

    // Jika diubah oleh EO, pastikan EO tersebut pemilik event
    if (actor?.role === ROLES.EO && registration.event?.profile_id !== actor.id) {
      throw createHttpError(
        403,
        'Anda hanya dapat mengubah status pendaftar pada event milik Anda'
      );
    }

    // Jika disetujui (approved), cek lagi agar kuota tidak melewati booth_quota
    if (
      status === REGISTRATION_STATUSES.APPROVED &&
      registration.status !== REGISTRATION_STATUSES.APPROVED
    ) {
      const approvedCount = await RegistrationModel.countByEventId(registration.event_id, {
        excludeStatuses: [
          REGISTRATION_STATUSES.PENDING,
          REGISTRATION_STATUSES.CANCELLED,
          REGISTRATION_STATUSES.REJECTED
        ]
      });
      const quota = registration.event?.booth_quota ?? 0;
      if (approvedCount >= quota) {
        throw createHttpError(400, 'Kuota booth yang disetujui sudah penuh');
      }
    }

    return RegistrationModel.updateStatus(registrationId, status, rejectionReason);
  }
};