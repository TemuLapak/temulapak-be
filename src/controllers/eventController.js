import crypto from 'node:crypto';
import { supabase } from '../config/supabase.js';
import { EventModel } from '../models/eventModel.js'
import { EVENT_THEMES } from '../utils/enum.js';
import { createHttpError } from '../utils/httpError.js';
import { sendSuccess } from '../utils/responHelper.js';

function resolveAuthenticatedUserId(req) {
  return req.user?.id || req.user?.sub || null;
}

export const EventController = {
  async index(req, res, next) {
    try {
      const { city, province, theme } = req.query;
      const events = await EventModel.findAll({ city, province, theme });

      return sendSuccess(res, {
        message: 'Daftar event berhasil diambil',
        data: events
      });
    } catch (err) {
      next(err);
    }
  },

  async show(req, res, next) {
    try {
      const { id } = req.params;
      const event = await EventModel.findById(id).catch(() => null);

      if (!event) {
        throw createHttpError(404, 'Event tidak ditemukan');
      }

      return sendSuccess(res, {
        message: 'Detail event berhasil diambil',
        data: event
      });
    } catch (err) {
      next(err);
    }
  },

  async myEvents(req, res, next) {
    try {
      const profileId = resolveAuthenticatedUserId(req);
      if (!profileId) {
        throw createHttpError(401, 'User tidak terautentikasi');
      }

      const events = await EventModel.findByProfileId(profileId);
      return sendSuccess(res, {
        message: 'Daftar event saya berhasil diambil',
        data: events
      });
    } catch (err) {
      next(err);
    }
  },

  async store(req, res, next) {
    try {
      const authUserId = resolveAuthenticatedUserId(req);
      if (!authUserId) {
        throw createHttpError(401, 'User tidak terautentikasi');
      }

      const body = req.body || {};
      const profileId =
        req.user?.role === 'admin' && body.profile_id
          ? body.profile_id
          : authUserId;

      const {
        event_name,
        description,
        theme,
        location,
        city,
        province,
        start_date,
        end_date,
        registration_start,
        registration_end,
        booth_price,
        booth_quota,
        banner
      } = body;

      if (
        !profileId ||
        !event_name ||
        !location ||
        !city ||
        !province ||
        !start_date ||
        !end_date ||
        !registration_start ||
        !registration_end ||
        booth_quota == null
      ) {
        throw createHttpError(400, 'Field wajib event belum lengkap');
      }

      const selectedTheme = theme || 'general';
      if (!EVENT_THEMES.includes(selectedTheme)) {
        throw createHttpError(
          400,
          `Tema event tidak valid (${EVENT_THEMES.join(', ')})`
        );
      }

      const parsedQuota = Number(booth_quota);
      const parsedPrice = booth_price != null ? Number(booth_price) : 0;

      if (
        Number.isNaN(parsedQuota) ||
        parsedQuota < 0 ||
        Number.isNaN(parsedPrice) ||
        parsedPrice < 0
      ) {
        throw createHttpError(
          400,
          'booth_quota dan booth_price harus berupa angka yang valid'
        );
      }

      const created = await EventModel.create({
        profile_id: profileId,
        event_name,
        description: description ?? null,
        theme: selectedTheme,
        location,
        city,
        province,
        start_date,
        end_date,
        registration_start,
        registration_end,
        booth_price: parsedPrice,
        booth_quota: parsedQuota,
        banner: banner ?? null
      });

      return sendSuccess(res, {
        statusCode: 201,
        message: 'Event berhasil dibuat',
        data: created
      });
    } catch (err) {
      next(err);
    }
  },

  async uploadBanner(req, res, next) {
    try {
      const profileId = resolveAuthenticatedUserId(req);
      if (!profileId) {
        throw createHttpError(401, 'User tidak terautentikasi');
      }

      const { file_name, mime_type, file_base64 } = req.body || {};
      if (!file_base64 || !mime_type) {
        throw createHttpError(400, 'File banner wajib disertakan');
      }

      const allowedMimeTypes = [
        'image/png',
        'image/jpeg',
        'image/jpg',
        'image/webp'
      ];
      if (!allowedMimeTypes.includes(mime_type)) {
        throw createHttpError(400, 'Format gambar harus PNG, JPG, atau WEBP');
      }

      const fileBuffer = Buffer.from(file_base64, 'base64');
      const maxBytes = 5 * 1024 * 1024;
      if (fileBuffer.length > maxBytes) {
        throw createHttpError(400, 'Ukuran banner maksimal 5 MB');
      }

      const extMap = {
        'image/png': 'png',
        'image/jpeg': 'jpg',
        'image/jpg': 'jpg',
        'image/webp': 'webp'
      };
      const ext = extMap[mime_type] || 'jpg';
      const safeOriginal = String(file_name || 'banner')
        .replace(/[^a-zA-Z0-9_-]/g, '')
        .slice(0, 30);
      const storagePath = `${profileId}/${Date.now()}-${crypto.randomUUID()}-${safeOriginal || 'banner'}.${ext}`;

      const { error: uploadError } = await supabase.storage
        .from('event-image')
        .upload(storagePath, fileBuffer, {
          contentType: mime_type,
          upsert: false
        });

      if (uploadError) {
        throw createHttpError(500, `Gagal mengunggah banner: ${uploadError.message}`);
      }

      const { data: publicUrlData } = supabase.storage
        .from('event-image')
        .getPublicUrl(storagePath);

      return sendSuccess(res, {
        statusCode: 201,
        message: 'Banner event berhasil diunggah',
        data: {
          banner_url: publicUrlData.publicUrl
        }
      });
    } catch (err) {
      next(err);
    }
  },

  async update(req, res, next) {
    try {
      const { id } = req.params;
      const existing = await EventModel.findById(id).catch(() => null);
      if (!existing) {
        throw createHttpError(404, 'Event tidak ditemukan');
      }

      const body = req.body || {};

      if (body.theme !== undefined && !EVENT_THEMES.includes(body.theme)) {
        throw createHttpError(
          400,
          `Tema event tidak valid (${EVENT_THEMES.join(', ')})`
        );
      }

      const allowedFields = [
        'event_name',
        'description',
        'theme',
        'location',
        'city',
        'province',
        'start_date',
        'end_date',
        'registration_start',
        'registration_end',
        'booth_price',
        'booth_quota',
        'banner'
      ];

      const payload = {};
      for (const field of allowedFields) {
        if (body[field] !== undefined) {
          if (field === 'booth_quota' || field === 'booth_price') {
            const num = Number(body[field]);
            if (Number.isNaN(num) || num < 0) {
              throw createHttpError(400, `${field} harus berupa angka yang valid`);
            }
            payload[field] = num;
          } else {
            payload[field] = body[field];
          }
        }
      }

      const updated = await EventModel.updateById(id, payload);
      return sendSuccess(res, {
        message: 'Event berhasil diperbarui',
        data: updated
      });
    } catch (err) {
      next(err);
    }
  },

  async destroy(req, res, next) {
    try {
      const { id } = req.params;
      const existing = await EventModel.findById(id).catch(() => null);
      if (!existing) {
        throw createHttpError(404, 'Event tidak ditemukan');
      }

      await EventModel.deleteById(id);
      return sendSuccess(res, {
        message: 'Event berhasil dihapus'
      });
    } catch (err) {
      next(err);
    }
  }
};