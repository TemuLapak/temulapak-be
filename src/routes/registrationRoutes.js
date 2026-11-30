import { Router } from 'express';
import { RegistrationController } from '../controllers/registrationController.js';
import { authMiddleware } from '../middlewares/authMiddleware.js';
import { roleMiddleware } from '../middlewares/permissionMiddleware.js';
import { uploadRegistrationDocuments } from '../middlewares/uploadMiddleware.js';
import { ROLES } from '../utils/enum.js';

const router = Router();

/**
 * @swagger
 * tags:
 *   name: Registrations
 *   description: Pendaftaran booth event oleh UMKM dan persetujuan oleh Event Organizer (EO) atau Admin
 */

/**
 * @swagger
 * /registrations/msme/me:
 *   get:
 *     summary: Ambil daftar registrasi event milik UMKM yang sedang login
 *     tags: [Registrations]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Daftar registrasi UMKM berhasil diambil
 *       401:
 *         description: Belum terautentikasi
 *       404:
 *         description: Data profil UMKM tidak ditemukan
 */
router.get(
  '/msme/me',
  authMiddleware,
  roleMiddleware(ROLES.MSME, ROLES.ADMIN),
  RegistrationController.byMsme
);

/**
 * @swagger
 * /registrations/msme/{msmeId}:
 *   get:
 *     summary: Ambil daftar registrasi event berdasarkan ID UMKM (Admin, UMKM itu sendiri, atau EO yang eventnya didaftari UMKM tersebut)
 *     tags: [Registrations]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: msmeId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *         description: UUID UMKM
 *     responses:
 *       200:
 *         description: Daftar registrasi UMKM berhasil diambil
 *       401:
 *         description: Belum terautentikasi
 *       403:
 *         description: Tidak memiliki izin mengakses data UMKM ini
 *       404:
 *         description: Data UMKM tidak ditemukan
 */
router.get('/msme/:msmeId', authMiddleware, RegistrationController.byMsme);

/**
 * @swagger
 * /registrations/event/{eventId}:
 *   get:
 *     summary: Ambil daftar pendaftar berdasarkan ID event (EO pemilik event atau Admin)
 *     tags: [Registrations]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: eventId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *         description: UUID event
 *       - in: query
 *         name: status
 *         schema:
 *           type: string
 *           enum: [pending, approved, rejected, cancelled]
 *         description: Filter berdasarkan status registrasi
 *     responses:
 *       200:
 *         description: Daftar pendaftar event berhasil diambil
 *       401:
 *         description: Belum terautentikasi
 *       403:
 *         description: Bukan EO pemilik event atau Admin
 *       404:
 *         description: Event tidak ditemukan
 */
router.get(
  '/event/:eventId',
  authMiddleware,
  roleMiddleware(ROLES.EO, ROLES.ADMIN),
  RegistrationController.byEvent
);

/**
 * @swagger
 * /registrations/{id}:
 *   get:
 *     summary: Ambil detail registrasi berdasarkan ID (Admin, UMKM pendaftar, atau EO pemilik event)
 *     tags: [Registrations]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *         description: UUID registrasi event
 *     responses:
 *       200:
 *         description: Detail registrasi berhasil diambil
 *       401:
 *         description: Belum terautentikasi
 *       403:
 *         description: Bukan UMKM pendaftar, EO pemilik event, atau Admin
 *       404:
 *         description: Data registrasi tidak ditemukan
 */
router.get('/:id', authMiddleware, RegistrationController.show);

/**
 * @swagger
 * /registrations:
 *   post:
 *     summary: Daftarkan UMKM ke booth event (MSME atau Admin)
 *     tags: [Registrations]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - event_id
 *             properties:
 *               msme_id:
 *                 type: string
 *                 format: uuid
 *                 description: Opsional; otomatis diambil dari profil UMKM user yang login jika tidak diisi
 *                 example: 3fa85f64-5717-4562-b3fc-2c963f66afa6
 *               event_id:
 *                 type: string
 *                 format: uuid
 *                 example: 7c9e6679-7425-40de-944b-e07fc1f90ae7
 *               description:
 *                 type: string
 *                 description: Deskripsi produk yang akan dijual di event
 *               booth_count:
 *                 type: integer
 *                 example: 1
 *               phone:
 *                 type: string
 *                 description: Nomor WhatsApp UMKM
 *                 example: "081234567890"
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             required:
 *               - event_id
 *             properties:
 *               msme_id:
 *                 type: string
 *                 format: uuid
 *               event_id:
 *                 type: string
 *                 format: uuid
 *               description:
 *                 type: string
 *               booth_count:
 *                 type: integer
 *               phone:
 *                 type: string
 *               documents:
 *                 type: array
 *                 items:
 *                   type: string
 *                   format: binary
 *     responses:
 *       201:
 *         description: Pendaftaran event berhasil dibuat
 *       400:
 *         description: Di luar periode pendaftaran, kuota penuh, atau input tidak valid
 *       401:
 *         description: Belum terautentikasi
 *       403:
 *         description: Role tidak diizinkan
 *       404:
 *         description: Event atau UMKM tidak ditemukan
 *       409:
 *         description: UMKM sudah terdaftar pada event ini
 */
router.post(
  '/',
  authMiddleware,
  roleMiddleware(ROLES.MSME, ROLES.ADMIN),
  uploadRegistrationDocuments,
  RegistrationController.store
);

/**
 * @swagger
 * /registrations/{id}/status:
 *   patch:
 *     summary: Perbarui status registrasi booth event (EO pemilik event atau Admin)
 *     tags: [Registrations]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *         description: UUID registrasi event
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - status
 *             properties:
 *               status:
 *                 type: string
 *                 enum: [pending, approved, rejected, cancelled]
 *                 example: approved
 *               rejection_reason:
 *                 type: string
 *                 description: Catatan untuk UMKM, wajib diisi dari sisi UI saat status rejected
 *                 example: Dokumen usaha belum lengkap
 *     responses:
 *       200:
 *         description: Status registrasi berhasil diperbarui
 *       400:
 *         description: Status wajib diisi atau tidak valid
 *       401:
 *         description: Belum terautentikasi
 *       403:
 *         description: Bukan EO pemilik event atau Admin
 *       404:
 *         description: Data registrasi tidak ditemukan
 */
router.patch(
  '/:id/status',
  authMiddleware,
  roleMiddleware(ROLES.EO, ROLES.ADMIN),
  RegistrationController.updateStatus
);

export default router;