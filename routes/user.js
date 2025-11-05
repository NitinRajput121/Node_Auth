import express from 'express';
import { adminController, createUser, loginUser, logOut, myProfile, refreshToken, updatePassword, verifyAndSendOtp, verifyOtp, verifyPasswordOtp, verifyUser } from '../controllers/user.js';
import { adminAuth, isAuth } from '../config/auth.js';



const router = express.Router();

router.post('/register',createUser);
router.post("/verify/:token",verifyUser);
router.post("/login",loginUser);
router.post("/verify", verifyOtp);
router.get("/profile",isAuth,myProfile);
router.post("/refresh",refreshToken);
router.post("/logout",isAuth,logOut);
router.get("/admin",isAuth,adminAuth,adminController);
router.post("/verifyUser",isAuth,verifyAndSendOtp);
router.post("/verifyOtp",isAuth,verifyPasswordOtp);
router.put("/changePass",isAuth,updatePassword)


export default router;