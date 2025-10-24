import mongoose from "mongoose";
import dotenv from "dotenv";

const dbConnect = async() => {
  const MONGO_URL = process.env.MONGO_URL;

  try {
    await mongoose.connect(MONGO_URL)
    console.log("mongodb connected");
  } catch (error) {
    console.error("mongodb connection error:", error);
  }

};

export default dbConnect;
