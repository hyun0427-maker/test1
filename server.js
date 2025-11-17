// server.js
require('dotenv').config();

const express = require('express');
const cors = require('cors');
const bcrypt = require('bcrypt');
const sql = require('mssql');
const path = require('path');

/**
 * 공통 에러 타입
 */
class AppError extends Error {
  constructor(status, code, message) {
    super(message);
    this.name = 'AppError';
    this.status = status;
    this.code = code;
  }
}

/**
 * SQL Server DB 래퍼
 */
class Database {
  constructor(config) {
    this.poolPromise = new sql.ConnectionPool(config)
      .connect()
      .then(pool => {
        console.log('✅ Connected to SQL Server');
        return pool;
      })
      .catch(err => {
        console.error('❌ SQL Server connection failed:', err);
        throw err;
      });
  }

  /**
   * @param {string} queryText - T-SQL
   * @param {any[]} params - @p0, @p1 ... 로 바인딩할 값들
   */
  async query(queryText, params = []) {
    const pool = await this.poolPromise;
    const request = pool.request();

    params.forEach((value, index) => {
      request.input(`p${index}`, value);
    });

    const result = await request.query(queryText);
    return result;
  }
}

/**
 * User 관련 DB 접근
 */
class UserRepository {
  constructor(db) {
    this.db = db;
  }

  async findByEmail(email) {
    const result = await this.db.query(
      'SELECT TOP 1 * FROM dbo.Users WHERE email = @p0',
      [email]
    );
    return result.recordset[0] || null;
  }

  async isEmailTaken(email) {
    const result = await this.db.query(
      'SELECT id FROM dbo.Users WHERE email = @p0',
      [email]
    );
    return result.recordset.length > 0;
  }

  async createCustomer({ email, fullName, address, phone, passwordHash }) {
    await this.db.query(
      `
      INSERT INTO dbo.Users (email, full_name, address, phone, password_hash, role)
      VALUES (@p0, @p1, @p2, @p3, @p4, N'customer')
      `,
      [email, fullName, address, phone, passwordHash]
    );
  }
}

/**
 * 인증/회원 비즈니스 로직
 */
class AuthService {
  constructor(userRepository) {
    this.userRepository = userRepository;
  }

  async register({ email, fullName, address, phone, password, privacyAgreed }) {
    if (!email || !fullName || !address || !phone || !password) {
      throw new AppError(400, 'VALIDATION_ERROR', '모든 필수 항목을 입력해주세요.');
    }

    // 동의 내용은 DB에 저장하지 않고, 가입 조건으로만 사용
    if (!privacyAgreed) {
      throw new AppError(
        400,
        'PRIVACY_REQUIRED',
        '개인정보 수집 및 이용에 동의해야 회원가입이 가능합니다.'
      );
    }

    const taken = await this.userRepository.isEmailTaken(email);
    if (taken) {
      throw new AppError(400, 'EMAIL_TAKEN', '이미 가입된 이메일입니다.');
    }

    const passwordHash = await bcrypt.hash(password, 10);

    await this.userRepository.createCustomer({
      email,
      fullName,
      address,
      phone,
      passwordHash
    });
  }

  async login({ email, password }) {
    if (!email || !password) {
      throw new AppError(400, 'VALIDATION_ERROR', '이메일과 비밀번호를 입력해주세요.');
    }

    const user = await this.userRepository.findByEmail(email);
    if (!user) {
      throw new AppError(401, 'AUTH_FAILED', '이메일 또는 비밀번호가 올바르지 않습니다.');
    }

    const match = await bcrypt.compare(password, user.password_hash);
    if (!match) {
      throw new AppError(401, 'AUTH_FAILED', '이메일 또는 비밀번호가 올바르지 않습니다.');
    }

    return {
      id: user.id,
      email: user.email,
      fullName: user.full_name,
      role: user.role
    };
  }
}

/**
 * HTTP 컨트롤러 (Express 라우트 핸들러)
 */
class AuthController {
  constructor(authService) {
    this.authService = authService;

    this.register = this.register.bind(this);
    this.login = this.login.bind(this);
  }

  async register(req, res) {
    try {
      const {
        email,
        fullName,
        address,
        phone,
        password,
        privacyAgreed
      } = req.body;

      await this.authService.register({
        email,
        fullName,
        address,
        phone,
        password,
        privacyAgreed
      });

      res.status(201).json({ ok: true, message: '회원가입 성공' });
    } catch (err) {
      this.handleError(err, res);
    }
  }

  async login(req, res) {
    try {
      const { email, password } = req.body;
      const user = await this.authService.login({ email, password });

      res.json({
        ok: true,
        message: '로그인 성공',
        user
      });
    } catch (err) {
      this.handleError(err, res);
    }
  }

  handleError(err, res) {
    console.error(err);

    if (err instanceof AppError) {
      res.status(err.status).json({
        ok: false,
        code: err.code,
        message: err.message
      });
    } else {
      res.status(500).json({
        ok: false,
        code: 'SERVER_ERROR',
        message: '서버 에러'
      });
    }
  }
}

/**
 * 앱 생성
 */
function createApp() {
  const app = express();

  app.use(cors());
  app.use(express.json());
  app.use(express.static(path.join(__dirname, 'public')));

  const dbConfig = {
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    server: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT) || 1433,
    database: process.env.DB_NAME,
    options: {
      encrypt: false,
      trustServerCertificate: true
    },
    pool: {
      max: 10,
      min: 0,
      idleTimeoutMillis: 30000
    }
  };

  const db = new Database(dbConfig);
  const userRepository = new UserRepository(db);
  const authService = new AuthService(userRepository);
  const authController = new AuthController(authService);

  // API 라우트
  app.post('/api/register', authController.register);
  app.post('/api/login', authController.login);

  return app;
}

const app = createApp();
const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
  console.log(`✅ Server running on http://localhost:${PORT}`);
});
