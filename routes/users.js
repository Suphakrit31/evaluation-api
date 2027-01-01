const express = require('express');
const bcrypt = require('bcryptjs');
const db = require('../db');
const verifyToken = require('../middleware/auth');
const allowRoles = require('../middleware/role');
const router = express.Router();

// คอลัมน์ที่ส่งออกไปได้ (ไม่มี password_hash) พร้อมชื่อแผนกจากตาราง departments
const SELECT_USER =
  'SELECT u.id, u.full_name, u.email, u.role, u.position, u.phone, u.department_id, u.academic_rank_id, d.name AS department' +
  ' FROM users u LEFT JOIN departments d ON u.department_id = d.id';

// GET /api/users ค้นหา (?q=ชื่อ&department_id=เลขแผนก&role=บทบาท)
router.get('/', async (req, res) => {
  const { q, department_id, role } = req.query;
  let sql = SELECT_USER + ' WHERE 1 = 1';
  const params = [];
  if (q) {
    sql = sql + ' AND u.full_name LIKE ?';
    params.push('%' + q + '%');
  }
  if (department_id) {
    sql = sql + ' AND u.department_id = ?';
    params.push(department_id);
  }
  if (role) {
    sql = sql + ' AND u.role = ?';
    params.push(role);
  }
  sql = sql + ' ORDER BY u.id';
  const [rows] = await db.query(sql, params);
  res.json({ status: 'success', message: 'พบ ' + rows.length + ' คน', data: rows });
});

// GET /api/users/evaluatees รายชื่อผู้รับการประเมิน (admin กับผู้ประเมิน) ต้องอยู่เหนือ /:id
router.get('/evaluatees', verifyToken, allowRoles(['admin', 'evaluator']), async (req, res) => {
  const [rows] = await db.query(SELECT_USER + " WHERE u.role = 'evaluatee' ORDER BY u.id");
  res.json({ status: 'success', message: 'พบ ' + rows.length + ' คน', data: rows });
});

// GET /api/users/3 ดูข้อมูล 1 คน
router.get('/:id', async (req, res) => {
  const id = req.params.id;
  const [rows] = await db.query(SELECT_USER + ' WHERE u.id = ?', [id]);
  if (rows.length === 0) {
    return res.status(404).json({ status: 'error', message: 'ไม่พบบุคลากร id ' + id, data: null });
  }
  res.json({ status: 'success', message: 'พบข้อมูล', data: rows[0] });
});

// POST /api/users เพิ่มบุคลากร
router.post('/', verifyToken, allowRoles(['admin']), async (req, res) => {
  const { full_name, email, password, role, department_id, academic_rank_id } = req.body;

  const errors = [];
  if (!full_name) errors.push('กรุณากรอกชื่อ-สกุล');
  if (!email || !email.includes('@')) errors.push('อีเมลต้องมีเครื่องหมาย @');
  if (!password || password.length < 4) errors.push('รหัสผ่านต้องยาวอย่างน้อย 4 ตัว');
  if (!['admin', 'evaluatee', 'evaluator'].includes(role)) errors.push('บทบาทต้องเป็น admin, evaluatee หรือ evaluator');
  if (errors.length > 0) {
    return res.status(400).json({ status: 'error', message: 'ข้อมูลไม่ถูกต้อง ' + errors.length + ' ข้อ', data: errors });
  }

  try {
    const password_hash = await bcrypt.hash(password, 10);
    const [result] = await db.query(
      'INSERT INTO users (email, password_hash, full_name, role, department_id, academic_rank_id) VALUES (?, ?, ?, ?, ?, ?)',
      [email, password_hash, full_name, role, department_id || null, academic_rank_id || null]
    );
    res.status(201).json({ status: 'success', message: 'เพิ่มบุคลากรแล้ว', data: { id: result.insertId, full_name, email, role } });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ status: 'error', message: 'อีเมล ' + email + ' มีในระบบแล้ว', data: null });
    }
    throw err;
  }
});

// PUT /api/users/:id แก้ไขบุคลากร (ไม่แก้รหัสผ่าน)
router.put('/:id', verifyToken, allowRoles(['admin']), async (req, res) => {
  const id = req.params.id;
  const { full_name, email, role, department_id, academic_rank_id } = req.body;

  const errors = [];
  if (!full_name) errors.push('กรุณากรอกชื่อ-สกุล');
  if (!email || !email.includes('@')) errors.push('อีเมลต้องมีเครื่องหมาย @');
  if (!['admin', 'evaluatee', 'evaluator'].includes(role)) errors.push('บทบาทต้องเป็น admin, evaluatee หรือ evaluator');
  if (errors.length > 0) {
    return res.status(400).json({ status: 'error', message: 'ข้อมูลไม่ถูกต้อง ' + errors.length + ' ข้อ', data: errors });
  }

  try {
    const [result] = await db.query(
      'UPDATE users SET email = ?, full_name = ?, role = ?, department_id = ?, academic_rank_id = ? WHERE id = ?',
      [email, full_name, role, department_id || null, academic_rank_id || null, id]
    );
    if (result.affectedRows === 0) {
      return res.status(404).json({ status: 'error', message: 'ไม่พบบุคลากร id ' + id, data: null });
    }
    res.json({ status: 'success', message: 'แก้ไขบุคลากรแล้ว', data: { id: Number(id), full_name, email, role } });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ status: 'error', message: 'อีเมล ' + email + ' มีในระบบแล้ว', data: null });
    }
    throw err;
  }
});

// DELETE /api/users/:id ลบบุคลากร
router.delete('/:id', verifyToken, allowRoles(['admin']), async (req, res) => {
  const id = req.params.id;
  try {
    const [result] = await db.query('DELETE FROM users WHERE id = ?', [id]);
    if (result.affectedRows === 0) {
      return res.status(404).json({ status: 'error', message: 'ไม่พบบุคลากร id ' + id, data: null });
    }
    res.json({ status: 'success', message: 'ลบบุคลากรแล้ว', data: null });
  } catch (err) {
    if (err.code === 'ER_ROW_IS_REFERENCED_2') {
      return res.status(409).json({ status: 'error', message: 'ลบไม่ได้ บุคลากรคนนี้มีข้อมูลการประเมินแล้ว', data: null });
    }
    throw err;
  }
});

module.exports = router;
