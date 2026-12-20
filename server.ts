import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const app = express();

app.use(express.json({ limit: '8mb' }));

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

const ESTIMATE_SCHEMA = {
  type: 'object',
  properties: {
    summary: {
      type: 'string',
      description: 'Ringkasan singkat dan ramah dalam bahasa Indonesia mengenai estimasi makanan.',
    },
    items: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          name: {
            type: 'string',
            description: 'Nama makanan dalam bahasa Indonesia yang ringkas dan jelas.',
          },
          amount: {
            type: 'number',
            description: 'Jumlah porsi atau gramasi sesuai satuan yang dipilih.',
          },
          unit: {
            type: 'string',
            enum: ['gram', 'potong', 'porsi', 'butir', 'gelas', 'sdm', 'mangkuk', 'buah'],
            description: 'Satuan porsi makanan.',
          },
          grams: {
            type: 'number',
            description: 'Perkiraan berat bersih makanan dalam gram.',
          },
          calories: {
            type: 'number',
            description: 'Perkiraan energi total dalam kkal untuk porsi tersebut.',
          },
          protein: {
            type: 'number',
            description: 'Perkiraan protein dalam gram.',
          },
          carbs: {
            type: 'number',
            description: 'Perkiraan karbohidrat dalam gram.',
          },
          fat: {
            type: 'number',
            description: 'Perkiraan lemak dalam gram.',
          },
          note: {
            type: 'string',
            description: 'Catatan singkat asumsi porsi atau cara masak (maks 120 karakter).',
          },
        },
        required: ['name', 'amount', 'unit', 'grams', 'calories', 'protein', 'carbs', 'fat', 'note'],
      },
    },
  },
  required: ['summary', 'items'],
} as const;

const SYSTEM_INSTRUCTION = `Kamu adalah ahli gizi Indonesia yang membantu menghitung kalori makanan rumahan, jajanan, dan menu sehari-hari (seperti tempe goreng, nasi putih, tahu, ayam bakar, soto, mie ayam, es kopi susu, dll).
Tugasmu:
- Identifikasi setiap item makanan dari teks pengguna dan/atau foto yang dikirim.
- Gunakan standar referensi kalori realistis Indonesia (TKPI / FatSecret Indonesia).
- Jika pengguna menyebutkan berat dalam gram (misal "tempe goreng 45gr"), hitung tepat sesuai gram tersebut (set unit="gram", amount=45, grams=45).
- Jika tidak ada gramasi spesifik, perkirakan porsi wajar dalam satuan yang paling alami (potong/porsi/butir/gelas/sdm/mangkuk/buah) beserta estimasi berat dalam gram.
- Jika foto menampilkan beberapa lauk sekaligus di satu piring, pisahkan per item supaya pengguna mudah mengedit.
- Berikan nilai angka bulat realistis (bukan negatif).
- Selalu balas dalam JSON sesuai skema dengan Bahasa Indonesia yang hangat dan singkat.`;

const ALLOWED_MIME = new Set(['image/jpeg', 'image/png', 'image/webp']);

app.get('/api/health', (_req, res) => {
  res.json({ ok: true });
});

