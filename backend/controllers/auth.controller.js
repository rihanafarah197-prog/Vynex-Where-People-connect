import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import PasswordResetToken from '../models/PasswordResetToken.js';
import {sendResetEmail} from '../utils/email.js';

const emailPattern=/^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export async function login(req,res){
 const email=String(req.body.email||'').toLowerCase().trim(),password=String(req.body.password||'');
 if(!emailPattern.test(email)||!password)return res.status(400).json({message:'Enter a valid email and password.'});
 const user=await User.findOne({email}).select('+passwordHash');
 if(!user||!user.isActive||!(await bcrypt.compare(password,user.passwordHash)))return res.status(401).json({message:'Email or password is incorrect.'});
 const token=jwt.sign({sub:user.id,role:user.role},process.env.JWT_SECRET,{expiresIn:process.env.JWT_EXPIRES_IN||'14d'});
 res.json({token,user:{id:user.id,email:user.email,firstName:user.firstName,lastName:user.lastName}});
}
export async function forgotPassword(req,res){
 const email=String(req.body.email||'').toLowerCase().trim();
 if(!emailPattern.test(email))return res.status(400).json({message:'Enter a valid work email.'});
 const user=await User.findOne({email,isActive:true});
 if(user){
  await PasswordResetToken.deleteMany({user:user._id});
  const raw=crypto.randomBytes(32).toString('hex'),tokenHash=crypto.createHash('sha256').update(raw).digest('hex');
  await PasswordResetToken.create({user:user._id,tokenHash,expiresAt:new Date(Date.now()+30*60*1000)});
  const link=`${(process.env.CLIENT_URL||'http://localhost:5173').split(',')[0].trim()}/reset-password?token=${raw}`;
    try{await sendResetEmail(user.email,link);}
    catch(err){console.error('Reset email failed:',err.message);}
 }
 res.json({message:'If an active account matches that email, a password reset link will be sent.'});
}
export async function resetPassword(req,res){
 const {token,password}=req.body;
 if(typeof token!=='string'||typeof password!=='string'||password.length<8)return res.status(400).json({message:'A valid reset token and password of at least 8 characters are required.'});
 const tokenHash=crypto.createHash('sha256').update(token).digest('hex');
 const record=await PasswordResetToken.findOne({tokenHash,expiresAt:{$gt:new Date()}});
 if(!record)return res.status(400).json({message:'This reset link is invalid or has expired.'});
 const passwordHash=await bcrypt.hash(password,12);
 await User.findByIdAndUpdate(record.user,{passwordHash});
 await PasswordResetToken.deleteMany({user:record.user});
 res.json({message:'Your password has been updated. You can now sign in.'});
}
export async function me(req,res){
 const user=await User.findById(req.auth.sub).select('email firstName lastName role');
 if(!user)return res.status(404).json({message:'User not found.'});
 res.json({user});
}
