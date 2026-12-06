const dns=require('dns')
dns.setServers(['8.8.8.8'])

const mongoose=require('mongoose')

const connectDB=async()=>{
    try {
        await mongoose.connect(process.env.CONNECTION_STRING)
        console.log("MongoDB Connected Successfully");
        
    } catch (error) {
        console.log("MongoDB Connection Failed",error );
    }
}

module.exports=connectDB