import { RegistrationModel } from '../models/registrationModel.js';
import { RegistrationService } from '../services/registrationService.js';
import { createHttpError } from '../utils/httpError.js';
import { sendSuccess } from '../utils/responHelper.js';

export const RegistrationController = {
  async show(req, res, next) {
    try {
      const { id } = req.params;
      const registration = await RegistrationModel.findById(id).catch(() => null);

      if (!registration) {
        throw createHttpError(404, 'Data registrasi tidak ditemukan');
      }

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
      const registrations = await RegistrationModel.findByEventId(eventId, { status });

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

      const businessName = body.business_name ?? body.businessName;
      const category =
        body.category ?? body.msme_category ?? body.productCategory;
      const description = body.description ?? body.productDescription;
      const boothCountRaw = body.booth_count ?? body.boothCount ?? 1;
      const boothCount = Number(boothCountRaw);
      const phone = body.phone ?? body.whatsapp ?? body.phoneNumber;
      const agree =
        body.agree === true ||
        body.agree === 'true' ||
        body.agree === 1 ||
        body.agree === '1';

      const created = await RegistrationService.registerForEvent({
        msmeId,
        msme_id: msmeId,
        eventId,
        event_id: eventId,
        businessName,
        business_name: businessName,
        category,
        description,
        boothCount: Number.isNaN(boothCount) ? 1 : boothCount,
        booth_count: Number.isNaN(boothCount) ? 1 : boothCount,
        phone,
        agree,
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
      const { status } = req.body ?? {};

      if (!status) {
        throw createHttpError(400, 'status wajib diisi');
      }

      const updated = await RegistrationService.updateStatus({
        registrationId: id,
        status,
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