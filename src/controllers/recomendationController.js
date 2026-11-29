import { EventModel } from '../models/eventModel.js';
import { MsmeModel } from '../models/msmeModel.js';
import { getRecommendations } from '../services/mlService.js';
import { createHttpError } from '../utils/httpError.js';
import { sendSuccess } from '../utils/responHelper.js';

function resolveAuthenticatedUserId(req) {
  return req.user?.id || req.user?.sub || null;
}

export const RecommendationController = {
  async index(req, res, next) {
    try {
      const profileId = resolveAuthenticatedUserId(req);
      if (!profileId) {
        throw createHttpError(401, 'User tidak terautentikasi');
      }

      const [msmeProfile, eventList] = await Promise.all([
        MsmeModel.findByProfileId(profileId),
        EventModel.findAll()
      ]);

      if (!msmeProfile) {
        throw createHttpError(404, 'Data UMKM belum terdaftar');
      }

      if (!eventList.length) {
        return sendSuccess(res, {
          message: 'Belum ada event yang tersedia untuk direkomendasikan',
          data: []
        });
      }

      const umkm = [
        {
          id: msmeProfile.id,
          msme_name: msmeProfile.msme_name,
          category: msmeProfile.category ?? '',
          description: msmeProfile.description ?? ''
        }
      ];

      const events = eventList.map((item) => ({
        id: item.id,
        event_name: item.event_name,
        theme: item.theme ?? 'general',
        description: item.description ?? ''
      }));

      let result;
      try {
        result = await getRecommendations({
          umkm,
          events,
          top_n: 3
        });
      } catch (mlError) {
        console.error(
          'Recommendation ML service error:',
          mlError.response?.data || mlError.message
        );

        const isUnavailable =
          mlError.code === 'ECONNREFUSED' ||
          mlError.code === 'ETIMEDOUT' ||
          mlError.response?.status === 503;

        throw createHttpError(
          isUnavailable ? 503 : 500,
          isUnavailable
            ? 'AI recommendation service tidak tersedia'
            : 'Gagal menghasilkan rekomendasi'
        );
      }

      return sendSuccess(res, {
        message: 'Rekomendasi event berhasil dibuat',
        data: result
      });
    } catch (err) {
      next(err);
    }
  }
};