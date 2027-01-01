require('dotenv').config();
const express = require('express');
const departmentRouter = require('./routes/departments');
const userRouter = require('./routes/users');
const academicRankRouter = require('./routes/academicRanks');
const authRouter = require('./routes/auth');

const app = express();
app.use(express.json());
app.use(express.static('public'));
app.get('/', (req, res) => res.redirect('/index.html')); // Vercel เสิร์ฟ public/ เอง แต่ไม่แปลง / เป็น index.html

app.use('/api/departments', departmentRouter);
app.use('/api/users', userRouter);
app.use('/api/academic-ranks', academicRankRouter);
app.use('/api/auth', authRouter);

// รันในเครื่องใช้พอร์ต 3000 ส่วนบน Vercel ใช้ app ที่ export ออกไป
if (require.main === module) {
  const PORT = process.env.PORT || 3000;
  app.listen(PORT, () => {
    console.log('เซิร์ฟเวอร์ทำงานที่ http://localhost:' + PORT);
  });
}

module.exports = app;
