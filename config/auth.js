import jwt from 'jsonwebtoken'
import { redisClient } from '../index.js';
import User from '../models/user.js';

export const isAuth = async(req,res,next) => {
    try {
        const token = req.cookies.accessToken;

        if(!token){
          return res.status(400).json({
            message:"please login - no token"
        });
        }

        const decodedData = jwt.verify(token,process.env.JWT_SECRET);

        if(!decodedData){
            return res.status(400).json({
                message:"token expired"
            });
        }

        const cacheUser = await redisClient.get(`user:${decodedData}`);

        if(cacheUser){
            req.user = JSON.parse(cacheUser);
            return next();
        }

        const user = await User.findById(decodedData.id).select("-password");

        if(!user){
            return res.status(400).json({
                message:"no user with this id"
            });
        }

        await redisClient.set(`user:${user._id}`,JSON.stringify(user),{EX:3600});
        req.user = user;
        next();
    } catch (error) {
        return res.status(500).json({
               message:error.message
        });
    }

    
}