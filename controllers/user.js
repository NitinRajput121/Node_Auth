import { createUserSchema, loginUserSchema, verifyUserSchema } from "../config/zode.js";
import { redisClient } from "../index.js";
import TryCatch from "../middlewares/tryCatch.js";
import sanitize from "mongo-sanitize";
import User from "../models/user.js";
import bcrypt from "bcrypt"
import crypto from "crypto"
import sendMail from "../config/sendMail.js";
import { getOtpHtml, getVerifyEmailHtml } from "../config/html.js";
import { generateAccessToken, generateToken, revokeRefreshToken, verifyRefreshTokenUtil } from "../config/generateToken.js";




// export const createUser = TryCatch(async (req, res) => {
//   const sanitizedBody = sanitize(req.body);

//   const validation = createUserSchema.safeParse(sanitizedBody);

//   if (!validation.success) {
//     const zoddError = validation.error;
//     // console.log(zoddError);
//     // console.log(zoddError.issues);
    
    
    
//       let firstErrorMessage = "Validation Error";
//       let allErrors = [];
      
//       if(zoddError?.issues && Array.isArray(zoddError.issues)) {
//         allErrors = zoddError.issues.map((issue) => ({
//             field: issue.path[0] || "unknown",
//             message: issue.message || "Invalid value"
//         }));
//         firstErrorMessage = allErrors[0]?.message || "Validation Error";
//       }

//     return res.status(400).json({
//       success: false,
//       message: firstErrorMessage,
//       errors: allErrors,
      
//     });
//   }

//   const { name, email,password } = validation.data;

//   const rateLimitKey = `register:${req.ip}:${email}`;

//   if(await redisClient.get(rateLimitKey)) {
//     return res.status(429).json({
//       success: false,
//       message: "Too many registration attempts. Please try again later."
//     });
//   }


//   const existngUser = await User.findOne({ email });

//   if (existngUser) {
//     return res.status(400).json({
//       success: false,
//       message: "User with this email already exists"
//     });
//   }

//   const hashedPassword = await bcrypt.hash(password,10);

//   const verifyToken = crypto.randomBytes(32).toString("hex");

//   const verifyKey  = `verify:${verifyToken}`;

//   const dataToStore = JSON.stringify({
//     name,
//     email,
//     password: hashedPassword,
//   });

//   await redisClient.set(verifyKey, dataToStore, { EX: 300 });
//      // expire in 60 seconds
//   await redisClient.set(rateLimitKey, "1", { EX: 60 });
//   const subject = "verify your email for account creation";

//   const html  = await getVerifyEmailHtml({email,token:verifyToken});
//   // console.log(email);
  
//   try {
//     await sendMail({email,subject,html});
//   } catch (error) {
//     await redisClient.del(verifyKey);
//     console.log(error);
    
//     return res.status(400).json({
//         success:false,
//         message: "failed to send the email"
//     })
//   }
  
//   res.status(200).json({ 
//     success: true,
//     message: "if your email is valid , a verification link has been sent, it will expire in 5 min"
//   });
// });

export const createUser = TryCatch(async (req, res) => {
  const sanitizedBody = sanitize(req.body);
  const validation = createUserSchema.safeParse(sanitizedBody);

  if (!validation.success) {
    const zoddError = validation.error;
    const allErrors = zoddError.issues.map((issue) => ({
      field: issue.path[0],
      message: issue.message,
    }));

    return res.status(400).json({
      success: false,
      message: allErrors[0]?.message,
      errors: allErrors,
    });
  }

  const { name, email, password } = validation.data;

  const rateLimitKey = `register:${req.ip}:${email}`;
  if (await redisClient.get(rateLimitKey)) {
    return res.status(429).json({
      success: false,
      message: "Too many attempts. Please try again later.",
    });
  }

  const existing = await User.findOne({ email });
  if (existing) {
    return res.status(400).json({
      success: false,
      message: "User with this email already exists",
    });
  }

  const hashedPassword = await bcrypt.hash(password, 10);

  const verifyToken = crypto.randomBytes(32).toString("hex");
  const verifyKey = `verify:${verifyToken}`;

  const dataToStore = JSON.stringify({
    name,
    email,
    password: hashedPassword,
  });

  await redisClient.set(verifyKey, dataToStore, { EX: 300 });
  await redisClient.set(rateLimitKey, "1", { EX: 60 });

  // Prepare email HTML
  const subject = "Verify your email";
  const html = await getVerifyEmailHtml({ email, token: verifyToken });

  // 🔥 Respond immediately
  res.status(200).json({
    success: true,
    message: "Verification link will be sent shortly.",
  });

  // 🔥 Send email after response → No waiting for the client
  setImmediate(async () => {
    try {
      await sendMail({ email, subject, html });
    } catch (err) {
      console.log("Email sending failed:", err);
      await redisClient.del(verifyKey); // cleanup
    }
  });
});


