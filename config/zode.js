import {z} from 'zod';

export const createUserSchema = z.object({
    name: z.string().min(2,"Name must be at least 2 characters long").max(100),
    email: z.string().email("Invalid email address"),
    password: z.string().min(6,"Password must be at least 6 characters long").max(100)
});

export const loginUserSchema = z.object({
    email: z.string().email("Invalid email address"),
    password: z.string().min(6,"Password must be at least 6 characters long").max(100)
});

export const verifyUserSchema = z.object({
    email: z.string().email("Invalid email address"),
});
