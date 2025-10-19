import express from 'express';
import { createUser, loginUser, logOut, myProfile, refreshToken, verifyOtp, verifyUser } from '../controllers/user.js';
import { isAuth } from '../config/auth.js';



const router = express.Router();

router.post('/register',createUser);
router.post("/verify/:token",verifyUser);
router.post("/login",loginUser);
router.post("/verify", verifyOtp);
router.get("/profile",isAuth,myProfile);
router.post("/refresh",refreshToken);
router.post("/logout",isAuth,logOut);


export default router;