export const verifyUser = TryCatch(async(req,res,next)=>{
   
   const {token} = req.params;

   if(!token){
    return res.status(400).json({
        message:"verification token is required"
    });
   }

   const verifyKey = `verify:${token}`;
  
   const userJsonData = await redisClient.get(verifyKey);


   if(!userJsonData){
    return res.status(400).json({
        message:"verification link is expired"
    });
   }


   await redisClient.del(verifyKey);

   const userData = JSON.parse(userJsonData);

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



export const loginUser = TryCatch(async (req, res) => {
  const sanitizedBody = sanitize(req.body);
  const validation = loginUserSchema.safeParse(sanitizedBody);

  if (!validation.success) {
    const zoddError = validation.error;
    const allErrors = zoddError.issues.map((issue) => ({
      field: issue.path[0] || "unknown",
      message: issue.message || "Invalid value",
    }));

    return res.status(400).json({
      success: false,
      message: allErrors[0]?.message || "Validation Error",
      errors: allErrors,
    });
  }

  const { email, password } = validation.data;
  const rateLimitKey = `register:${req.ip}:${email}`;

  if (await redisClient.get(rateLimitKey)) {
    return res.status(429).json({
      success: false,
      message: "Too many attempts. Try again later.",
    });
  }

  const user = await User.findOne({ email });
  if (!user) {
    return res.status(400).json({ message: "Invalid credentials" });
  }

  const comparedPassword = await bcrypt.compare(password, user.password);
  if (!comparedPassword) {
    return res.status(400).json({ message: "Invalid credentials" });
  }

  const otp = Math.floor(100000 + Math.random() * 900000).toString();
  const otpKey = `otp:${email}`;

  await redisClient.set(otpKey, JSON.stringify(otp), { EX: 300 });
  await redisClient.set(rateLimitKey, "1", { EX: 60 });

  const subject = "OTP for verification";
  const html = getOtpHtml({ email, otp });

  // 🔥 Respond IMMEDIATELY without waiting for email
  res.status(200).json({
    message:
      "If your email is valid, an OTP has been sent. It will expire in 5 minutes.",
  });

  // 🔥 Send email in background
  setImmediate(async () => {
    try {
      await sendMail({ email, subject, html });
    } catch (err) {
      console.log("Failed to send OTP email:", err);
      // cleanup in Redis if needed
      await redisClient.del(otpKey).catch(() => {});
      await redisClient.del(rateLimitKey).catch(() => {});
    }
  });
});



// export const verifyOtp = TryCatch(async(req,res,next)=>{
//   const {email,otp} = req.body;

//   if(!email || !otp){
//     return res.status(400).json({
//       message:"Please provide all details"
//     })
//   }

//   const otpKey = `otp:${email}`;

//   const storesOtpString = await redisClient.get(otpKey);

//   console.log(storesOtpString);
  

//   if(!storesOtpString){
//     return res.status(400).json({
//       message:"otp is expired"
//     });
//   }

//   const storesOtp = JSON.parse(storesOtpString);

//   if(storesOtp !== otp){
//     return res.status(400).json({
//       message:"Invalid otp"
//     });
//   }

//   await redisClient.del(otpKey);

//   let user = await User.findOne({email});

//   const tokenData = generateToken(user._id,res);

//   res.status(200).json({
//     message: `welcome ${user.name}`,
//     access_Token:(await tokenData).accessToken,
//     refresh_Token:(await tokenData).refreshToken
//   })


// })

export const verifyOtp = TryCatch(async (req, res, next) => {
  const { email, otp } = req.body;

  if (!email || !otp) {
    return res.status(400).json({
      message: "Please provide all details",
    });
  }

  const otpKey = `otp:${email}`;
  const storedOtpString = await redisClient.get(otpKey);

  if (!storedOtpString) {
    return res.status(400).json({
      message: "OTP has expired",
    });
  }

  // If you stored OTP directly as a string
  const storedOtp = JSON.parse(storedOtpString);

  if (storedOtp !== otp) {
    return res.status(400).json({
      message: "Invalid OTP",
    });
  }

  // OTP verified — delete from Redis
  await redisClient.del(otpKey);

  const user = await User.findOne({ email });
  if (!user) {
    return res.status(404).json({
      message: "User not found, please sign up first",
    });
  }

  // Generate tokens
  const tokenData = await generateToken(user._id, res);

  return res.status(200).json({
    message: `Welcome ${user.name}`,
    access_Token: tokenData.accessToken,
    refresh_Token: tokenData.refreshToken,
  });
});


export const myProfile = TryCatch(async(req,res,next)=>{
      const user = req.user;


      res.status(200).json({
        user
      })
})


// export const refreshToken = TryCatch(async(req,res)=>{
     
//   const refresh_Token = req.cookies.refereshToken;

   

//   if(!refresh_Token){
//     return res.status(401).json({
//       message:"Refresh token expired you have to login again"
//     });
//   }

//   const decode = await verifyRefreshToken(refresh_Token);

//   // console.log(decode);
  

//   if(!decode){
//     return res.status(401).json({
//       message:"Invalid refersh token"
//     })
//   }

//   await generateAccessToken(decode.id,res);

//   res.status(200).json({
//     message:"Token refreshed"
//   });
// })

export const refreshToken = TryCatch(async (req, res) => {
  const authHeader = req.headers["authorization"];

  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res.status(401).json({
      message: "Refresh token missing, please login again",
    });
  }

  const refresh_Token = authHeader.split(" ")[1];
  console.log(refresh_Token);
  

  // ✅ Use the utility function instead
  const decoded = await verifyRefreshTokenUtil(refresh_Token);

  if (!decoded) {
    return res.status(401).json({
      message: "Invalid or expired refresh token",
    });
  }

  console.log("decoded");
  

  // ✅ Generate new access token
  const accessToken = await generateAccessToken(decoded.id,res);

  return res.status(200).json({
    message: "Token refreshed successfully",
    accessToken,
  });
});



// export const logOut = TryCatch(async(req,res)=>{
//      const userId = req.user._id;

//      await revokeRefreshToken(userId);

//      res.clearCookie("refereshToken");
//      res.clearCookie("accessToken");

//      await redisClient.del(`user:${userId}`);

//      res.status(200).json({
//       message:"Logged out successfully"
//      });
// })

export const logOut = TryCatch(async (req, res) => {
  const userId = req.user?._id;

  if (!userId) {
    return res.status(401).json({ message: "User not authenticated" });
  }

  // ✅ 1. Revoke refresh token from Redis
  await revokeRefreshToken(userId);

  // ✅ 2. Remove cached user data
  await redisClient.del(`user:${userId}`);



  // ✅ 3. Respond to client
  return res.status(200).json({
    success: true,
    message: "Logged out successfully. Please remove tokens on client side.",
  });
});



export const adminController =TryCatch(async(req,res,next) =>{
   res.send("hello admin");
});

export const verifyAndSendOtp = TryCatch(async(req,res,next)=>{
  
  
     const sanitizedBody = sanitize(req.body);
     
     const validation = verifyUserSchema.safeParse(sanitizedBody);
     

             if (!validation.success) {
            const zoddError = validation.error;

            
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

    const { email } = validation.data;
    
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
    


  const otp = Math.floor(100000 + Math.random() * 900000).toString();

  const otpKey = `otp:${email}`;

  await redisClient.set(otpKey,JSON.stringify(otp),{EX:300});
  await redisClient.set(rateLimitKey,"1",{EX:60});

  const subject = "Otp for verification";

  const html = getOtpHtml({email,otp});
  
  try {
    await sendMail({email,subject,html});
    
  } catch (error) {
    await redisClient.del(rateLimitKey);
    await redisClient.del(otpKey);
    return res.status(400).json({
        message:" getting error in sending email."
    })
  }

  res.status(200).json({
    message: "if your email is valid , an otp has been sent . it will be valid for 5 min"
  });
     

})


export const verifyPasswordOtp = TryCatch(async(req,res) => {
    const reqOtp = req.body.otp;
    if(!reqOtp){
      return res.status(400).json({
        message:"please provide otp"
      })
    }
    const email = req.user.email;
    const otpKey = `otp:${email}`;
    const otpData = await redisClient.get(otpKey);
    const otp = otpData ? JSON.parse(otpData) : null;

    if(!otp){
      return res.status(400).json({
        message:"otp expired"
      })
    }

    if(reqOtp!==otp){
      return res.status(400).json({
        message:"invalid otp"
      })
    }

    await redisClient.del(otpKey);
    
    res.status(200).json({
      message:"Otp verified"
    })

})

export const updatePassword = TryCatch(async (req, res, next) => {
  const { password, confirmPassword } = req.body;

  if (!password || !confirmPassword) {
    return res.status(400).json({
      message: "Provide all details",
    });
  }

  if (password !== confirmPassword) {
    return res.status(400).json({
      message: "Password mismatch",
    });
  }

  const email = req.user.email;

  const user = await User.findOne({ email });

  if (!user) {
    return res.status(400).json({
      message: "User not found",
    });
  }

  user.password = await bcrypt.hash(password, 10);

  await user.save();

  res.status(200).json({
    message: "Password has been changed successfully",
  });
});





