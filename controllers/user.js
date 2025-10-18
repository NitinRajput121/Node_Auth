import { createUserSchema, loginUserSchema } from "../config/zode.js";
import { redisClient } from "../index.js";
import TryCatch from "../middlewares/tryCatch.js";
import sanitize from "mongo-sanitize";
import User from "../models/user.js";
import bcrypt from "bcrypt"
import crypto from "crypto"
import sendMail from "../config/sendMail.js";
import { getOtpHtml, getVerifyEmailHtml } from "../config/html.js";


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
     // expire in 60 seconds
  await redisClient.set(rateLimitKey, "1", { EX: 60 });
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
  
  res.status(200).json({ 
    success: true,
    message: "if your email is valid , a verification link has been sent, it will expire in 5 min"
  });
});



export const verifyUser = TryCatch(async(req,res,next)=>{
    console.log("start");
    
   const {token} = req.params;

   console.log(token);
   
   if(!token){
    return res.status(400).json({
        message:"verification token is required"
    });
   }

   const verifyKey = `verify:${token}`;
    console.log("before redis");

   const userJsonData = await redisClient.get(verifyKey);

   console.log("after redis");

   if(!userJsonData){
    return res.status(400).json({
        message:"verification link is expired"
    });
   }

 console.log("before del");
   await redisClient.del(verifyKey);

    console.log("after del");

   const userData = JSON.parse(userJsonData);

   console.log("parse data");

   const newUser = await User.create({
    name:userData.name,
    email:userData.email,
    password: userData.password
   });

   await newUser.save();

   res.status(201).json({
    message: "Email is verified and user is registered",
    user: {_id : newUser._id,name: newUser.name,email:newUser.email}
   });
})



export const loginUser = TryCatch(async(req,res,next)=>{
    

    const sanitizedBody = sanitize(req.body);

    const validation = loginUserSchema.safeParse(sanitizedBody);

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

    const { email,password } = validation.data;
    
    const rateLimitKey = `register:${req.ip}:${email}`;

  if(await redisClient.get(rateLimitKey)) {
    return res.status(429).json({
      success: false,
      message: "Too many registration attempts. Please try again later."
    });
  }

  const user = await User.findOne({email});

  if(!user){
    return res.status(400).json({
        message:"invalid credentials"
    });
  }
    console.log("started");
    
  const comparedPassword = await bcrypt.compare(password,user.password);

  if(!comparedPassword){
    return res.status(400).json({
        message:"invalid credentials"
    });
  }

  const otp = Math.floor(100000 + Math.random() * 900000).toString();

  const otpKey = `otp:${email}`;

  await redisClient.set(otpKey,JSON.stringify(otp),{EX:300});

  const subject = "Otp for verification";

  const html = getOtpHtml({email,otp});

  try {
    await sendMail({email,subject,html});
    await redisClient.set(rateLimitKey,1,{EX:60});
  } catch (error) {
    await redisClient.del(rateLimitKey);
    await redisClient.del(otpKey);
    return res.status(400).json({
        message:" getting error in sending email  "
    })
  }

  res.status(200).json({
    message: "if your email is valid , an otp has been sent . it will be valid for 5 min"
  });

})

