// server.js
import express from 'express';
import dotenv from 'dotenv';
import dbConnect from './config/db.js';
import userRoute from './routes/user.js';
import { createClient } from 'redis';
import cookieParser from 'cookie-parser';

const app = express();
dotenv.config();
const port = process.env.PORT || 3000;

// Connect to MongoDB
await dbConnect();

const redisUrl = process.env.REDIS_URL;

if(!redisUrl) {
  console.error("REDIS_URL is not defined in environment variables");
  process.exit(1);
}

export const redisClient =  createClient({
  url: redisUrl
});

redisClient.connect()
  .then(() => console.log('Connected to Redis'))
  .catch((err) => {
    console.error('Redis connection error:', err);
    process.exit(1);
  });

// parse JSON bodies
//middlewares
app.use(express.json());

app.use(cookieParser());



app.use('/api/v1',userRoute);




app.listen(port, () => {
  console.log(`Server listening on http://localhost:${port}`);
});


