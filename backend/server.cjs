require('dotenv').config();

const express = require('express');
const { createClient } = require('redis');
const pool = require('./db.cjs');

const app = express();
// Mengimpor Swagger UI
const swaggerUi = require('swagger-ui-express');

// Konfigurasi dokumentasi OpenAPI
const swaggerDocument = {
  openapi: '3.0.3',
  info: {
    title: 'API Manajemen Mahasiswa',
    version: '1.0.0',
    description: 'Dokumentasi REST API Sistem Manajemen Mahasiswa'
  },
  paths: {
  // Dokumentasi endpoint pemeriksaan API
  '/': {
    get: {
      tags: ['Server'],
      summary: 'Memeriksa status API',
      responses: {
        '200': {
          description: 'API berhasil diakses',
          content: {
            'application/json': {
              example: {
                message: 'API Manajemen Mahasiswa aktif'
              }
            }
          }
        }
      }
    }
  },

  // Dokumentasi endpoint tambah mahasiswa
  '/mahasiswa': {
    post: {
      tags: ['Mahasiswa'],
      summary: 'Menambahkan mahasiswa baru',
      description: 'Menyimpan data mahasiswa ke PostgreSQL',

      // Struktur data yang dikirim
      requestBody: {
        required: true,
        content: {
          'application/json': {
            schema: {
              type: 'object',
              properties: {
                nim: {
                  type: 'string',
                  example: '1234567890'
                },
                nama: {
                  type: 'string',
                  example: 'Yudis'
                },
                program_studi: {
                  type: 'string',
                  example: 'Informatika'
                },
                semester: {
                  type: 'integer',
                  example: 3
                },
                email: {
                  type: 'string',
                  format: 'email',
                  example: 'yudis@example.com'
                }
              }
            }
          }
        }
      },

      // Dokumentasi respons server
      responses: {
        '201': {
          description: 'Mahasiswa berhasil ditambahkan',
          content: {
            'application/json': {
              example: {
                message: 'Mahasiswa berhasil ditambahkan',
                data: {
                  nim: '1234567890',
                  nama: 'Yudis',
                  program_studi: 'Informatika',
                  semester: 3,
                  email: 'yudis@example.com'
                }
              }
            }
          }
        },
        '409': {
          description: 'NIM atau email sudah terdaftar',
          content: {
            'application/json': {
              example: {
                message: 'NIM atau email sudah terdaftar'
              }
            }
          }
        },
        '500': {
          description: 'Kesalahan internal server',
          content: {
            'application/json': {
              example: {
                message: 'Gagal menambahkan mahasiswa'
              }
            }
          }
        }
      }
    }
  }
}
};

// Menampilkan halaman dokumentasi Swagger UI
app.use(
  '/api-docs',
  swaggerUi.serve,
  swaggerUi.setup(swaggerDocument)
);
app.use(express.json());
app.post('/mahasiswa', async (req, res) => {
  try {
    const { nim, nama, program_studi, semester, email } = req.body;

    const result = await pool.query(
      `INSERT INTO mahasiswa
       (nim, nama, program_studi, semester, email)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING *`,
      [nim, nama, program_studi, semester, email]
    );

    // Menghapus cache setelah mahasiswa berhasil ditambahkan
    // Menghapus cache setelah mahasiswa berhasil ditambahkan
    try {
      const deleted = await redis.del('mahasiswa:all');

      if (deleted > 0) {
        console.log('Cache mahasiswa berhasil dihapus');
      } else {
        console.log('Cache mahasiswa tidak tersedia');
      }
    } catch (error) {
      console.error('Gagal menghapus cache:', error.message);
    }
    res.status(201).json({
      message: 'Mahasiswa berhasil ditambahkan',
      data: result.rows[0]
    });

  } catch (error) {
    if (error.code === '23505') {
      return res.status(409).json({
        message: 'NIM atau email sudah terdaftar'
      });
    }

    console.error(error.message);
    res.status(500).json({
      message: 'Gagal menambahkan mahasiswa'
    });
  }
});

// Konfigurasi Redis
const redis = createClient({
  socket: {
    host: process.env.REDIS_HOST,
    port: Number(process.env.REDIS_PORT),
  },
});

redis.on('error', (err) => {
  console.error('Redis error:', err.message);
});

// Mengambil daftar mahasiswa menggunakan Redis Cache
app.get('/mahasiswa', async (req, res) => {
  try {
    const cacheKey = 'mahasiswa:all';

    // 1. Memeriksa data di Redis
    const cachedData = await redis.get(cacheKey);

    // 2. Jika data tersedia di Redis
    if (cachedData !== null) {
      console.log('CACHE HIT - Data dari Redis');

      return res.json({
        source: 'Redis',
        data: JSON.parse(cachedData)
      });
    }

    // 3. Jika data tidak tersedia di Redis
    console.log('CACHE MISS - Data dari PostgreSQL');

    const result = await pool.query(
      'SELECT * FROM mahasiswa ORDER BY id ASC'
    );

    // 4. Menyimpan data ke Redis selama 60 detik
    await redis.set(
      cacheKey,
      JSON.stringify(result.rows),
      { EX: 60 }
    );

    // 5. Mengirim data kepada pengguna
    res.json({
      source: 'PostgreSQL',
      data: result.rows
    });

  } catch (error) {
    console.error(error.message);

    res.status(500).json({
      message: 'Gagal mengambil data mahasiswa'
    });
  }
});

// Menjalankan backend
async function start() {
  // Koneksi PostgreSQL
  const result = await pool.query(
    'SELECT current_database()'
  );

  console.log('PostgreSQL terhubung:', result.rows[0]);

  // Koneksi Redis
  await redis.connect();
  console.log('Redis:', await redis.ping());

  // Endpoint API pertama
  app.get('/', (req, res) => {
    res.json({
      message: 'API Manajemen Mahasiswa aktif',
    });
  });

  // Menjalankan server Express
  app.listen(Number(process.env.PORT), '127.0.0.1', () => {
    console.log(`Server http://127.0.0.1:${process.env.PORT}`);
  });
}

start().catch((err) => {
  console.error('Gagal memulai server:', err.message);
  process.exit(1);
});