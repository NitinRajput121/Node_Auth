import jwt from 'jsonwebtoken'
import { redisClient } from "../index.js";



export const generateToken = async(id,res) =>{
    const accessToken = jwt.sign({id},process.env.JWT_SECRET,{
        expiresIn: "1m"
    });

    const refreshToken = jwt.sign({id},process.env.REFRESH_SECRET,{
        expiresIn:"7d"
    });

    const refreshTokenKey = `refresh_Token:${id}`;

    await redisClient.setEx(refreshTokenKey,7*24*60*60,refreshToken);

    res.cookie("accessToken",accessToken,{
        httpOnly:true,
        // secure: true,
        sameSite:"strict",
        maxAge: 1*60*1000
    });

    res.cookie("refereshToken",refreshToken,{
        httpOnly:true,
        // secure: true,
        sameSite:"none",
        maxAge: 7*24*60*60*1000
        
    });

    return {accessToken,refreshToken};

}



export const verifyRefreshToken = async (refreshToken) => {
  try {
    const decoded = jwt.verify(refreshToken, process.env.REFRESH_SECRET);


    const storedToken = await redisClient.get(`refresh_Token:${decoded.id}`);


    if (storedToken && storedToken === refreshToken) {
      return decoded; 
    }

    return null;

  } catch (error) {
    console.error("Refresh token verification failed:", error.message);
    return null;
  }
};

export const generateAccessToken = async(id,res) => {
    const accessToken = jwt.sign({id},process.env.JWT_SECRET,{
        expiresIn: "1m"
    });

    res.cookie("accessToken",accessToken,{
        httpOnly:true,
        // secure: true,
        sameSite:"strict",
        maxAge: 1*60*1000
    });
}

export const revokeRefreshToken = async(userId) =>{
    
    await redisClient.del(`refresh_Token:${userId}`);
}