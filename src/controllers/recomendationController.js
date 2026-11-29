
import { getRecommendations } from "../services/mlService.js";
import Umkm from "../models/Umkm.js";
import Event from "../models/Event.js";

export const recommendEvents = async (req, res) => {
  try {

    const [umkmData, eventData] = await Promise.all([
        Umkm.findAll({
            where: {
                profile_id: req.user.profile_id,
            },
        }),
        Event.findAll(),
    ]);

    if (!umkmData.length) {
    return res.status(404).json({
            success: false,
            message: "Data UMKM belum terdaftar",
        });
    }

    const umkm = umkmData.map((item) => ({
      id: item.id,
      msme_name: item.nama_umkm,
      category: item.kategori,
      description: item.deskripsi ?? "",
    }));

    const events = eventData.map((item) => ({
      id: item.id,
      event_name: item.nama_event,
      theme: item.tema ?? "",
      description: item.deskripsi ?? "",
    }));

    const result = await getRecommendations({
      umkm,
      events,
      top_n: 3,
    });

    return res.status(200).json({
      success: true,
      message: "Rekomendasi berhasil dibuat",
      data: result,
    });

  } catch (error) {
    console.error(
      "Recommendation error:",
      error.response?.data || error.message
    );

    return res.status(500).json({
      success: false,
      message: "Gagal menghasilkan rekomendasi",
    });
  }
};
