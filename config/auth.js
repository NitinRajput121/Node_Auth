import jwt from 'jsonwebtoken'
import { redisClient } from '../index.js';
import User from '../models/user.js';

// export const isAuth = async(req,res,next) => {
//     try {
//         const token = req.cookies.accessToken;

//         if(!token){
//           return res.status(400).json({
//             message:"please login - no token"
//         });
//         }

//         //to extract user id
//         const decodedData = jwt.verify(token,process.env.JWT_SECRET);

//         if(!decodedData){
//             return res.status(400).json({
//                 message:"token expired"
//             });
//         }

//         const cacheUser = await redisClient.get(`user:${decodedData.id}`);

//         if(cacheUser){
//             req.user = JSON.parse(cacheUser);
//             return next();
//         }

//         const user = await User.findById(decodedData.id).select("-password");

//         if(!user){
//             return res.status(400).json({
//                 message:"no user with this id"
//             });
//         }

//         await redisClient.set(`user:${user._id}`,JSON.stringify(user),{EX:3600});
//         req.user = user;
//         next();
//     } catch (error) {
//         return res.status(500).json({
//                message:error.message
//         });
//     }

    
// }


export const isAuth = async (req, res, next) => {
  try {
    // ✅ Extract token from Authorization header
    const authHeader = req.headers["authorization"];

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res.status(401).json({
        message: "Please login - no token provided",
      });
    }

    const token = authHeader.split(" ")[1]; // Extract actual token

    // ✅ Verify JWT
    const decodedData = jwt.verify(token, process.env.JWT_SECRET);

    if (!decodedData) {
      return res.status(401).json({
        message: "Invalid or expired token",
      });
    }

    // ✅ Try to get user from Redis cache first
    const cacheUser = await redisClient.get(`user:${decodedData.id}`);

    if (cacheUser) {
      req.user = JSON.parse(cacheUser);
      return next();
    }

    // ✅ If not cached, fetch from DB
    const user = await User.findById(decodedData.id).select("-password");

    if (!user) {
      return res.status(404).json({
        message: "User not found",
      });
    }

    // ✅ Store in Redis for next time (1 hour)
    await redisClient.set(`user:${user._id}`, JSON.stringify(user), {
      EX: 3600,
    });

    req.user = user;
    next();
  } catch (error) {
    return res.status(401).json({
      message: "Token verification failed: " + error.message,
    });
  }
};

export const adminAuth = async(req,res,next)=>{
  const user = req.user;

  if(user.role !== "admin"){
    return res.status(401).json({
      message:"you are not authorized"
    });
  }

  next();
}
