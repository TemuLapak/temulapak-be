import { RegistrationModel } from '../models/registrationModel.js';
import { RegistrationService } from '../services/registrationService.js';
import { createHttpError } from '../utils/httpError.js';
import { sendSuccess } from '../utils/responHelper.js';

export const RegistrationController = {
  async show(req, res, next) {
    try {
      const registration = await RegistrationService.getDetail({
        registrationId: req.params.id,
        actor: req.user
      });

      return sendSuccess(res, {
        message: 'Detail registrasi berhasil diambil',
        data: registration
      });
    } catch (err) {
      next(err);
    }
  },

  async byMsme(req, res, next) {
    try {
      const resolvedMsmeId = await RegistrationService.resolveMsmeId({
        msmeId: req.params?.msmeId,
        actor: req.user
      });

      if (!resolvedMsmeId) {
        throw createHttpError(404, 'Data profil UMKM tidak ditemukan');
      }

      const registrations = await RegistrationModel.findByMsmeId(resolvedMsmeId);

      return sendSuccess(res, {
        message: 'Daftar registrasi UMKM berhasil diambil',
        data: registrations
      });
    } catch (err) {
      next(err);
    }
  },

  async byEvent(req, res, next) {
    try {
      const { eventId } = req.params;
      const { status } = req.query;

      const registrations = await RegistrationService.listByEvent({
        eventId,
        status,
        actor: req.user
      });

      return sendSuccess(res, {
        message: 'Daftar pendaftar event berhasil diambil',
        data: registrations
      });
    } catch (err) {
      next(err);
    }
  },

  async store(req, res, next) {
    try {
      const body = req.body ?? {};
      const eventId = body.event_id ?? body.eventId;

      if (!eventId) {
        throw createHttpError(400, 'event_id wajib diisi');
      }

      const msmeId = await RegistrationService.resolveMsmeId({
        msmeId: body.msme_id ?? body.msmeId,
        actor: req.user
      });

      if (!msmeId) {
        throw createHttpError(
          404,
          'Data profil UMKM tidak ditemukan. Silakan lengkapi profil usaha terlebih dahulu.'
        );
      }

      const description = body.description ?? body.productDescription;
      const boothCount = Number(body.booth_count ?? body.boothCount ?? 1);
      const phone = body.phone ?? body.whatsapp ?? body.phoneNumber;

      const created = await RegistrationService.registerForEvent({
        msmeId,
        eventId,
        description,
        boothCount: Number.isNaN(boothCount) ? 1 : boothCount,
        phone,
        files: req.files ?? req.file,
        actor: req.user
      });

      return sendSuccess(res, {
        statusCode: 201,
        message: 'Pendaftaran event berhasil dibuat',
        data: created
      });
    } catch (err) {
      next(err);
    }
  },

  async updateStatus(req, res, next) {
    try {
      const { id } = req.params;
      const { status, rejection_reason, rejectionReason } = req.body ?? {};

      if (!status) {
        throw createHttpError(400, 'status wajib diisi');
      }

      const updated = await RegistrationService.updateStatus({
        registrationId: id,
        status,
        rejectionReason: rejection_reason ?? rejectionReason,
        actor: req.user
      });

      return sendSuccess(res, {
        message: 'Status registrasi berhasil diperbarui',
        data: updated
      });
    } catch (err) {
      next(err);
    }
  }
};