app.post('/api/estimate-food', async (req, res) => {
  try {
    const rawQuery = typeof req.body?.query === 'string' ? req.body.query.trim() : '';
    const imageBase64 = typeof req.body?.imageBase64 === 'string' ? req.body.imageBase64.trim() : '';
    const imageMimeType = typeof req.body?.imageMimeType === 'string' ? req.body.imageMimeType.trim() : 'image/jpeg';

    if (!rawQuery && !imageBase64) {
      res.status(400).json({ error: 'Tulis makanan atau lampirkan foto dulu ya.' });
      return;
    }

    if (rawQuery.length > 500) {
      res.status(400).json({ error: 'Teks terlalu panjang (maksimal 500 karakter).' });
      return;
    }

    if (!process.env.GEMINI_API_KEY) {
      res.status(503).json({
        error: 'Kunci API Gemini belum tersedia di server. Gunakan tab Cari Menu atau Input Manual sementara waktu.',
      });
      return;
    }

    const mime = ALLOWED_MIME.has(imageMimeType) ? imageMimeType : 'image/jpeg';
    const userPrompt = rawQuery
      ? `Hitung estimasi kalori dan makro untuk makanan berikut: "${rawQuery}".${imageBase64 ? ' Gunakan foto yang terlampir untuk menyesuaikan jenis dan porsinya.' : ''}`
      : 'Identifikasi semua makanan dan minuman yang terlihat pada foto ini, lalu hitung estimasi porsi (gram/satuan), kalori (kkal), protein, karbohidrat, dan lemaknya.';

    const input = imageBase64
      ? [
          { type: 'image' as const, mime_type: mime, data: imageBase64 },
          { type: 'text' as const, text: userPrompt },
        ]
      : userPrompt;

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      input,
      system_instruction: SYSTEM_INSTRUCTION,
      generation_config: { thinking_level: 'low' },
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: ESTIMATE_SCHEMA,
      },
    });

    const text = interaction.output_text?.trim();
    if (!text) {
      res.status(502).json({ error: 'Tidak berhasil membaca estimasi makanan. Coba ulangi dengan deskripsi yang lebih jelas.' });
      return;
    }

    const parsed = JSON.parse(text) as {
      summary?: string;
      items?: Array<{
        name?: string;
        amount?: number;
        unit?: string;
        grams?: number;
        calories?: number;
        protein?: number;
        carbs?: number;
        fat?: number;
        note?: string;
      }>;
    };

    const allowedUnits = new Set(['gram', 'potong', 'porsi', 'butir', 'gelas', 'sdm', 'mangkuk', 'buah']);
    const items = (Array.isArray(parsed.items) ? parsed.items : [])
      .slice(0, 10)
      .map((item) => {
        const unit = typeof item.unit === 'string' && allowedUnits.has(item.unit) ? item.unit : 'porsi';
        return {
          name: String(item.name || 'Makanan').slice(0, 120),
          amount: Math.max(0.1, Math.min(10000, Number(item.amount) || 1)),
          unit,
          grams: Math.max(0, Math.min(10000, Math.round(Number(item.grams) || 0))),
          calories: Math.max(0, Math.min(10000, Math.round(Number(item.calories) || 0))),
          protein: Math.max(0, Math.min(500, Math.round((Number(item.protein) || 0) * 10) / 10)),
          carbs: Math.max(0, Math.min(1000, Math.round((Number(item.carbs) || 0) * 10) / 10)),
          fat: Math.max(0, Math.min(500, Math.round((Number(item.fat) || 0) * 10) / 10)),
          note: String(item.note || '').slice(0, 140),
        };
      });

    if (items.length === 0) {
      res.status(422).json({
        error: 'Makanan belum terdeteksi dengan jelas. Coba ketik nama makanan beserta gramasinya.',
      });
      return;
    }

    res.json({
      summary: String(parsed.summary || 'Perkiraan kalori siap dicek sebelum disimpan.').slice(0, 260),
      items,
    });
  } catch (err) {
    console.error('Error in /api/estimate-food:', err);
    const message = err instanceof Error ? err.message : '';
    if (message.includes('429') || message.toLowerCase().includes('quota')) {
      res.status(429).json({
        error: 'Kuota estimasi AI sedang penuh. Coba beberapa saat lagi atau pakai tab Cari Menu.',
      });
      return;
    }
    res.status(500).json({
      error: 'Gagal menghubungi layanan estimasi AI. Coba lagi sebentar atau catat lewat Cari Menu / Manual.',
    });
  }
});

async function start() {
  const isProd = process.env.NODE_ENV === 'production';

  if (isProd) {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Catatan Mam server running on http://localhost:${PORT}`);
  });
}

start().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
