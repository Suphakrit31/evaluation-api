// ใส่ตารางและข้อมูลตั้งต้นลงฐานข้อมูลบน TiDB Cloud (รันซ้ำได้ ข้อมูลจะกลับเป็นค่าตั้งต้น)
// อ่านค่าการเชื่อมต่อจากไฟล์ .env.cloud
require('dotenv').config({ path: '.env.cloud' });
const fs = require('fs');
const mysql = require('mysql2/promise');

async function main() {
  console.log('กำลังเชื่อมต่อ ' + process.env.DB_HOST + ' ...');
  const conn = await mysql.createConnection({
    host: process.env.DB_HOST,
    port: process.env.DB_PORT || 3306,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    ssl: process.env.DB_SSL === 'true' ? { minVersion: 'TLSv1.2', rejectUnauthorized: true } : undefined,
    multipleStatements: true
  });
  console.log('เชื่อมต่อได้แล้ว');

  // ตารางทั้งหมดกับแผนก/วิทยฐานะ แล้วตามด้วยบุคลากร 16 คน
  for (const file of ['database/evaluation_db.sql', 'database/users-16.sql']) {
    await conn.query(fs.readFileSync(file, 'utf8'));
    console.log('ใส่ไฟล์ ' + file + ' แล้ว');
  }

  const [rows] = await conn.query('SELECT COUNT(*) AS n FROM evaluation_db.users');
  console.log('เสร็จแล้ว ในตาราง users มี ' + rows[0].n + ' คน');
  await conn.end();
}

main().catch((err) => {
  console.log('เกิดปัญหา: ' + err.message);
  process.exitCode = 1;
});
