const express=require('express')
const cors=require('cors')
const dotenv=require('dotenv')
const connectDB = require('./config/db')
const userRoutes=require('./routes/userRoutes')
const adminRoutes=require('./routes/adminRoutes')
const jobRoutes=require('./routes/jobRoutes')
const applicationRoutes=require('./routes/applicationRoutes')
dotenv.config()
const savedJobRoutes=require('./routes/savedJobRoutes')
const interviewRoutes=require('./routes/interviewRoutes')
const notificationRoutes=require('./routes/notificationRoutes')

const app=express()

app.use(cors())
app.use(express.json())
app.use('/uploads',express.static('uploads'))
app.use('/users',userRoutes)
app.use('/admin',adminRoutes)
app.use('/jobs',jobRoutes)
app.use('/applications',applicationRoutes)
app.use('/saved-jobs',savedJobRoutes)
app.use('/interviews',interviewRoutes)
app.use('/notifications',notificationRoutes)


app.get('/',(req,res)=>{
    res.send("CareerConnect Backend Running")
})

const PORT=process.env.PORT
connectDB()
app.listen(PORT,()=>{
    console.log(`Server running on port ${PORT}`);
    
})