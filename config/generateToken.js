import jwt from 'jsonwebtoken'
import { redisClient } from "../index.js";



// export const generateToken = async(id,res) =>{
//     const accessToken = jwt.sign({id},process.env.JWT_SECRET,{
//         expiresIn: "1m"
//     });

//     const refreshToken = jwt.sign({id},process.env.REFRESH_SECRET,{
//         expiresIn:"7d"
//     });

//     const refreshTokenKey = `refresh_Token:${id}`;

//     await redisClient.setEx(refreshTokenKey,7*24*60*60,refreshToken);

//     res.cookie("accessToken",accessToken,{
//         httpOnly:true,
//         // secure: true,
//         sameSite:"strict",
//         maxAge: 1*60*1000
//     });

//     res.cookie("refereshToken",refreshToken,{
//         httpOnly:true,
//         // secure: true,
//         sameSite:"none",
//         maxAge: 7*24*60*60*1000
        
//     });

//     return {accessToken,refreshToken};

// }

export const generateToken = async (id, res) => {
  const accessToken = jwt.sign({ id }, process.env.JWT_SECRET, {
    expiresIn: "10m"
  });

  const refreshToken = jwt.sign({ id }, process.env.REFRESH_SECRET, {
    expiresIn: "7d"
  });

  const refreshTokenKey = `refresh_Token:${id}`;
  await redisClient.setEx(refreshTokenKey, 7 * 24 * 60 * 60, refreshToken);

  // ✅ Instead of cookies, just send tokens in JSON response
  return res.status(200).json({
    success: true,
    accessToken,
    refreshToken,
  });
};



// export const verifyRefreshToken = async (refreshToken) => {
//   try {
//     const decoded = jwt.verify(refreshToken, process.env.REFRESH_SECRET);


//     const storedToken = await redisClient.get(`refresh_Token:${decoded.id}`);


//     if (storedToken && storedToken === refreshToken) {
//       return decoded; 
//     }

//     return null;

//   } catch (error) {
//     console.error("Refresh token verification failed:", error.message);
//     return null;
//   }
// };

// export const generateAccessToken = async(id,res) => {
//     const accessToken = jwt.sign({id},process.env.JWT_SECRET,{
//         expiresIn: "1m"
//     });

//     res.cookie("accessToken",accessToken,{
//         httpOnly:true,
//         // secure: true,
//         sameSite:"none",
//         maxAge: 1*60*1000
//     });
// }

export const verifyRefreshToken = async (req, res) => {
    console.log("hello");
    
  const authHeader = req.headers["authorization"];
  console.log(authHeader);
  
  if (!authHeader) return res.status(401).json({ message: "No token" });

  const refreshToken = authHeader.split(" ")[1];
  console.log(refreshToken);
  
  const decoded = jwt.verify(refreshToken, process.env.REFRESH_SECRET);
  console.log(decoded);
  

  const storedToken = await redisClient.get(`refresh_Token:${decoded.id}`);
  if (storedToken !== refreshToken) return res.status(403).json({ message: "Invalid token" });

  const newAccessToken = jwt.sign({ id: decoded.id }, process.env.JWT_SECRET, {
    expiresIn: "1m"
  });

  res.json({ accessToken: newAccessToken });
};

export const verifyRefreshTokenUtil = async (refreshToken) => {
  try {
    const decoded = jwt.verify(refreshToken, process.env.REFRESH_SECRET);
    
    const storedToken = await redisClient.get(`refresh_Token:${decoded.id}`);
    if (storedToken !== refreshToken) {
      return null; // Invalid token
    }
    
    return decoded; // Return decoded payload
  } catch (error) {
    console.error("Token verification error:", error);
    return null;
  }
};


export const generateAccessToken = async (id, res) => {
  const accessToken = jwt.sign({ id }, process.env.JWT_SECRET, {
    expiresIn: "10m"
  });

  return res.status(200).json({
    success: true,
    accessToken,
  });
};


export const revokeRefreshToken = async(userId) =>{
    
    await redisClient.del(`refresh_Token:${userId}`);
}