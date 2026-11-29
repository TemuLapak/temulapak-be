
import { Router } from 'express';
import { RecommendationController } from '../controllers/recommendationController.js';
import { authMiddleware } from '../middlewares/authMiddleware.js';
import { roleMiddleware } from '../middlewares/permissionMiddleware.js';
import { ROLES } from '../utils/enum.js';

const router = Router();

/**
 * @swagger
 * tags:
 *   name: Recommendations
 *   description: Rekomendasi event bazar/pameran untuk UMKM menggunakan AI
 */

/**
 * @swagger
 * /recommendations:
 *   get:
 *     summary: Mendapatkan rekomendasi event untuk seluruh UMKM
 *     tags: [Recommendations]
 *     responses:
 *       200:
 *         description: Rekomendasi event berhasil dibuat
 *       500:
 *         description: Gagal menghasilkan rekomendasi
 *       503:
 *         description: AI recommendation service tidak tersedia
 */
router.get('/', 
    authMiddleware,
    roleMiddleware(ROLES.MSME),
    RecommendationController.index
);

export default router;