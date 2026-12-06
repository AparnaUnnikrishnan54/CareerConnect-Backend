const mongoose=require('mongoose')

const userSchema=new mongoose.Schema({
    username:{
        type:String,required:true
    },
    email:{
        type:String,required:true,unique:true
    },
    password:{
        type:String,required:true
    },
    role:{
        type:String,
        required:true,
        enum:['jobSeeker', 'recruiter', 'admin']
    },
    phone:{
        type: String
    },
    bio:{
        type: String
    },
    profileImage:{
        type: String
    },
    recruiterStatus:{
        type: String,
        enum:['pending', 'verified', 'rejected', 'suspended'],
        default:'pending'
    },
    // Account status for job seekers
accountStatus: {
    type: String,
    enum: ['active', 'suspended'],
    default: 'active'
},
    resume:{
        type:String,
        default:null
    },
    companyName:{
        type: String
    },
    officialEmail: {
    type: String,
    trim: true
},
website: {
    type: String,
    trim: true
},
companyLocation: {
    type: String,
    trim: true
},
industry: {
    type: String,
    trim: true
},
companySize: {
    type: String,
    enum: ['1-10', '11-50', '51-200', '201-500', '501+']
},
companyDescription: {
    type: String
},
companyLogo: {
    type: String
},
},{timestamps:true})

const userModel=mongoose.model('User',userSchema)
module.exports=userModel