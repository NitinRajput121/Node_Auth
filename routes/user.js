import express from 'express';
import { createUser, loginUser, verifyUser } from '../controllers/user.js';

const router = express.Router();

router.post('/register',createUser);
router.post("/verify/:token",verifyUser);
router.post("/login",loginUser);


export default router;