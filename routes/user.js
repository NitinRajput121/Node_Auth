import express from 'express';
import { createUser, verifyUser } from '../controllers/user.js';

const router = express.Router();

router.post('/register',createUser);
router.post("/verify/:token",verifyUser);


export default router;