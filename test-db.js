const sql = require('mssql');

async function main() {
  try {
    const config = {
      user: 'sa',       // 예: sa
      password: 'hyun12',
      server: 'localhost',                 // 포트로만 접근
      port: 1433,                          // 아까 IPAll에서 고정한 포트
      database: 'myapp',
      options: {
        encrypt: false,
        trustServerCertificate: true
      }
    };

    console.log('시도하는 설정:', config);

    const pool = await sql.connect(config);
    console.log('✅ 연결 성공!');

    const result = await pool.request().query('SELECT TOP 1 * FROM sys.databases');
    console.log('샘플 쿼리 결과 한 행:', result.recordset[0] || null);

    await pool.close();
  } catch (err) {
    console.error('❌ 연결 실패:', err);
  }
}

main();
