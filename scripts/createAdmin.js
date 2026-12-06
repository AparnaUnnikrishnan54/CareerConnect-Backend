const dotenv = require('dotenv')
const mongoose = require('mongoose')
const bcrypt = require('bcrypt')
const userModel = require('../models/userModel')
const connectDB = require('../config/db')

dotenv.config()

const createAdmin=async()=>{
    try {
        await connectDB()
        const existingAdmin=await userModel.findOne({role:'admin'})
        if(existingAdmin){
            console.log('Admin account already exists');
            return            
        }
        //read admin details from env variables
        const username = process.env.ADMIN_USERNAME
        const email = process.env.ADMIN_EMAIL
        const password = process.env.ADMIN_PASSWORD
        if (!username || !email || !password) {
            throw new Error('Admin credentials missing in .env')
        }

        const hashedPassword = await bcrypt.hash(password, 10)
        // Create Admin
        const admin = new userModel({
            username,
            email,
            password:hashedPassword,
            role:'admin'
        })
        await admin.save()
        console.log('Admin account created successfully')
    } catch (error) {
        console.log('Admin creation failed:', error.message)
    }
    finally{
        await mongoose.disconnect()
    }
}

createAdmin()