import { createUserSchema } from "../config/zode.js";
import { redisClient } from "../index.js";
import TryCatch from "../middlewares/tryCatch.js";
import sanitize from "mongo-sanitize";
import User from "../models/user.js";
import bcrypt from "bcrypt"
import crypto from "crypto"
import sendMail from "../config/sendMail.js";
import { getVerifyEmailHtml } from "../config/html.js";
import { success } from "zod";
import { log } from "console";

export const createUser = TryCatch(async (req, res) => {
  const sanitizedBody = sanitize(req.body);

  const validation = createUserSchema.safeParse(sanitizedBody);

  if (!validation.success) {
    const zoddError = validation.error;
    console.log(zoddError.name);
    console.log(zoddError.issues);
    
      let firstErrorMessage = "Validation Error";
      let allErrors = [];
      
      if(zoddError?.issues && Array.isArray(zoddError.issues)) {
        allErrors = zoddError.issues.map((issue) => ({
            field: issue.path[0] || "unknown",
            message: issue.message || "Invalid value"
        }));
        firstErrorMessage = allErrors[0]?.message || "Validation Error";
      }

    return res.status(400).json({
      success: false,
      message: firstErrorMessage,
      errors: allErrors
      
    });
  }

  const { name, email,password } = validation.data;

  const rateLimitKey = `register:${req.ip}:${email}`;

  if(await redisClient.get(rateLimitKey)) {
    return res.status(429).json({
      success: false,
      message: "Too many registration attempts. Please try again later."
    });
  }

   


  const existngUser = await User.findOne({ email });

  if (existngUser) {
    return res.status(400).json({
      success: false,
      message: "User with this email already exists"
    });
  }

  const hashedPassword = await bcrypt.hash(password,10);

  const verifyToken = crypto.randomBytes(32).toString("hex");

  const verifyKey  = `verify:${verifyToken}`;

  const dataToStore = JSON.stringify({
    name,
    email,
    password: hashedPassword,
  });

   await redisClient.set(verifyKey, dataToStore, { EX: 300 });
  const subject = "verify your email for account creation";

  const html  = await getVerifyEmailHtml({email,token:verifyToken});
  console.log(email);
  
  try {
    await sendMail({email,subject,html});
  } catch (error) {
    await redisClient.del(verifyKey);
    console.log(error);
    
    return res.status(400).json({
        success:false,
        message: "failed to send the email"
    })
  }
  

  // expire in 60 seconds
  await redisClient.set(rateLimitKey, "1", { EX: 60 });
  

  res.status(200).json({ 
    success: true,
    message: "if your email is valid , a verification link has been sent, it will expire in 5 min"
  });
});
